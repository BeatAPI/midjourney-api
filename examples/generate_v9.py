"""Generate images with Midjourney V9 (mj-v9) on BeatAPI."""
from python.client import MidjourneyClient, extract_media_urls


def main() -> None:
    client = MidjourneyClient(default_model="mj-v9")

    # 1. Generate 4 native ~2K HD images ($0.085/call on mj-v9)
    task = client.generate(
        "Editorial studio photo of cobalt glassware on travertine stone, morning sunlight --s 150",
        aspect_ratio="16:9",
        quality="hd",
    )
    print("Submitted task:", task["id"])

    done = client.wait_for_task(task["id"])
    urls = extract_media_urls(done)
    for i, url in enumerate(urls, start=1):
        print(f"Image {i}: {url}")
    print("Accepted follow-ups:", (done.get("output") or {}).get("data", {}).get("follow_ups"))


if __name__ == "__main__":
    main()
