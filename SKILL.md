---
name: midjourney-v9-api
description: Integrate Midjourney V9 (mj-v9: $0.085/call for 4x~1K standard or 4x~2K HD, $0.10/call for 1x~6K 4K) and Midjourney V8.2 (mj-v8.2) via BeatAPI REST API without Discord bots or cookies, with prompt guidance, local /v1/files uploads, and async task polling.
---

# Midjourney V9 & V8.2 API Skill (BeatAPI)

Use this skill when building, testing, or debugging **Midjourney V9** (`mj-v9`) or **Midjourney V8.2** (`mj-v8.2`) integrations through BeatAPI (`https://api.beatapi.io`) — no Discord bots, user tokens, or browser cookies required.

[**Try Midjourney V9**](https://beatapi.io/midjourney-api?variant=mj-v9)

## Authoritative Links & Live Pricing
- Midjourney API overview: https://beatapi.io/midjourney-api
- Midjourney V9 Prompt Gallery (107 verified cases): https://beatapi.io/midjourney-v9-prompts
- Official API reference (`mj-v9`): https://beatapi.io/docs/api-reference/image-api/mj-v9
- GitBook deep-dive guide (pricing, `--thinking`, 4K): https://wmhub.gitbook.io/beatapi/model-guides/midjourney-v9-api-pricing-thinking-mode-and-4k-guide
- Live pricing & API keys: https://beatapi.io/pricing · https://beatapi.io/dashboard/apikeys

### Live Pay-As-You-Go Rates (`mj-v9`)
- `model: "mj-v9"`, `quality: "standard"` — **$0.085 / call** → **4 images (~1K)**
- `model: "mj-v9"`, `quality: "hd"` — **$0.085 / call** → **4 images (~2K)**
- `model: "mj-v9"`, `quality: "4k"` — **$0.10 / call** → **1 single image (~6K long side)** *(important: returns 1 image, NOT 4 images)*
- Failed and moderated tasks are **100% free (automatic refund)**; results remain accessible for **7 days**.

### Legacy / Companion Rates (`mj-v8.2`)
- `relax` (`standard` or `hd`): **$0.055 / call** · `fast` (`standard`): **$0.08 / call** · `fast` (`hd`): **$0.11 / call** · `upscale`: **$0.02 / call** · `describe`: **$0.02 / call**.

## Exact Request Contract for `mj-v9` (Avoid HTTP 400)

### `POST https://api.beatapi.io/v1/images/tasks`
Exactly **9 accepted JSON fields** for `mj-v9`:
1. `model` (required): `"mj-v9"`
2. `action` (optional, default `"generate"`): `"generate"` | `"variation"` | `"blend"`
3. `prompt` (required for `generate`, 1–2048 chars; omitted for `variation` / `blend`): supports native Midjourney flags `--ar`, `--s`, `--sref`, `--no` (plus `--c`, `--seed`, `--exp`, `--raw`, `--tile`, `--weird`, `--iw`, `--sw`)
4. `quality` (optional, default `"standard"`): `"standard"` | `"hd"` | `"4k"` (`4k` is valid for `generate` only and does not accept `images` or follow-up actions)
5. `aspect_ratio` (optional, default `"1:1"`): `"1:1"`, `"4:3"`, `"3:4"`, `"3:2"`, `"2:3"`, `"16:9"`, `"9:16"`, `"21:9"`, `"9:21"`, `"5:4"`, `"4:5"`, `"2:1"`, `"1:2"` (`blend` accepts only `"1:1"`, `"2:3"`, `"3:2"`)
6. `images` (optional): public `https://` URL array (`generate`: max 1 image prompt; `blend`: 2–5 images; forbidden on `4k`)
7. `source_task_id` (required for `variation`): previously succeeded `mj-v9` task `id` (`task_<32 chars>`)
8. `index` (required for `variation`): integer `1`–`4`
9. `callback_url` (optional): public `https://` webhook URL (≤ 2048 chars)

### Common HTTP 400 Traps to Block Before Calling
- Never put `--v`, `--niji`, `--fast`, `--relax`, `--turbo`, `--hd`, `--draft`, `--oref`, `--cref`, `--stop`, `--p`, `--bs`, `--repeat`, `--edit`, `--stealth`, or `--public` inside `prompt`. Pass `model` and `quality` as JSON fields instead.
- Never send `action: "upscale" | "reroll" | "retexture" | "edit" | "describe"` with `model: "mj-v9"` (those belong to `mj-v8.2`).
- The offline flag checker is shared with V8.2 and cannot enforce all V9 rules. V9 rejects `--q`. For thinking mode, append `--thinking` inside `prompt` when generating at `standard` or `hd`, never `4k`.
- Never pass `images` when `quality: "4k"`.
- For `blend`, restrict `aspect_ratio` to `"1:1"`, `"2:3"`, or `"3:2"` and pass 2–5 `https://` URLs.

### Async Polling & Local File Upload
- Poll status: `GET https://api.beatapi.io/v1/tasks/{task_id}` (respect `poll_after_seconds`, default ~5s; extract image URLs from `output.media[].url`).
- Upload local reference images first: `POST https://api.beatapi.io/v1/files` → use returned `data.url`.
- Always attach `Idempotency-Key` (UUID) on task creation retries.

## Quick SDK & CLI Usage
```bash
# Node.js / TypeScript
npm install @beatapi/midjourney-api

# Python SDK and CLI
# PyPI release pending. Install from the pinned GitHub source with Python 3.10+ and Git.
python -m pip install "git+https://github.com/BeatAPI/midjourney-api.git@cacdab216b11908effca894825135a87466ae8fc"
beatapi-midjourney-v9 estimate --model mj-v9 --quality hd --calls 10
beatapi-midjourney-v9 validate --prompt "Editorial ceramic vase on travertine --ar 3:4 --s 150"
```
