export type MidjourneyModel = 'mj-v9' | 'mj-v8.2';
export type MidjourneyV9Action = 'generate' | 'variation' | 'blend';
export type MidjourneyV82Action =
  | 'generate'
  | 'variation'
  | 'upscale'
  | 'reroll'
  | 'retexture'
  | 'edit'
  | 'blend'
  | 'describe';
export type MidjourneyAction = MidjourneyV9Action | MidjourneyV82Action;
export type MidjourneyV9Quality = 'standard' | 'hd' | '4k';
export type MidjourneyV82Quality = 'standard' | 'hd';
export type MidjourneySpeed = 'fast' | 'relax';

export interface CostEstimateInput {
  model?: MidjourneyModel;
  action?: MidjourneyAction;
  quality?: MidjourneyV9Quality;
  speed?: MidjourneySpeed;
  calls?: number;
}

export interface CostEstimateResult {
  model: MidjourneyModel;
  action: MidjourneyAction;
  tier: string;
  unitUsd: number;
  calls: number;
  totalUsd: number;
  notes: string;
}

export const MIDJOURNEY_RATES = {
  'mj-v9': {
    standard: 0.085,
    hd: 0.13,
    '4k': 0.15,
  },
  'mj-v8.2': {
    fast_standard: 0.08,
    fast_hd: 0.11,
    relax_standard: 0.055,
    relax_hd: 0.055,
    upscale: 0.02,
    describe: 0.02,
  },
} as const;

export function estimateMidjourneyCost(input: CostEstimateInput = {}): CostEstimateResult {
  const allowedKeys = ['model', 'action', 'quality', 'speed', 'calls'];
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      'thinking' in input || 'prompt' in input ||
      Object.keys(input).some(key => !allowedKeys.includes(key))) {
    throw new Error('Use only model, action, quality, speed and calls. For Thinking see https://beatapi.io/docs/api-reference/image-api/mj-v9#billing');
  }
  const { model = 'mj-v9', action = 'generate', quality = 'standard', speed = 'fast', calls = 1 } = input;
  if (!['mj-v9', 'mj-v8.2'].includes(model)) throw new Error('Unsupported Midjourney model');
  if (!['standard', 'hd', '4k'].includes(quality)) throw new Error('Unsupported Midjourney quality');
  if (!['fast', 'relax'].includes(speed)) throw new Error('Unsupported Midjourney speed');
  if (model === 'mj-v8.2' && !['generate', 'variation', 'upscale', 'reroll', 'retexture', 'edit', 'blend', 'describe'].includes(action)) {
    throw new Error('Unsupported mj-v8.2 action');
  }

  if (!Number.isInteger(calls) || calls < 1) {
    throw new Error('calls must be a positive integer');
  }

  if (model === 'mj-v9') {
    const allowed: MidjourneyV9Action[] = ['generate', 'variation', 'blend'];
    if (!allowed.includes(action as MidjourneyV9Action)) {
      throw new Error(`mj-v9 only supports actions: ${allowed.join(', ')}`);
    }
    if (quality === '4k' && action !== 'generate') {
      throw new Error('mj-v9 quality "4k" is only supported on action "generate"');
    }
    const unitUsd = MIDJOURNEY_RATES['mj-v9'][quality];
    // Below 2^43 USD the binary64 spacing is smaller than one mill.
    const totalMills = unitUsd * 1_000 * calls;
    const total = Number.isSafeInteger(totalMills) && totalMills < 2 ** 43 * 1_000 && !(action === 'blend' && quality === 'hd')
      ? totalMills / 1_000
      : Number((unitUsd * calls).toFixed(4));
    const notes =
      quality === '4k'
        ? '1 image (~6K long side), no input images or follow-up actions. Offline estimate only. Check current 4K rates at https://beatapi.io/docs/api-reference/image-api/mj-v9#billing'
        : quality === 'hd'
          ? '4 images (~2K HD). Offline estimate only. Check current HD and Thinking rates at https://beatapi.io/docs/api-reference/image-api/mj-v9#billing'
          : '4 images (~1K standard). Offline estimate excludes Thinking.';
    return {
      model,
      action,
      tier: `mj-v9-${quality}`,
      unitUsd,
      calls,
      totalUsd: total,
      notes,
    };
  }

  if (action === 'upscale') {
    return {
      model,
      action,
      tier: 'mj-v8.2-upscale',
      unitUsd: MIDJOURNEY_RATES['mj-v8.2'].upscale,
      calls,
      totalUsd: Number((MIDJOURNEY_RATES['mj-v8.2'].upscale * calls).toFixed(4)),
      notes: 'Extracts 1 standalone tile from a 4-image grid; no follow-ups',
    };
  }

  if (action === 'describe') {
    return {
      model,
      action,
      tier: 'mj-v8.2-describe',
      unitUsd: MIDJOURNEY_RATES['mj-v8.2'].describe,
      calls,
      totalUsd: Number((MIDJOURNEY_RATES['mj-v8.2'].describe * calls).toFixed(4)),
      notes: 'Turns 1 reference image into 4 suggested prompts',
    };
  }

  if (quality === '4k') {
    throw new Error('mj-v8.2 supports quality "standard" or "hd" (use mj-v9 for "4k")');
  }

  const key = `${speed}_${quality}` as 'fast_standard' | 'fast_hd' | 'relax_standard' | 'relax_hd';
  const unitUsd = MIDJOURNEY_RATES['mj-v8.2'][key];
  const tier =
    speed === 'fast'
      ? quality === 'hd'
        ? 'mj-v8.2-fast-hd'
        : 'mj-v8.2-fast'
      : quality === 'hd'
        ? 'mj-v8.2-relax-hd'
        : 'mj-v8.2-relax';
  const notes =
    speed === 'relax'
      ? '2-5 min turnaround; Relax HD costs the same $0.055 as Relax Standard'
      : quality === 'hd'
        ? '1-3 min turnaround; native ~2K HD 4-image grid'
        : '1-3 min turnaround; standard 4-image grid (or 24 x 512px in draft mode)';

  return {
    model,
    action,
    tier,
    unitUsd,
    calls,
    totalUsd: Number((unitUsd * calls).toFixed(4)),
    notes,
  };
}
