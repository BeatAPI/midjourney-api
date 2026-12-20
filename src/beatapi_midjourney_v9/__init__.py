"""Zero-dependency Python SDK & CLI for BeatAPI Midjourney V9 (mj-v9) and V8.2 API."""
from .client import BeatAPIError, DEFAULT_BASE_URL, MidjourneyClient, extract_media_urls
from .pricing import MIDJOURNEY_RATES, estimate_midjourney_cost
from .validation import (
    ACCEPTED_PROMPT_FLAGS,
    ASPECT_RATIOS,
    BLEND_ASPECT_RATIOS,
    REFUSED_PROMPT_FLAGS,
    validate_prompt_flags,
)

__version__ = "0.1.0"

__all__ = [
    "ACCEPTED_PROMPT_FLAGS",
    "ASPECT_RATIOS",
    "BLEND_ASPECT_RATIOS",
    "BeatAPIError",
    "DEFAULT_BASE_URL",
    "MIDJOURNEY_RATES",
    "MidjourneyClient",
    "REFUSED_PROMPT_FLAGS",
    "__version__",
    "estimate_midjourney_cost",
    "extract_media_urls",
    "validate_prompt_flags",
]
