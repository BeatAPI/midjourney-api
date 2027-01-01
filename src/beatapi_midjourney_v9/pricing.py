"""Offline USD pricing calculator for BeatAPI Midjourney V9 & V8.2."""
from __future__ import annotations

from typing import Any, Dict

MIDJOURNEY_RATES: Dict[str, Dict[str, float]] = {
    "mj-v9": {
        "standard": 0.085,
        "hd": 0.13,
        "4k": 0.15,
    },
    "mj-v8.2": {
        "fast_standard": 0.08,
        "fast_hd": 0.11,
        "relax_standard": 0.055,
        "relax_hd": 0.055,
        "upscale": 0.02,
        "describe": 0.02,
    },
}

MJ_V9_ACTIONS = ("generate", "variation", "blend")
MJ_V82_ACTIONS = ("generate", "variation", "upscale", "reroll", "retexture", "edit", "blend", "describe")


def estimate_midjourney_cost(
    *,
    model: str = "mj-v9",
    action: str = "generate",
    quality: str = "standard",
    speed: str = "fast",
    calls: int = 1,
) -> Dict[str, Any]:
    if not isinstance(calls, int) or isinstance(calls, bool) or calls < 1:
        raise ValueError("calls must be a positive integer")

    if speed not in ("fast", "relax"):
        raise ValueError("speed must be 'fast' or 'relax'")

    if model == "mj-v9":
        if action not in MJ_V9_ACTIONS:
            raise ValueError(f"mj-v9 only supports actions: {', '.join(MJ_V9_ACTIONS)}")
        if quality not in MIDJOURNEY_RATES["mj-v9"]:
            raise ValueError("mj-v9 quality must be 'standard', 'hd', or '4k'")
        if quality == "4k" and action != "generate":
            raise ValueError('mj-v9 quality "4k" is only supported on action "generate"')
        unit_usd = MIDJOURNEY_RATES["mj-v9"][quality]
        # Below 2**43 USD the binary64 spacing is smaller than one mill.
        total_mills = unit_usd * 1_000 * calls
        if total_mills.is_integer() and total_mills < 2**43 * 1_000 and not (action == "blend" and quality == "hd"):
            total = total_mills / 1_000
        else:
            total = round(unit_usd * calls, 4)
        notes = (
            "1 image (~6K long side), no input images or follow-up actions. Offline estimate only. Check current 4K rates at https://beatapi.io/docs/api-reference/image-api/mj-v9#billing"
            if quality == "4k"
            else "4 images (~2K HD). Offline estimate only. Check current HD and Thinking rates at https://beatapi.io/docs/api-reference/image-api/mj-v9#billing"
            if quality == "hd"
            else "4 images (~1K standard). Offline estimate excludes Thinking."
        )
        return {
            "model": model,
            "action": action,
            "tier": f"mj-v9-{quality}",
            "unit_usd": unit_usd,
            "calls": calls,
            "total_usd": total,
            "notes": notes,
        }

    if model != "mj-v8.2":
        raise ValueError(f"Unsupported model '{model}'. Expected 'mj-v9' or 'mj-v8.2'.")

    if quality not in ("standard", "hd", "4k"):
        raise ValueError("quality must be 'standard', 'hd', or '4k'")
    if action not in MJ_V82_ACTIONS:
        raise ValueError(f"mj-v8.2 unsupported action '{action}'")

    if action == "upscale":
        unit_usd = MIDJOURNEY_RATES["mj-v8.2"]["upscale"]
        return {
            "model": model,
            "action": action,
            "tier": "mj-v8.2-upscale",
            "unit_usd": unit_usd,
            "calls": calls,
            "total_usd": round(unit_usd * calls, 4),
            "notes": "Extracts 1 standalone tile from a 4-image grid; no follow-ups",
        }

    if action == "describe":
        unit_usd = MIDJOURNEY_RATES["mj-v8.2"]["describe"]
        return {
            "model": model,
            "action": action,
            "tier": "mj-v8.2-describe",
            "unit_usd": unit_usd,
            "calls": calls,
            "total_usd": round(unit_usd * calls, 4),
            "notes": "Turns 1 reference image into 4 suggested prompts",
        }

    if quality == "4k":
        raise ValueError('mj-v8.2 supports quality "standard" or "hd" (use mj-v9 for "4k")')
    norm_quality = "hd" if quality == "hd" else "standard"
    unit_usd = MIDJOURNEY_RATES["mj-v8.2"][f"{speed}_{norm_quality}"]
    tier = f"mj-v8.2-{speed}{'-hd' if norm_quality == 'hd' else ''}"
    notes = (
        "2-5 min turnaround; Relax HD costs the same $0.055 as Relax Standard"
        if speed == "relax"
        else "1-3 min turnaround; native ~2K HD 4-image grid"
        if norm_quality == "hd"
        else "1-3 min turnaround; standard 4-image grid (or 24 x 512px in draft mode)"
    )
    return {
        "model": model,
        "action": action,
        "tier": tier,
        "unit_usd": unit_usd,
        "calls": calls,
        "total_usd": round(unit_usd * calls, 4),
        "notes": notes,
    }
