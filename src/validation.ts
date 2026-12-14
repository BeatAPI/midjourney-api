import type { MidjourneyAction, MidjourneyModel } from './pricing.js';

export const ACCEPTED_PROMPT_FLAGS = [
  '--ar',
  '--s',
  '--c',
  '--seed',
  '--exp',
  '--q',
  '--raw',
  '--no',
  '--tile',
  '--weird',
  '--iw',
  '--sref',
  '--sw',
] as const;

export const REFUSED_PROMPT_FLAGS = [
  '--v',
  '--niji',
  '--fast',
  '--relax',
  '--turbo',
  '--hd',
  '--draft',
  '--oref',
  '--cref',
  '--stop',
  '--p',
  '--bs',
  '--repeat',
  '--edit',
  '--stealth',
  '--public',
] as const;

export const ASPECT_RATIOS = [
  '1:1',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '16:9',
  '9:16',
  '21:9',
  '9:21',
  '5:4',
  '4:5',
  '2:1',
  '1:2',
] as const;

export const BLEND_ASPECT_RATIOS = ['1:1', '3:2', '2:3'] as const;

const TASK_ID_RE = /^task_[0-9A-Za-z]{32}$/;

export interface PromptValidationResult {
  valid: boolean;
  refusedFlags: string[];
  acceptedFlags: string[];
  warnings: string[];
}

export function validatePromptFlags(prompt: string): PromptValidationResult {
  const tokens = prompt.match(/--[a-zA-Z]+/g) ?? [];
  const refusedSet = new Set<string>(REFUSED_PROMPT_FLAGS);
  const acceptedSet = new Set<string>(ACCEPTED_PROMPT_FLAGS);

  const refusedFlags: string[] = [];
  const acceptedFlags: string[] = [];
  const warnings: string[] = [];

  for (const raw of tokens) {
    const flag = raw.toLowerCase();
    if (refusedSet.has(flag)) {
      if (!refusedFlags.includes(flag)) refusedFlags.push(flag);
    } else if (acceptedSet.has(flag)) {
      if (!acceptedFlags.includes(flag)) acceptedFlags.push(flag);
    } else {
      warnings.push(`Unknown flag "${raw}" may be rejected by the gateway.`);
    }
  }

  if (prompt.length > 2048) {
    warnings.push(`Prompt exceeds maximum length of 2048 characters (${prompt.length}).`);
  }

  if (refusedFlags.length > 0) {
    warnings.push(
      `Remove refused flags (${refusedFlags.join(', ')}). Use JSON fields (model, speed, quality, draft) instead; refused flags return HTTP 400 at $0.`,
    );
  }

  return {
    valid: refusedFlags.length === 0 && prompt.length > 0 && prompt.length <= 2048,
    refusedFlags,
    acceptedFlags,
    warnings,
  };
}

export function assertValidTaskId(taskId: string): void {
  if (!TASK_ID_RE.test(taskId)) {
    throw new Error(`Invalid source_task_id "${taskId}". Expected format: task_<32 alphanumeric chars>.`);
  }
}

export function assertValidIndex(index: number): void {
  if (!Number.isInteger(index) || index < 1 || index > 4) {
    throw new Error(`Invalid index "${index}". Expected integer 1, 2, 3, or 4.`);
  }
}

export function assertHttpsUrls(urls: string[], min: number, max: number, label: string): void {
  if (urls.length < min || urls.length > max) {
    throw new Error(`${label} requires between ${min} and ${max} public HTTPS image URL(s).`);
  }
  for (const url of urls) {
    if (!url.startsWith('https://')) {
      throw new Error(`All image URLs must start with https:// (received: ${url}).`);
    }
  }
}

export function assertActionSupported(model: MidjourneyModel, action: MidjourneyAction): void {
  if (model === 'mj-v9' && !['generate', 'variation', 'blend'].includes(action)) {
    throw new Error(`Action "${action}" is only supported on mj-v8.2 (mj-v9 supports generate, variation, blend).`);
  }
}
