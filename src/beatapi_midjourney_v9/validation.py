"""Prompt flag and request payload validation for BeatAPI Midjourney V9 & V8.2."""
from __future__ import annotations

import re
from typing import Any, Dict, List, Sequence

ACCEPTED_PROMPT_FLAGS = (
    "--ar",
    "--s",
    "--c",
    "--seed",
    "--exp",
    "--q",
    "--raw",
    "--no",
    "--tile",
    "--weird",
    "--iw",
    "--sref",
    "--sw",
)

REFUSED_PROMPT_FLAGS = (
    "--v",
    "--niji",
    "--fast",
    "--relax",
    "--turbo",
    "--hd",
    "--draft",
    "--oref",
    "--cref",
    "--stop",
    "--p",
    "--bs",
    "--repeat",
    "--edit",
    "--stealth",
    "--public",
)

ASPECT_RATIOS = (
    "1:1",
    "4:3",
    "3:4",
    "3:2",
    "2:3",
    "16:9",
    "9:16",
    "21:9",
    "9:21",
    "5:4",
    "4:5",
    "2:1",
    "1:2",
)

BLEND_ASPECT_RATIOS = ("1:1", "3:2", "2:3")

_FLAG_RE = re.compile(r"--[a-zA-Z]+")
_TASK_ID_RE = re.compile(r"^task_[0-9A-Za-z]{32}$")


def validate_prompt_flags(prompt: str) -> Dict[str, Any]:
    tokens = _FLAG_RE.findall(prompt)
    accepted_set = set(ACCEPTED_PROMPT_FLAGS)
    refused_set = set(REFUSED_PROMPT_FLAGS)

    accepted: List[str] = []
    refused: List[str] = []
    warnings: List[str] = []

    for raw in tokens:
        flag = raw.lower()
        if flag in refused_set:
            if flag not in refused:
                refused.append(flag)
        elif flag in accepted_set:
            if flag not in accepted:
                accepted.append(flag)
        else:
            warnings.append(f'Unknown flag "{raw}" may be rejected by the gateway.')

    if not prompt or len(prompt) > 2048:
        warnings.append(f"Prompt must be between 1 and 2048 characters (received {len(prompt)}).")

    if refused:
        warnings.append(
            f"Remove refused flags ({', '.join(refused)}). Use JSON fields (model, speed, quality, draft) instead; refused flags return HTTP 400 at $0."
        )

    return {
        "valid": len(refused) == 0 and 1 <= len(prompt) <= 2048,
        "refused_flags": refused,
        "accepted_flags": accepted,
        "warnings": warnings,
    }


def assert_valid_task_id(task_id: str) -> None:
    if not _TASK_ID_RE.match(task_id):
        raise ValueError(f'Invalid source_task_id "{task_id}". Expected format: task_<32 alphanumeric chars>.')


def assert_valid_index(index: int) -> None:
    if not isinstance(index, int) or isinstance(index, bool) or index < 1 or index > 4:
        raise ValueError(f'Invalid index "{index}". Expected integer 1, 2, 3, or 4.')


def assert_https_urls(urls: Sequence[str], min_count: int, max_count: int, label: str) -> None:
    if len(urls) < min_count or len(urls) > max_count:
        raise ValueError(f"{label} requires between {min_count} and {max_count} public HTTPS image URL(s).")
    for url in urls:
        if not isinstance(url, str) or not url.startswith("https://"):
            raise ValueError(f"All image URLs must start with https:// (received: {url}).")
