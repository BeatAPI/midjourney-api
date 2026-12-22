# Midjourney V9 API for Python

[**Try Midjourney V9**](https://beatapi.io/midjourney-api?variant=mj-v9) · [Prompt gallery](https://beatapi.io/midjourney-v9-prompts) · [API docs](https://docs.beatapi.io/api-reference/image-api/mj-v9)

Generate images from Python 3.10+ or the command line. This SDK uses the standard library.

[YouTube · V9 演示](https://www.youtube.com/watch?v=4RQqiC8I4Ng) · [Spotify · EP11](https://open.spotify.com/episode/2V1xLy5Jz8kV6KP7djeA9J)\
[日本語](https://www.youtube.com/watch?v=pgZFgEG4P0w) · [한국어](https://www.youtube.com/watch?v=CP7FsIsz2vA) · [Русский](https://www.youtube.com/watch?v=k_BJpT3mQMA)

## Check cost offline

```sh
# Before the first PyPI release, install directly from GitHub with Git.
python -m pip install "git+https://github.com/BeatAPI/midjourney-api.git@cacdab216b11908effca894825135a87466ae8fc"
beatapi-midjourney-v9 estimate --model mj-v9 --quality hd --calls 10
beatapi-midjourney-v9 validate --prompt "Blue glass on limestone --s 150"
```

Ten HD calls cost $0.85. Each Standard or HD call returns four images for $0.085. A 4K call returns one image for $0.10. Append `--thinking` inside the prompt only for Standard or HD. Use the `quality` argument to select resolution. V9 rejects `--q`. Omit input images for V9 4K. The shared offline flag checker can accept `--q` and does not check the model or resolution.

## Generate and wait

Set `BEATAPI_API_KEY` in your environment. Running this example submits one paid HD request.

```python
from beatapi_midjourney_v9 import MidjourneyClient, extract_media_urls

client = MidjourneyClient(default_model="mj-v9")
task = client.generate("Blue glass on limestone --thinking", quality="hd")
result = client.wait_for_task(task["id"])
print(extract_media_urls(result))
```

[API reference](https://docs.beatapi.io/api-reference/image-api/mj-v9) · [Prompt gallery](https://beatapi.io/midjourney-v9-prompts) · [SDK and V8.2 examples](https://github.com/BeatAPI/midjourney-api)
