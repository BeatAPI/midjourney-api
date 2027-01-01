# [INPUT]: 标准库与 BeatAPI 请求参数
# [OUTPUT]: 请求构造与响应处理
# [POS]: beatapi-midjourney-v9 的 HTTP 客户端
# [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
"""Zero-dependency Python 3 REST client for BeatAPI Midjourney API (mj-v9 & mj-v8.2)."""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
import uuid
from typing import Any, Dict, List, Optional

from .validation import (
    ASPECT_RATIOS,
    BLEND_ASPECT_RATIOS,
    assert_https_urls,
    assert_valid_index,
    assert_valid_task_id,
    validate_prompt_flags,
)

DEFAULT_BASE_URL = "https://api.beatapi.io"


class BeatAPIError(RuntimeError):
    """Raised when BeatAPI returns an error or a task fails."""

    def __init__(
        self,
        message: str,
        status: Optional[int] = None,
        code: Optional[str] = None,
        body: Optional[Any] = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.body = body


class MidjourneyClient:
    """Thin zero-dependency REST client for BeatAPI's Midjourney V9 & V8.2 gateway."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        default_model: str = "mj-v9",
        user_agent: str = "beatapi-midjourney-v9-python/0.1.1",
    ) -> None:
        self.api_key = (api_key or os.environ.get("BEATAPI_API_KEY", "")).strip()
        self.base_url = (base_url or os.environ.get("BEATAPI_BASE_URL", DEFAULT_BASE_URL)).strip().rstrip("/")
        self.default_model = default_model
        self.user_agent = user_agent

    def _require_key(self) -> str:
        if not self.api_key:
            raise BeatAPIError(
                "Missing BEATAPI_API_KEY. Set BEATAPI_API_KEY or pass api_key=... "
                "(get a key at https://beatapi.io/dashboard/apikeys)."
            )
        return self.api_key

    def _request(
        self,
        method: str,
        path: str,
        payload: Optional[Dict[str, Any]] = None,
        idempotency_key: Optional[str] = None,
        timeout: int = 45,
    ) -> Dict[str, Any]:
        body = json.dumps(payload).encode("utf-8") if payload is not None else None
        if body is not None and method == "POST" and path == "/v1/images/tasks":
            # Validate the bytes passed to Request, not a custom mapping's get() result.
            task = json.loads(body)
            if (isinstance(task, dict) and task.get("model") == "mj-v9"
                    and task.get("action") == "variation" and "prompt" in task):
                raise ValueError("Omit prompt for mj-v9 variation. Use source_task_id and index.")
        headers = {
            "Authorization": f"Bearer {self._require_key()}",
            "User-Agent": self.user_agent,
        }
        if body is not None:
            headers["Content-Type"] = "application/json"
            headers["Idempotency-Key"] = idempotency_key or str(uuid.uuid4())

        req = urllib.request.Request(f"{self.base_url}{path}", data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8")
                parsed = json.loads(raw) if raw else {}
                return parsed.get("data") or parsed
        except urllib.error.HTTPError as exc:
            raw = exc.read().decode("utf-8", errors="replace")
            try:
                parsed = json.loads(raw) if raw else {}
            except ValueError:
                parsed = {"raw": raw}
            err = parsed.get("error") or parsed
            msg = err.get("message") if isinstance(err, dict) else None
            code = err.get("code") if isinstance(err, dict) else None
            raise BeatAPIError(msg or f"BeatAPI HTTP {exc.code}", status=exc.code, code=code, body=parsed) from exc

    def upload_file(self, data: bytes, content_type: str = "image/png", timeout: int = 60) -> Dict[str, Any]:
        headers = {
            "Authorization": f"Bearer {self._require_key()}",
            "Content-Type": content_type,
            "Content-Length": str(len(data)),
            "User-Agent": self.user_agent,
        }
        req = urllib.request.Request(f"{self.base_url}/v1/files", data=data, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                parsed = json.loads(resp.read().decode("utf-8"))
                payload = parsed.get("data") or parsed
                if not isinstance(payload, dict) or not payload.get("url"):
                    raise BeatAPIError("BeatAPI /v1/files response did not include a URL.")
                return payload
        except urllib.error.HTTPError as exc:
            raise BeatAPIError(f"File upload failed (HTTP {exc.code})", status=exc.code) from exc

    def create_task(self, payload: Dict[str, Any], idempotency_key: Optional[str] = None) -> Dict[str, Any]:
        return self._request("POST", "/v1/images/tasks", payload=payload, idempotency_key=idempotency_key)

    def get_task(self, task_id: str) -> Dict[str, Any]:
        return self._request("GET", f"/v1/tasks/{task_id}")

    def wait_for_task(self, task_id: str, timeout_seconds: int = 600) -> Dict[str, Any]:
        deadline = time.time() + max(15, timeout_seconds)
        while True:
            task = self.get_task(task_id)
            status = task.get("status")
            if status == "succeeded":
                return task
            if status in ("failed", "canceled"):
                err = task.get("error") or {}
                raise BeatAPIError(
                    err.get("message") or task.get("error_message") or f"Task {task_id} {status}",
                    code=err.get("code") if isinstance(err, dict) else None,
                    body=task,
                )
            if time.time() >= deadline:
                raise BeatAPIError(f"Task {task_id} timed out after {timeout_seconds}s (status={status})")
            time.sleep(max(3, min(15, int(task.get("poll_after_seconds") or 5))))

    def build_generate_payload(
        self,
        prompt: str,
        *,
        model: Optional[str] = None,
        quality: str = "standard",
        aspect_ratio: Optional[str] = None,
        speed: Optional[str] = None,
        draft: Optional[bool] = None,
        images: Optional[List[str]] = None,
        callback_url: Optional[str] = None,
    ) -> Dict[str, Any]:
        target = model or self.default_model
        check = validate_prompt_flags(prompt)
        if not check["valid"]:
            raise ValueError(check["warnings"][-1])

        payload: Dict[str, Any] = {"model": target, "action": "generate", "prompt": prompt}
        if aspect_ratio:
            if aspect_ratio not in ASPECT_RATIOS:
                raise ValueError(f"Unsupported aspect_ratio '{aspect_ratio}'.")
            payload["aspect_ratio"] = aspect_ratio
        if callback_url:
            if not callback_url.startswith("https://") or len(callback_url) > 2048:
                raise ValueError("callback_url must be a public HTTPS URL (<= 2048 chars).")
            payload["callback_url"] = callback_url

        if images:
            if target == "mj-v9":
                if quality == "4k":
                    raise ValueError('mj-v9 quality "4k" does not accept input images.')
                assert_https_urls(images, 1, 1, "mj-v9 generate")
            else:
                assert_https_urls(images, 1, 5, "mj-v8.2 generate")
            payload["images"] = images

        if target == "mj-v9":
            if quality not in ("standard", "hd", "4k"):
                raise ValueError("mj-v9 quality must be 'standard', 'hd', or '4k'.")
            payload["quality"] = quality
        else:
            if quality == "4k":
                raise ValueError('mj-v8.2 only supports quality "standard" or "hd". Use "mj-v9" for "4k".')
            if draft and quality == "hd":
                raise ValueError('mj-v8.2 draft mode cannot be combined with quality "hd".')
            payload["quality"] = quality
            if speed:
                payload["speed"] = speed
            if draft is not None:
                payload["draft"] = draft
        return payload

    def generate(
        self,
        prompt: str,
        *,
        model: Optional[str] = None,
        quality: str = "standard",
        aspect_ratio: Optional[str] = None,
        speed: Optional[str] = None,
        draft: Optional[bool] = None,
        images: Optional[List[str]] = None,
        callback_url: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        payload = self.build_generate_payload(
            prompt,
            model=model,
            quality=quality,
            aspect_ratio=aspect_ratio,
            speed=speed,
            draft=draft,
            images=images,
            callback_url=callback_url,
        )
        return self.create_task(payload, idempotency_key=idempotency_key)

    def variation(
        self,
        source_task_id: str,
        index: int,
        *,
        model: Optional[str] = None,
        prompt: Optional[str] = None,
        callback_url: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Omit prompt for mj-v9 variation. A nonempty prompt raises ValueError."""
        target = model or self.default_model
        if target == "mj-v9" and prompt:
            raise ValueError("Omit prompt for mj-v9 variation. Use source_task_id and index.")
        assert_valid_task_id(source_task_id)
        assert_valid_index(index)
        payload: Dict[str, Any] = {
            "model": target,
            "action": "variation",
            "source_task_id": source_task_id,
            "index": index,
        }
        if prompt:
            check = validate_prompt_flags(prompt)
            if not check["valid"]:
                raise ValueError(check["warnings"][-1])
            payload["prompt"] = prompt
        if callback_url:
            payload["callback_url"] = callback_url
        return self.create_task(payload, idempotency_key=idempotency_key)

    def blend(
        self,
        images: List[str],
        *,
        model: Optional[str] = None,
        aspect_ratio: str = "1:1",
        callback_url: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        assert_https_urls(images, 2, 5, "blend")
        if aspect_ratio not in BLEND_ASPECT_RATIOS:
            raise ValueError(f"blend aspect_ratio must be one of: {', '.join(BLEND_ASPECT_RATIOS)}")
        payload: Dict[str, Any] = {
            "model": model or self.default_model,
            "action": "blend",
            "images": images,
            "aspect_ratio": aspect_ratio,
        }
        if callback_url:
            payload["callback_url"] = callback_url
        return self.create_task(payload, idempotency_key=idempotency_key)

    def upscale(self, source_task_id: str, index: int, *, speed: Optional[str] = None) -> Dict[str, Any]:
        assert_valid_task_id(source_task_id)
        assert_valid_index(index)
        payload: Dict[str, Any] = {
            "model": "mj-v8.2",
            "action": "upscale",
            "source_task_id": source_task_id,
            "index": index,
        }
        if speed:
            payload["speed"] = speed
        return self.create_task(payload)

    def describe(self, image_url: str) -> Dict[str, Any]:
        assert_https_urls([image_url], 1, 1, "describe")
        return self.create_task({"model": "mj-v8.2", "action": "describe", "images": [image_url]})


def extract_media_urls(task: Dict[str, Any]) -> List[str]:
    output = task.get("output") or {}
    media = output.get("media")
    if isinstance(media, list):
        return [str(item["url"]) for item in media if isinstance(item, dict) and item.get("url")]
    if isinstance(output.get("url"), str) and output["url"]:
        return [output["url"]]
    return []
