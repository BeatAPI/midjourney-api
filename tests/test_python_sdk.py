import io
import json
import sys
import unittest
from unittest.mock import patch
from contextlib import redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from beatapi_midjourney_v9 import (
    BeatAPIError,
    MidjourneyClient,
    estimate_midjourney_cost,
    extract_media_urls,
    validate_prompt_flags,
)
from beatapi_midjourney_v9.cli import main as cli_main


class TestBeatAPIMidjourneyV9SDK(unittest.TestCase):
    def test_variation_prompt_uses_resolved_model(self) -> None:
        from runpy import run_path

        class Misleading(dict):
            def get(self, key, default=None):
                raise AssertionError("Do not consult the original mapping")

        clients = [MidjourneyClient]
        standalone = Path(__file__).resolve().parents[1] / "python" / "client.py"
        if standalone.is_file():  # Included in the repository and npm package, outside the Python sdist.
            clients.append(run_path(str(standalone))["MidjourneyClient"])

        task_id = "task_" + "a" * 32
        for cls in clients:
            client = cls(api_key="mock", default_model="mj-v8.2")
            with patch("urllib.request.urlopen", side_effect=lambda *_a, **_kw: io.BytesIO(b'{"data":{"status":"queued"}}')) as request:
                for prompt in ("photo", "   ", "photo --v 7"):
                    with self.assertRaises(ValueError) as error:
                        client.variation(task_id, 2, model="mj-v9", prompt=prompt)
                    self.assertEqual(str(error.exception), "Omit prompt for mj-v9 variation. Use source_task_id and index.")
                with self.assertRaises(ValueError) as invalid:
                    client.variation("private-id", 0, model="mj-v9", prompt="private-text")
                self.assertEqual(str(invalid.exception), "Omit prompt for mj-v9 variation. Use source_task_id and index.")
                for prompt in ("photo", "", None):
                    with self.assertRaisesRegex(ValueError, "Omit prompt"):
                        client.create_task(dict(model="mj-v9", action="variation", source_task_id=task_id, index=2, prompt=prompt))
                raw = Misleading(model="mj-v9", action="variation", prompt="private-text")
                for key in ("mock", ""):
                    with self.assertRaisesRegex(ValueError, "^Omit prompt for mj-v9 variation"):
                        cls(api_key=key).create_task(raw)
                request.assert_not_called()
                del raw["action"]
                client.create_task(raw)
                self.assertEqual(json.loads(request.call_args.args[0].data), raw)
                for prompt in (None, ""):
                    client.variation(task_id, 2, model="mj-v9", prompt=prompt)
                    self.assertNotIn("prompt", json.loads(request.call_args.args[0].data))
                client.variation(task_id, 2, prompt="photo")
                self.assertEqual(json.loads(request.call_args.args[0].data)["prompt"], "photo")

    def test_offline_rates_per_call(self) -> None:
        self.assertEqual(estimate_midjourney_cost(model="mj-v9", quality="standard", calls=10)["total_usd"], 0.85)
        self.assertEqual(estimate_midjourney_cost(model="mj-v9", quality="hd", calls=10)["total_usd"], 1.3)
        self.assertEqual(estimate_midjourney_cost(model="mj-v9", quality="4k", calls=5)["total_usd"], 0.75)
        for quality, unit, three in (("standard", 0.085, 0.255), ("hd", 0.13, 0.39), ("4k", 0.15, 0.45)):
            single = estimate_midjourney_cost(quality=quality)
            self.assertEqual(single["unit_usd"], unit)
            self.assertEqual(single["total_usd"], unit)
            self.assertEqual(estimate_midjourney_cost(quality=quality, calls=3)["total_usd"], three)
        self.assertEqual(estimate_midjourney_cost(action="variation", quality="hd")["unit_usd"], 0.13)
        with self.assertRaisesRegex(ValueError, "4k"):
            estimate_midjourney_cost(action="blend", quality="4k")
        for calls in (0, -1, 1.5, True):
            with self.assertRaisesRegex(ValueError, "positive integer"):
                estimate_midjourney_cost(calls=calls)
        self.assertEqual(
            estimate_midjourney_cost(model="mj-v8.2", speed="relax", quality="hd", calls=10)["total_usd"], 0.55
        )
        self.assertEqual(estimate_midjourney_cost(model="mj-v8.2", action="upscale", calls=4)["total_usd"], 0.08)
        with self.assertRaises(ValueError):
            estimate_midjourney_cost(model="mj-v9", action="upscale")
        with self.assertRaises(ValueError):
            estimate_midjourney_cost(model="mj-v9", action="variation", quality="4k")

    def test_large_v9_totals(self) -> None:
        for quality, calls, expected in [
            ("standard", 9_999_999_999_500, 849_999_999_957.5),
            ("hd", 9_999_999_999_501, 1_299_999_999_935.13),
            ("4k", 9_999_999_999_999, 1_499_999_999_999.85),
            ("4k", 2**53 - 1, 1_351_079_888_211_148.5),
        ]:
            self.assertEqual(estimate_midjourney_cost(quality=quality, calls=calls)["total_usd"], expected)

    def test_reject_unsupported_estimates(self) -> None:
        self.assertEqual(estimate_midjourney_cost()["unit_usd"], 0.085)
        for args in ({"thinking": True}, {"thinking": "on"}, {"thinking": False},
                     {"prompt": "photo --thinking", "quality": "4k"}, {"prompt": "photo"}):
            with self.assertRaises(TypeError):
                estimate_midjourney_cost(**args)
        for args in ({"model": "mj-v9-hd-thinking"}, {"quality": "standard_thinking"},
                     {"model": "mj-v8.2", "quality": "hd_thinking"}, {"speed": "thinking"}):
            with self.assertRaises(ValueError):
                estimate_midjourney_cost(**args)

    def test_prompt_validation(self) -> None:
        ok = validate_prompt_flags("Editorial studio vase --ar 3:4 --s 150 --sref 12345 --no blur")
        self.assertTrue(ok["valid"])
        self.assertEqual(ok["accepted_flags"], ["--ar", "--s", "--sref", "--no"])

        bad = validate_prompt_flags("Portrait --v 9 --hd --fast")
        self.assertFalse(bad["valid"])
        self.assertEqual(bad["refused_flags"], ["--v", "--hd", "--fast"])

    def test_payload_contract_and_guards(self) -> None:
        client = MidjourneyClient(api_key="test-key")
        payload = client.build_generate_payload(
            "Architectural concrete villa --s 150",
            model="mj-v9",
            quality="hd",
            aspect_ratio="16:9",
        )
        self.assertEqual(
            payload,
            {
                "model": "mj-v9",
                "action": "generate",
                "prompt": "Architectural concrete villa --s 150",
                "aspect_ratio": "16:9",
                "quality": "hd",
            },
        )
        with self.assertRaises(ValueError):
            client.build_generate_payload(
                "4K hero shot",
                model="mj-v9",
                quality="4k",
                images=["https://example.com/ref.png"],
            )

    def test_extract_media_urls_and_missing_key(self) -> None:
        urls = extract_media_urls(
            {"output": {"media": [{"url": "https://cdn.beatapi.io/a.png"}, {"url": "https://cdn.beatapi.io/b.png"}]}}
        )
        self.assertEqual(urls, ["https://cdn.beatapi.io/a.png", "https://cdn.beatapi.io/b.png"])
        client = MidjourneyClient(api_key="")
        with self.assertRaises(BeatAPIError):
            client.get_task("task_0123456789abcdef0123456789abcdef")

    def test_cli_offline_commands(self) -> None:
        buf = io.StringIO()
        with redirect_stdout(buf):
            code = cli_main(["estimate", "--model", "mj-v9", "--quality", "hd", "--calls", "2"])
        self.assertEqual(code, 0)
        parsed = json.loads(buf.getvalue())
        self.assertEqual(parsed["unit_usd"], 0.13)
        self.assertEqual(parsed["total_usd"], 0.26)

        buf2 = io.StringIO()
        with redirect_stdout(buf2):
            code2 = cli_main(["validate", "--prompt", "Portrait --v 7"])
        self.assertEqual(code2, 1)


if __name__ == "__main__":
    unittest.main()
