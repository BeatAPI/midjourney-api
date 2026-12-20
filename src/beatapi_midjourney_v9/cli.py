"""Command-line interface for beatapi-midjourney-v9."""
from __future__ import annotations

import argparse
import json
import sys
from typing import List, Optional

from .client import MidjourneyClient, extract_media_urls
from .pricing import estimate_midjourney_cost
from .validation import validate_prompt_flags


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        prog="beatapi-midjourney-v9",
        description="BeatAPI Midjourney V9 & V8.2 CLI (offline cost estimator, flag validator, and task runner).",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_est = sub.add_parser("estimate", help="Estimate USD cost offline (no API key required)")
    p_est.add_argument("--model", default="mj-v9", choices=["mj-v9", "mj-v8.2"])
    p_est.add_argument("--action", default="generate")
    p_est.add_argument("--quality", default="standard", choices=["standard", "hd", "4k"])
    p_est.add_argument("--speed", default="fast", choices=["fast", "relax"])
    p_est.add_argument("--calls", type=int, default=1)

    p_val = sub.add_parser("validate", help="Validate Midjourney prompt flags offline (no API key required)")
    p_val.add_argument("--prompt", required=True)

    p_gen = sub.add_parser("generate", help="Submit a Midjourney generation task (requires BEATAPI_API_KEY)")
    p_gen.add_argument("--prompt", required=True)
    p_gen.add_argument("--model", default="mj-v9", choices=["mj-v9", "mj-v8.2"])
    p_gen.add_argument("--quality", default="standard", choices=["standard", "hd", "4k"])
    p_gen.add_argument("--aspect-ratio", default="1:1")
    p_gen.add_argument("--no-wait", action="store_true")

    args = parser.parse_args(argv)

    if args.command == "estimate":
        result = estimate_midjourney_cost(
            model=args.model,
            action=args.action,
            quality=args.quality,
            speed=args.speed,
            calls=args.calls,
        )
        print(json.dumps(result, indent=2))
        return 0

    if args.command == "validate":
        result = validate_prompt_flags(args.prompt)
        print(json.dumps(result, indent=2))
        return 0 if result["valid"] else 1

    if args.command == "generate":
        client = MidjourneyClient(default_model=args.model)
        task = client.generate(args.prompt, model=args.model, quality=args.quality, aspect_ratio=args.aspect_ratio)
        if args.no_wait:
            print(json.dumps(task, indent=2))
            return 0
        done = client.wait_for_task(task["id"])
        print(json.dumps({"task": done, "media_urls": extract_media_urls(done)}, indent=2))
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
