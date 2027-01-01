import { randomUUID } from 'node:crypto';
import type {
  MidjourneyAction,
  MidjourneyModel,
  MidjourneySpeed,
  MidjourneyV82Quality,
  MidjourneyV9Quality,
} from './pricing.js';
import {
  assertActionSupported,
  assertHttpsUrls,
  assertValidIndex,
  assertValidTaskId,
  BLEND_ASPECT_RATIOS,
  validatePromptFlags,
} from './validation.js';

export const DEFAULT_BASE_URL = 'https://api.beatapi.io';

export interface MidjourneyClientOptions {
  apiKey?: string;
  baseUrl?: string;
  defaultModel?: MidjourneyModel;
  fetch?: typeof globalThis.fetch;
  userAgent?: string;
}

export interface TaskMediaItem {
  url: string;
  mime_type?: string;
  width?: number;
  height?: number;
}

export interface MidjourneyTask {
  id: string;
  model?: string;
  status: 'queued' | 'pending' | 'processing' | 'running' | 'succeeded' | 'failed' | 'canceled' | string;
  poll_after_seconds?: number;
  output?: {
    url?: string;
    media?: TaskMediaItem[];
    data?: {
      follow_ups?: string[];
      prompts?: string[];
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  usage?: Record<string, unknown>;
  error?: { message?: string; code?: string; type?: string };
  error_message?: string;
  [key: string]: unknown;
}

export interface WaitOptions {
  timeoutMs?: number;
  defaultIntervalMs?: number;
  onPoll?: (task: MidjourneyTask) => void;
}

export interface GenerateParams {
  model?: MidjourneyModel;
  prompt?: string;
  images?: string[];
  aspect_ratio?: string;
  quality?: MidjourneyV9Quality;
  speed?: MidjourneySpeed;
  draft?: boolean;
  callback_url?: string;
  idempotencyKey?: string;
}

export interface VariationParams {
  model?: MidjourneyModel;
  source_task_id: string;
  index: 1 | 2 | 3 | 4;
  /** Omit for mj-v9 variation. A nonempty prompt is rejected before submission. */
  prompt?: string;
  speed?: MidjourneySpeed;
  quality?: MidjourneyV82Quality;
  callback_url?: string;
  idempotencyKey?: string;
}

export interface UpscaleParams {
  source_task_id: string;
  index: 1 | 2 | 3 | 4;
  speed?: MidjourneySpeed;
  callback_url?: string;
  idempotencyKey?: string;
}

export interface RerollParams {
  source_task_id: string;
  prompt?: string;
  speed?: MidjourneySpeed;
  quality?: MidjourneyV82Quality;
  callback_url?: string;
  idempotencyKey?: string;
}

export interface RetextureParams {
  image: string;
  prompt: string;
  speed?: MidjourneySpeed;
  quality?: MidjourneyV82Quality;
  callback_url?: string;
  idempotencyKey?: string;
}

export interface EditParams {
  image: string;
  prompt: string;
  speed?: MidjourneySpeed;
  quality?: MidjourneyV82Quality;
  callback_url?: string;
  idempotencyKey?: string;
}

export interface BlendParams {
  model?: MidjourneyModel;
  images: string[];
  aspect_ratio?: (typeof BLEND_ASPECT_RATIOS)[number];
  speed?: MidjourneySpeed;
  quality?: MidjourneyV82Quality;
  callback_url?: string;
  idempotencyKey?: string;
}

export interface DescribeParams {
  image: string;
  callback_url?: string;
  idempotencyKey?: string;
}

export class BeatAPIError extends Error {
  status?: number;
  code?: string;
  body?: unknown;

  constructor(message: string, status?: number, code?: string, body?: unknown) {
    super(message);
    this.name = 'BeatAPIError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export class MidjourneyClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly defaultModel: MidjourneyModel;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly userAgent: string;

  constructor(options: MidjourneyClientOptions = {}) {
    this.apiKey = (options.apiKey ?? process.env.BEATAPI_API_KEY ?? '').trim();
    this.baseUrl = (options.baseUrl ?? process.env.BEATAPI_BASE_URL ?? DEFAULT_BASE_URL)
      .trim()
      .replace(/\/+$/, '');
    this.defaultModel = options.defaultModel ?? ((process.env.BEATAPI_MODEL as MidjourneyModel) || 'mj-v9');
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.userAgent = options.userAgent ?? 'beatapi-midjourney-api/1.0.1';
  }

  private requireApiKey(): string {
    if (!this.apiKey) {
      throw new BeatAPIError(
        'Missing BeatAPI API key. Pass { apiKey } or set BEATAPI_API_KEY (https://beatapi.io/dashboard/apikeys).',
      );
    }
    return this.apiKey;
  }

  private async requestJson<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: string,
    idempotencyKey?: string,
  ): Promise<T> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.requireApiKey()}`,
      'User-Agent': this.userAgent,
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      headers['Idempotency-Key'] = idempotencyKey ?? randomUUID();
    }

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      body,
    });

    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    if (text) {
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = { raw: text };
      }
    }

    if (!res.ok) {
      const err = (parsed.error as Record<string, unknown> | undefined) ?? parsed;
      const msg =
        (typeof err.message === 'string' && err.message) ||
        `BeatAPI request failed (${res.status} ${res.statusText})`;
      const code = typeof err.code === 'string' ? err.code : undefined;
      throw new BeatAPIError(msg, res.status, code, parsed);
    }

    return ((parsed.data as T | undefined) ?? (parsed as unknown as T));
  }

  async uploadFile(bytes: Uint8Array, contentType = 'image/png'): Promise<{ url: string; [key: string]: unknown }> {
    const res = await this.fetchImpl(`${this.baseUrl}/v1/files`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.requireApiKey()}`,
        'Content-Type': contentType,
        'Content-Length': String(bytes.byteLength),
        'User-Agent': this.userAgent,
      },
      body: Buffer.from(bytes),
    });

    const parsed = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      const err = (parsed.error as Record<string, unknown> | undefined) ?? parsed;
      throw new BeatAPIError(
        (typeof err.message === 'string' && err.message) || `File upload failed (${res.status})`,
        res.status,
      );
    }
    const payload = (parsed.data as Record<string, unknown> | undefined) ?? parsed;
    if (typeof payload.url !== 'string' || !payload.url) {
      throw new BeatAPIError('BeatAPI /v1/files response did not include a URL.');
    }
    return payload as { url: string };
  }

  async createTask(payload: Record<string, unknown>, idempotencyKey?: string): Promise<MidjourneyTask> {
    // Inspect exactly what fetch will send, including any toJSON or getter effects.
    const body = JSON.stringify(payload);
    if (body === undefined) throw new Error('Task creation requires a JSON body.');
    const task = JSON.parse(body);
    if (task && Object.hasOwn(task, 'model') && task.model === 'mj-v9' &&
        Object.hasOwn(task, 'action') && task.action === 'variation' && Object.hasOwn(task, 'prompt')) {
      throw new Error('Omit prompt for mj-v9 variation. Use source_task_id and index.');
    }
    return this.requestJson<MidjourneyTask>('POST', '/v1/images/tasks', body, idempotencyKey);
  }

  async getTask(taskId: string): Promise<MidjourneyTask> {
    return this.requestJson<MidjourneyTask>('GET', `/v1/tasks/${encodeURIComponent(taskId)}`);
  }

  async waitForTask(taskId: string, options: WaitOptions = {}): Promise<MidjourneyTask> {
    const timeoutMs = options.timeoutMs ?? 600_000;
    const defaultIntervalMs = options.defaultIntervalMs ?? 5_000;
    const deadline = Date.now() + timeoutMs;

    while (true) {
      const task = await this.getTask(taskId);
      options.onPoll?.(task);

      if (task.status === 'succeeded') return task;
      if (task.status === 'failed' || task.status === 'canceled') {
        throw new BeatAPIError(
          task.error?.message ?? task.error_message ?? `Task ${taskId} ended with status "${task.status}".`,
          undefined,
          task.error?.code,
          task,
        );
      }

      if (Date.now() >= deadline) {
        throw new BeatAPIError(`Task ${taskId} timed out after ${timeoutMs}ms (last status: ${task.status}).`);
      }

      const waitMs = Math.max(
        2_000,
        Math.min(15_000, (task.poll_after_seconds ? task.poll_after_seconds * 1000 : defaultIntervalMs)),
      );
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }

  buildGeneratePayload(params: GenerateParams): Record<string, unknown> {
    const model: MidjourneyModel = params.model ?? this.defaultModel;
    const payload: Record<string, unknown> = { model, action: 'generate' };

    if (params.prompt !== undefined) {
      const check = validatePromptFlags(params.prompt);
      if (check.refusedFlags.length > 0) {
        throw new Error(check.warnings[check.warnings.length - 1]);
      }
      payload.prompt = params.prompt;
    } else if (!(model === 'mj-v8.2' && params.images && params.images.length >= 2)) {
      throw new Error('prompt is required for generate (unless mj-v8.2 receives 2-5 images).');
    }

    if (params.images && params.images.length > 0) {
      if (model === 'mj-v9') {
        if (params.quality === '4k') {
          throw new Error('mj-v9 quality "4k" does not accept input images.');
        }
        assertHttpsUrls(params.images, 1, 1, 'mj-v9 generate');
      } else {
        assertHttpsUrls(params.images, 1, 5, 'mj-v8.2 generate');
      }
      payload.images = params.images;
    }

    if (params.aspect_ratio) payload.aspect_ratio = params.aspect_ratio;
    if (params.callback_url) payload.callback_url = params.callback_url;

    if (model === 'mj-v9') {
      if (params.quality) payload.quality = params.quality;
    } else {
      if (params.quality === '4k') {
        throw new Error('mj-v8.2 only supports quality "standard" or "hd". Use model "mj-v9" for "4k".');
      }
      if (params.draft && params.quality === 'hd') {
        throw new Error('mj-v8.2 draft mode cannot be combined with quality "hd".');
      }
      if (params.speed) payload.speed = params.speed;
      if (params.quality) payload.quality = params.quality;
      if (params.draft !== undefined) payload.draft = params.draft;
    }

    return payload;
  }

  async generate(params: GenerateParams): Promise<MidjourneyTask> {
    return this.createTask(this.buildGeneratePayload(params), params.idempotencyKey);
  }

  /** Alias for `generate()` matching classic Midjourney client naming. */
  async imagine(params: GenerateParams): Promise<MidjourneyTask> {
    return this.generate(params);
  }

  async variation(params: VariationParams): Promise<MidjourneyTask> {
    const model: MidjourneyModel = params.model ?? this.defaultModel;
    assertActionSupported(model, 'variation');
    const prompt = params.prompt;
    if (model === 'mj-v9' && prompt) throw new Error('Omit prompt for mj-v9 variation. Use source_task_id and index.');
    const { source_task_id, index } = params;
    assertValidTaskId(source_task_id);
    assertValidIndex(index);
    const payload: Record<string, unknown> = { model, action: 'variation', source_task_id, index };
    if (prompt) {
      const check = validatePromptFlags(prompt);
      if (check.refusedFlags.length > 0) throw new Error(check.warnings[check.warnings.length - 1]);
      payload.prompt = prompt;
    }
    if (model === 'mj-v8.2') {
      const { speed, quality } = params;
      if (speed) payload.speed = speed;
      if (quality) payload.quality = quality;
    }
    const callback = params.callback_url;
    if (callback) payload.callback_url = callback;
    return this.createTask(payload, params.idempotencyKey);
  }

  async upscale(params: UpscaleParams): Promise<MidjourneyTask> {
    assertValidTaskId(params.source_task_id);
    assertValidIndex(params.index);
    const payload: Record<string, unknown> = {
      model: 'mj-v8.2',
      action: 'upscale',
      source_task_id: params.source_task_id,
      index: params.index,
    };
    if (params.speed) payload.speed = params.speed;
    if (params.callback_url) payload.callback_url = params.callback_url;
    return this.createTask(payload, params.idempotencyKey);
  }

  async reroll(params: RerollParams): Promise<MidjourneyTask> {
    assertValidTaskId(params.source_task_id);
    const payload: Record<string, unknown> = {
      model: 'mj-v8.2',
      action: 'reroll',
      source_task_id: params.source_task_id,
    };
    if (params.prompt) {
      const check = validatePromptFlags(params.prompt);
      if (check.refusedFlags.length > 0) throw new Error(check.warnings[check.warnings.length - 1]);
      payload.prompt = params.prompt;
    }
    if (params.speed) payload.speed = params.speed;
    if (params.quality) payload.quality = params.quality;
    if (params.callback_url) payload.callback_url = params.callback_url;
    return this.createTask(payload, params.idempotencyKey);
  }

  async retexture(params: RetextureParams): Promise<MidjourneyTask> {
    assertHttpsUrls([params.image], 1, 1, 'retexture');
    const check = validatePromptFlags(params.prompt);
    if (check.refusedFlags.length > 0) throw new Error(check.warnings[check.warnings.length - 1]);
    const payload: Record<string, unknown> = {
      model: 'mj-v8.2',
      action: 'retexture',
      images: [params.image],
      prompt: params.prompt,
    };
    if (params.speed) payload.speed = params.speed;
    if (params.quality) payload.quality = params.quality;
    if (params.callback_url) payload.callback_url = params.callback_url;
    return this.createTask(payload, params.idempotencyKey);
  }

  async edit(params: EditParams): Promise<MidjourneyTask> {
    assertHttpsUrls([params.image], 1, 1, 'edit');
    const check = validatePromptFlags(params.prompt);
    if (check.refusedFlags.length > 0) throw new Error(check.warnings[check.warnings.length - 1]);
    const payload: Record<string, unknown> = {
      model: 'mj-v8.2',
      action: 'edit',
      images: [params.image],
      prompt: params.prompt,
    };
    if (params.speed) payload.speed = params.speed;
    if (params.quality) payload.quality = params.quality;
    if (params.callback_url) payload.callback_url = params.callback_url;
    return this.createTask(payload, params.idempotencyKey);
  }

  async blend(params: BlendParams): Promise<MidjourneyTask> {
    const model: MidjourneyModel = params.model ?? this.defaultModel;
    assertHttpsUrls(params.images, 2, 5, 'blend');
    if (params.aspect_ratio && !BLEND_ASPECT_RATIOS.includes(params.aspect_ratio)) {
      throw new Error(`blend aspect_ratio must be one of: ${BLEND_ASPECT_RATIOS.join(', ')}`);
    }
    const payload: Record<string, unknown> = {
      model,
      action: 'blend',
      images: params.images,
    };
    if (params.aspect_ratio) payload.aspect_ratio = params.aspect_ratio;
    if (model === 'mj-v8.2') {
      if (params.speed) payload.speed = params.speed;
      if (params.quality) payload.quality = params.quality;
    }
    if (params.callback_url) payload.callback_url = params.callback_url;
    return this.createTask(payload, params.idempotencyKey);
  }

  async describe(params: DescribeParams): Promise<MidjourneyTask> {
    assertHttpsUrls([params.image], 1, 1, 'describe');
    const payload: Record<string, unknown> = {
      model: 'mj-v8.2',
      action: 'describe',
      images: [params.image],
    };
    if (params.callback_url) payload.callback_url = params.callback_url;
    return this.createTask(payload, params.idempotencyKey);
  }
}

export function extractMediaUrls(task: MidjourneyTask): string[] {
  const media = task.output?.media;
  if (Array.isArray(media) && media.length > 0) {
    return media.map((m) => m.url).filter((u): u is string => typeof u === 'string' && u.length > 0);
  }
  if (typeof task.output?.url === 'string' && task.output.url) {
    return [task.output.url];
  }
  return [];
}

export type { MidjourneyAction };
