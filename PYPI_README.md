# beatapi-midjourney-v9

Python client for the [Midjourney v9 API](https://beatapi.io/midjourney-api) on BeatAPI. Submit image generation jobs and retrieve outputs from Python using one `BEATAPI_API_KEY`.

Review request parameters in the [Midjourney v9 API Documentation](https://beatapi.io/docs/api-reference/image-api/mj-v9), pull inspiration from the [Midjourney v9 Prompt Gallery](https://beatapi.io/midjourney-v9-prompts), and check current pay-as-you-go rates on [BeatAPI Pricing](https://beatapi.io/pricing).

## Installation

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

## Pricing snapshot

Standard and HD cost $0.085 per four-image call. A 4K call returns one image for $0.10.

## Resources

- **Model Page**: [Midjourney v9 API](https://beatapi.io/midjourney-api)
- **Pricing**: [BeatAPI Pricing](https://beatapi.io/pricing)
- **API Reference**: [Midjourney v9 API Documentation](https://beatapi.io/docs/api-reference/image-api/mj-v9)
- **Prompt Examples**: [Midjourney v9 Prompt Gallery](https://beatapi.io/midjourney-v9-prompts)
- **Repository**: [BeatAPI/midjourney-api on GitHub](https://github.com/BeatAPI/midjourney-api)
- **Issues**: [BeatAPI/midjourney-api issues](https://github.com/BeatAPI/midjourney-api/issues)
