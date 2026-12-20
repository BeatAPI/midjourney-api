import io
import json
import sys
import unittest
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
    def test_pricing_matches_live_rates(self) -> None:
        self.assertEqual(estimate_midjourney_cost(model="mj-v9", quality="standard", calls=10)["total_usd"], 0.85)
        self.assertEqual(estimate_midjourney_cost(model="mj-v9", quality="hd", calls=10)["total_usd"], 0.85)
        self.assertEqual(estimate_midjourney_cost(model="mj-v9", quality="4k", calls=5)["total_usd"], 0.5)
        self.assertEqual(
            estimate_midjourney_cost(model="mj-v8.2", speed="relax", quality="hd", calls=10)["total_usd"], 0.55
        )
        self.assertEqual(estimate_midjourney_cost(model="mj-v8.2", action="upscale", calls=4)["total_usd"], 0.08)
        with self.assertRaises(ValueError):
            estimate_midjourney_cost(model="mj-v9", action="upscale")
        with self.assertRaises(ValueError):
            estimate_midjourney_cost(model="mj-v9", action="variation", quality="4k")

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
        self.assertEqual(parsed["unit_usd"], 0.085)
        self.assertEqual(parsed["total_usd"], 0.17)

        buf2 = io.StringIO()
        with redirect_stdout(buf2):
            code2 = cli_main(["validate", "--prompt", "Portrait --v 7"])
        self.assertEqual(code2, 1)


if __name__ == "__main__":
    unittest.main()
