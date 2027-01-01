# Midjourney V9 API for Python

[**Try Midjourney V9**](https://beatapi.io/midjourney-api?variant=mj-v9) · [Prompt gallery](https://beatapi.io/midjourney-v9-prompts) · [API docs](https://beatapi.io/docs/api-reference/image-api/mj-v9)

Generate images from Python 3.10+ or the command line. This SDK uses the standard library.

> Prices in the videos and EP11 may be outdated. HD costs more than Standard, and `--thinking` costs extra. Check [current V9 rates per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing).

[YouTube · V9 tutorial](https://www.youtube.com/watch?v=4RQqiC8I4Ng) · [Spotify · EP11](https://open.spotify.com/episode/2V1xLy5Jz8kV6KP7djeA9J)\
[日本語（収録時の料金）](https://www.youtube.com/watch?v=pgZFgEG4P0w) · [한국어 (녹화 당시 요금)](https://www.youtube.com/watch?v=CP7FsIsz2vA) · [Русский (цены на дату записи)](https://www.youtube.com/watch?v=k_BJpT3mQMA)

## Install and validate a prompt

The pinned GitHub revision and Python 0.1.1 underestimate V9 HD and 4K. They cannot quote Thinking. Check [V9 billing per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing) before submitting a task.

```sh
# Python 3.10+ and Git. This example pins the GitHub source.
python -m pip install "git+https://github.com/BeatAPI/midjourney-api.git@cacdab216b11908effca894825135a87466ae8fc"
beatapi-midjourney-v9 validate --prompt "Blue glass on limestone --s 150"
```

V9 bills per call. Standard and HD each return four images at different rates. 4K returns one image. Adding `--thinking` to a Standard or HD prompt costs extra. 4K rejects it. [Current V9 prices per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing). Use the `quality` argument to select resolution. V9 rejects `--q`. Omit input images for V9 4K. The shared offline flag checker can accept `--q` and does not check the model or resolution.

## Generate and wait

Set `BEATAPI_API_KEY` in your environment. Running this example submits one paid HD Thinking request.

```python
from beatapi_midjourney_v9 import MidjourneyClient, extract_media_urls

client = MidjourneyClient(default_model="mj-v9")
task = client.generate("Blue glass on limestone --thinking", quality="hd")
result = client.wait_for_task(task["id"])
print(extract_media_urls(result))
```

[API reference](https://beatapi.io/docs/api-reference/image-api/mj-v9) · [Prompt gallery](https://beatapi.io/midjourney-v9-prompts) · [SDK and V8.2 examples](https://github.com/BeatAPI/midjourney-api)
