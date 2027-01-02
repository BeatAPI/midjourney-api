<p align="center">
  <a href="https://beatapi.io/midjourney-api?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api">
    <img src="https://cdn.beatapi.io/blog/midjourney-api-pricing/cover-1200x630.webp" alt="Midjourney API — V9 & V8.2 REST Client by BeatAPI" width="100%" />
  </a>
</p>

The cover shows the V8.2 Relax rate. For V9, see [V9 billing per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing).

[**Try Midjourney V9**](https://beatapi.io/midjourney-api?variant=mj-v9&utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · [Prompt gallery](https://beatapi.io/midjourney-v9-prompts?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · [API docs](https://beatapi.io/docs/api-reference/image-api/mj-v9?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api)

> Prices in the videos and EP11 may be outdated. HD costs more than Standard, and `--thinking` costs extra. Check [current V9 rates per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing).

[YouTube · V9 tutorial](https://www.youtube.com/watch?v=4RQqiC8I4Ng) · [Spotify · EP11](https://open.spotify.com/episode/2V1xLy5Jz8kV6KP7djeA9J)\
[日本語（収録時の料金）](https://www.youtube.com/watch?v=pgZFgEG4P0w) · [한국어 (녹화 당시 요금)](https://www.youtube.com/watch?v=CP7FsIsz2vA) · [Русский (цены на дату записи)](https://www.youtube.com/watch?v=k_BJpT3mQMA)

# Midjourney V9 & V8.2 API — Node.js, TypeScript, Python & cURL Client

[![npm version](https://img.shields.io/npm/v/@beatapi/midjourney-api?style=flat-square&color=1258ff)](https://www.npmjs.com/package/@beatapi/midjourney-api)
[![CI](https://github.com/BeatAPI/midjourney-api/actions/workflows/ci.yml/badge.svg)](https://github.com/BeatAPI/midjourney-api/actions/workflows/ci.yml)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-22c55e?style=flat-square)](https://github.com/BeatAPI/midjourney-api)
[![Powered by BeatAPI](https://img.shields.io/badge/Powered%20by-BeatAPI-1258ff?style=flat-square)](https://beatapi.io/midjourney-api)
[![Try on RapidAPI](https://img.shields.io/badge/Try%20on-RapidAPI-0055DA?style=flat-square)](https://rapidapi.com/kh844257437/api/midjourney-v9-api-ai-image-generator-grid-blend-4k)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

**[Midjourney API Overview](https://beatapi.io/midjourney-api?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · [GitBook guide (historical prices)](https://beatapi.gitbook.io/beatapi/model-guides/midjourney-v9-api-pricing-thinking-mode-and-4k-guide) · [GitHub V9 gallery](https://github.com/BeatAPI/awesome-midjourney-v9-prompts) · [MCP Server](https://github.com/BeatAPI/midjourney-mcp) · [n8n Node](https://github.com/BeatAPI/n8n-nodes-midjourney) · [ComfyUI Nodes](https://github.com/BeatAPI/midjourney-comfyui)**

A zero-dependency **Midjourney V9 API** & **Midjourney V8.2 API** starter kit (**Node.js / TypeScript SDK** `@beatapi/midjourney-api`, **Python SDK & CLI** `beatapi-midjourney-v9`, **`SKILL.md`** for AI coding agents, and **cURL**) for calling **`mj-v9`** and **`mj-v8.2`** over a standard REST API — **no Discord bots, no Discord user tokens, no browser cookies, and no monthly seat subscriptions**.

- **Midjourney V9 galleries** Browse the live web gallery at [beatapi.io/midjourney-v9-prompts](https://beatapi.io/midjourney-v9-prompts?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) or inspect the open GitHub catalog at [BeatAPI/awesome-midjourney-v9-prompts](https://github.com/BeatAPI/awesome-midjourney-v9-prompts)
- **Live Models:** `mj-v9` (Standard ~1K 4 images, HD ~2K 4 images, 4K ~6K long side single image) and `mj-v8.2` (full 8-action suite: `generate`, `variation`, `upscale`, `reroll`, `retexture`, `edit`, `blend`, `describe`, plus 24-image Draft mode)
- **Pay-as-you-go USD billing:** From **$0.02/call** (`upscale` / `describe`), **$0.055/call** (`mj-v8.2` Relax Standard & ~2K HD), and separate [Current V9 prices per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing) for each quality and Thinking mode
- **Drop-in replacement for discontinued Discord wrappers:** One unified Bearer API key on `https://api.beatapi.io/v1/images/tasks` with `Idempotency-Key`, webhook callbacks (`callback_url`), **7-day output retention**
- **Get an API key:** [beatapi.io/dashboard/apikeys](https://beatapi.io/dashboard/apikeys?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api)

---

## Why BeatAPI REST vs Discord-Bot Wrappers

| Capability | `@beatapi/midjourney-api` (BeatAPI REST) | Discord-Token / Self-Bot Clients |
| --- | --- | --- |
| **Account Risk & Setup** | Standard Bearer API key — no Discord account, channel ID, or cookie scraping | Requires Discord user token (`SALAI_TOKEN`); violates Discord ToS |
| **Midjourney V9 & V8.2** | Both `mj-v9` (incl. ~6K 4K) and `mj-v8.2` (all 8 actions) live on one endpoint | Fragile slash-command parsing breaks on Discord UI updates |
| **Pricing Model** | **$0/month** pure pay-per-call | $10–$120/mo Midjourney seats + VPS / proxy overhead |
| **Webhooks & Idempotency** | Native `callback_url` + `Idempotency-Key` + client-side flag validation | Manual WebSocket reconnects & duplicate-job risk |
| **Failed / Blocked Tasks** | HTTP 400 costs nothing. V9 moderation blocks after generation starts may incur a partial charge. Check `data.usage.credits_charged`. | Consumes fast GPU minutes |

---

## Architecture

```mermaid
flowchart LR
  A["Node.js / TypeScript / Python / cURL"] --> B["@beatapi/midjourney-api Client"]
  B -->|"Optional local file"| C["POST /v1/files"]
  C -->|"HTTPS image URL"| B
  B -->|"model=mj-v9 or mj-v8.2 + Idempotency-Key"| D["POST /v1/images/tasks"]
  D -->|"task_id"| E["Poll GET /v1/tasks/{id} or callback_url"]
  E -->|"succeeded"| F["output.media[] + output.data.follow_ups"]
  E -->|"failed / moderated"| G["Check usage.credits_charged"]
```

---

## Billing and outputs

### Midjourney V9 (`mj-v9`)

V9 bills per call. Standard and HD each return four images at different rates. 4K returns one image. Adding `--thinking` to a Standard or HD prompt costs extra. 4K rejects it. [Current V9 prices per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing).

| Spec | Quality | Output | Notes |
| --- | --- | --- | --- |
| `mj-v9-standard` | `standard` | 4 images (~1K) | Supports `generate`, `variation`, `blend` |
| `mj-v9-hd` | `hd` | 4 images (~2K) | Higher rate than Standard |
| `mj-v9-4k` | `4k` | 1 image (~6K long side) | `generate` only; returns 1 image (not 4), no input images or follow-up |

### Midjourney V8.2 (`mj-v8.2`)

| Spec | Speed & Quality | Output | BeatAPI Rate | Notes |
| --- | --- | --- | ---: | --- |
| `mj-v8.2-relax` | `relax` · `standard` | 4 images (2–5 min) | **$0.055** / call | Also covers `draft: true` (24 × 512px) |
| `mj-v8.2-relax-hd` | `relax` · `hd` | 4 images ~2K (2–5 min) | **$0.055** / call | Native ~2K HD at Relax Standard price |
| `mj-v8.2-fast` | `fast` · `standard` | 4 images (1–3 min) | **$0.08** / call | Fast queue for interactive apps |
| `mj-v8.2-fast-hd` | `fast` · `hd` | 4 images ~2K (1–3 min) | **$0.11** / call | Fast native ~2K HD |
| `mj-v8.2-upscale` | `upscale` | 1 standalone tile | **$0.02** / call | Extracts tile 1–4 from a finished grid |
| `mj-v8.2-describe` | `describe` | 4 text prompts | **$0.02** / call | Reverse-prompts any reference image |

---

## Quick Start

### 1. Node.js / TypeScript (npm)

Version 1.0.1 underestimates V9 HD and 4K. Offline estimates cover ordinary calls only. For Thinking, check [V9 billing per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing). For variation, specify the source quality.

```bash
npm install @beatapi/midjourney-api
export BEATAPI_API_KEY="sk-your-beatapi-key"
```

```ts
import { MidjourneyClient, extractMediaUrls } from '@beatapi/midjourney-api';

const mj = new MidjourneyClient(); // reads BEATAPI_API_KEY

// Generate 4 native ~2K HD images on Midjourney V9
const job = await mj.imagine({
  model: 'mj-v9',
  prompt: 'Editorial studio photo of cobalt glassware on travertine stone, morning sunlight --s 150',
  aspect_ratio: '16:9',
  quality: 'hd',
});

const finished = await mj.waitForTask(job.id);
console.log('Images:', extractMediaUrls(finished));
console.log('Follow-ups:', finished.output?.data?.follow_ups);

// Spin 4 variations from tile #2
const varied = await mj.variation({
  model: 'mj-v9',
  source_task_id: finished.id,
  index: 2,
});
console.log('Variation task:', varied.id);
```

### 2. Midjourney V8.2 Full Workflow (Relax HD + Upscale + Describe + Retexture)

```ts
import { MidjourneyClient, extractMediaUrls } from '@beatapi/midjourney-api';

const mj = new MidjourneyClient({ defaultModel: 'mj-v8.2' });

// 1. Describe a reference image into 4 Midjourney prompts ($0.02)
const descJob = await mj.describe({ image: 'https://example.com/reference.jpg' });
const descResult = await mj.waitForTask(descJob.id);
console.log('Prompts:', descResult.output?.data?.prompts);

// 2. Generate ~2K HD in Relax mode ($0.055)
const genJob = await mj.generate({
  model: 'mj-v8.2',
  prompt: 'Backlit dusk portrait on 85mm Kodak Portra 400 --s 120',
  aspect_ratio: '3:4',
  speed: 'relax',
  quality: 'hd',
});
const genDone = await mj.waitForTask(genJob.id);

// 3. Extract tile #1 standalone ($0.02)
const upJob = await mj.upscale({ source_task_id: genDone.id, index: 1 });
const upDone = await mj.waitForTask(upJob.id);
console.log('Standalone image:', extractMediaUrls(upDone)[0]);
```

### 3. Python 3 SDK & CLI (`beatapi-midjourney-v9`, Zero External Dependencies)

The pinned GitHub revision and Python 0.1.1 underestimate V9 HD and 4K. They cannot quote Thinking. Check [V9 billing per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing) before submitting a task.

```bash
# Python 3.10+ and Git. This example pins the GitHub source.
python -m pip install "git+https://github.com/BeatAPI/midjourney-api.git@cacdab216b11908effca894825135a87466ae8fc"
# Offline cost check & prompt flag validation (no API key needed)
beatapi-midjourney-v9 validate --prompt "Editorial ceramic vase --ar 3:4 --s 150"
```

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

*(Standalone module `python/client.py` is also preserved for direct vendoring without installing.)*

### 4. AI Agent Skill (`SKILL.md` / Skills.sh)

Install the bundled [`SKILL.md`](./SKILL.md) directly into Claude Code, Codex, Cursor, or OpenCode so agents validate `mj-v9` parameters and avoid HTTP 400 flag errors before billing:

```bash
npx skills add BeatAPI/midjourney-api
```

### 5. cURL

```bash
curl -X POST "https://api.beatapi.io/v1/images/tasks" \
  -H "Authorization: Bearer $BEATAPI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "mj-v9",
    "action": "generate",
    "prompt": "Minimal architectural concrete villa overlooking a misty pine valley --s 150 --thinking",
    "aspect_ratio": "16:9",
    "quality": "hd"
  }'
```

### 6. Offline USD Cost Estimator & Flag Validator (No API Key Needed)

Offline estimates cover ordinary calls only. For Thinking, check [V9 billing per call](https://beatapi.io/docs/api-reference/image-api/mj-v9#billing). For variation, specify the source quality.

```bash
git clone https://github.com/BeatAPI/midjourney-api.git
cd midjourney-api
npm ci && npm test
node scripts/estimate-cost.mjs 25
```

---

## Supported Actions & Prompt Flags

| Action | `mj-v9` | `mj-v8.2` | Required Fields |
| --- | :---: | :---: | --- |
| `generate` | ✅ | ✅ | `prompt` (or 2–5 `images` on `mj-v8.2`) |
| `variation` | ✅ | ✅ | `source_task_id` + `index` (`1`–`4`) |
| `blend` | ✅ | ✅ | `images` (2–5 HTTPS URLs) |
| `upscale` | — | ✅ | `source_task_id` + `index` (`1`–`4`) |
| `reroll` | — | ✅ | `source_task_id` |
| `retexture` | — | ✅ | `images` (1 HTTPS URL) + `prompt` |
| `edit` | — | ✅ | `images` (1 PNG with transparent mask) + `prompt` |
| `describe` | — | ✅ | `images` (1 HTTPS URL) |

- For V9, use `quality` instead of `--q`. Use `--thinking` only in Standard or HD generation prompts. The offline flag checker is shared with V8.2. It can accept `--q` and miss invalid 4K combinations. For V9 4K, omit both input images and `--thinking`.
- **Shared prompt flags:** `--ar`, `--s`, `--c`, `--seed`, `--exp`, `--raw`, `--no`, `--tile`, `--weird`, `--iw`, `--sref`, `--sw`
- **Refused prompt flags (HTTP 400 at $0 — pass JSON fields instead):** `--v`, `--niji`, `--fast`, `--relax`, `--turbo`, `--hd`, `--draft`, `--oref`, `--cref`, `--stop`, `--p`, `--bs`, `--repeat`, `--edit`, `--stealth`, `--public`

---

## BeatAPI Midjourney Ecosystem

| Repository | Purpose | Install / Link |
| --- | --- | --- |
| [`BeatAPI/midjourney-api`](https://github.com/BeatAPI/midjourney-api) | Node.js / TS SDK, Python SDK (`beatapi-midjourney-v9`), `SKILL.md` & cURL client | `npm i @beatapi/midjourney-api` · [Python source install](https://github.com/BeatAPI/midjourney-api#quick-start) · [PyPI](https://pypi.org/project/beatapi-midjourney-v9/) |
| [`BeatAPI/midjourney-mcp`](https://github.com/BeatAPI/midjourney-mcp) | Official MCP server (Claude, Cursor, Codex, Windsurf) | `npx -y @beatapi/midjourney-mcp` |
| [`BeatAPI/n8n-nodes-midjourney`](https://github.com/BeatAPI/n8n-nodes-midjourney) | n8n Community Node + 3 ready workflows | `n8n-nodes-midjourney` |
| [`BeatAPI/midjourney-comfyui`](https://github.com/BeatAPI/midjourney-comfyui) | ComfyUI custom nodes for V9 & V8.2 | Clone into `ComfyUI/custom_nodes/` |
| [`BeatAPI/awesome-midjourney-v9-prompts`](https://github.com/BeatAPI/awesome-midjourney-v9-prompts) | Creator projects, including prompts and templates | [Web Gallery](https://beatapi.io/midjourney-v9-prompts?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · GitHub catalog |

## Also Available On

[![Try on RapidAPI](https://img.shields.io/badge/Try%20on-RapidAPI-0055DA?style=flat-square)](https://rapidapi.com/kh844257437/api/midjourney-v9-api-ai-image-generator-grid-blend-4k)

- **RapidAPI Hub:** [Midjourney V9 API on RapidAPI](https://rapidapi.com/kh844257437/api/midjourney-v9-api-ai-image-generator-grid-blend-4k) — official BeatAPI access channel on RapidAPI Hub

[Model Overview](https://beatapi.io/midjourney-api?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · [V9 Prompt Gallery](https://beatapi.io/midjourney-v9-prompts?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · [API Reference (current rates under Billing)](https://beatapi.io/docs/api-reference/image-api/mj-v9?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · [GitBook guide (historical prices)](https://beatapi.gitbook.io/beatapi/model-guides/midjourney-v9-api-pricing-thinking-mode-and-4k-guide) · [Pricing Guide](https://beatapi.io/blog/midjourney-api-pricing?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · [API Keys](https://beatapi.io/dashboard/apikeys?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api) · [All BeatAPI Models](https://beatapi.io/model?utm_source=github&utm_medium=referral&utm_campaign=midjourney-api)
