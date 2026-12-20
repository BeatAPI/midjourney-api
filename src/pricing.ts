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
    hd: 0.085,
    '4k': 0.1,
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
  const model: MidjourneyModel = input.model ?? 'mj-v9';
  const action: MidjourneyAction = input.action ?? 'generate';
  const calls = input.calls ?? 1;

  if (!Number.isInteger(calls) || calls < 1) {
    throw new Error('calls must be a positive integer');
  }

  if (model === 'mj-v9') {
    const allowed: MidjourneyV9Action[] = ['generate', 'variation', 'blend'];
    if (!allowed.includes(action as MidjourneyV9Action)) {
      throw new Error(`mj-v9 only supports actions: ${allowed.join(', ')}`);
    }
    const quality: MidjourneyV9Quality = input.quality ?? 'standard';
    if (quality === '4k' && action !== 'generate') {
      throw new Error('mj-v9 quality "4k" is only supported on action "generate"');
    }
    const unitUsd = MIDJOURNEY_RATES['mj-v9'][quality];
    const notes =
      quality === '4k'
        ? '1 image (~6K long side), no input images or follow-up actions'
        : quality === 'hd'
          ? '4 images (~2K HD), same rate as standard'
          : '4 images (~1K standard)';
    return {
      model,
      action,
      tier: `mj-v9-${quality}`,
      unitUsd,
      calls,
      totalUsd: Number((unitUsd * calls).toFixed(4)),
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

  const speed: MidjourneySpeed = input.speed ?? 'fast';
  const quality: MidjourneyV82Quality = input.quality === 'hd' ? 'hd' : 'standard';
  if (input.quality === '4k') {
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
