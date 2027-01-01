# beatapi-midjourney-v9

Python client for the [Midjourney v9 API](https://beatapi.io/midjourney-api) on BeatAPI. Submit image generation jobs and retrieve outputs from Python using one `BEATAPI_API_KEY`.

Review request parameters in the [Midjourney v9 API Documentation](https://beatapi.io/docs/api-reference/image-api/mj-v9), pull inspiration from the [Midjourney v9 Prompt Gallery](https://beatapi.io/midjourney-v9-prompts), and check current pay-as-you-go rates on [BeatAPI Pricing](https://beatapi.io/pricing).

## Installation

Version 0.1.1 underestimates ordinary HD and 4K costs. The example below uses the higher HD Thinking rate. See [V9 billing per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing).

```bash
python -m pip install beatapi-midjourney-v9
export BEATAPI_API_KEY="your-api-key"
```

## Python

```python
from beatapi_midjourney_v9 import MidjourneyClient, extract_media_urls

client = MidjourneyClient(default_model="mj-v9")
task = client.generate(
    "Minimal architectural concrete villa overlooking a misty pine valley --s 150 --thinking",
    aspect_ratio="16:9",
    quality="hd",
)
result = client.wait_for_task(task["id"])
print(extract_media_urls(result))
```

## Billing

V9 bills per call. Standard and HD each return four images at different rates. 4K returns one image. Adding `--thinking` to a Standard or HD prompt costs extra. 4K rejects it. [Current V9 prices per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing). Offline estimates cover ordinary calls only.

## Resources

- **Model Page**: [Midjourney v9 API](https://beatapi.io/midjourney-api)
- **Pricing**: [BeatAPI Pricing](https://beatapi.io/pricing)
- **API Reference**: [Midjourney v9 API Documentation](https://beatapi.io/docs/api-reference/image-api/mj-v9)
- **Prompt Examples**: [Midjourney v9 Prompt Gallery](https://beatapi.io/midjourney-v9-prompts)
- **Repository**: [BeatAPI/midjourney-api on GitHub](https://github.com/BeatAPI/midjourney-api)
- **Issues**: [BeatAPI/midjourney-api issues](https://github.com/BeatAPI/midjourney-api/issues)
