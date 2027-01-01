#!/usr/bin/env node
import { estimateMidjourneyCost } from '../dist/index.js';

if (process.argv.length > 3) {
  console.error('Usage: node scripts/estimate-cost.mjs [calls]. For Thinking see https://beatapi.io/docs/api-reference/image-api/mj-v9#billing');
  process.exit(2);
}
const calls = Number(process.argv[2] ?? 10);
const presets = [
  { model: 'mj-v9', action: 'generate', quality: 'standard', calls },
  { model: 'mj-v9', action: 'generate', quality: 'hd', calls },
  { model: 'mj-v9', action: 'generate', quality: '4k', calls },
  { model: 'mj-v8.2', action: 'generate', speed: 'relax', quality: 'hd', calls },
  { model: 'mj-v8.2', action: 'generate', speed: 'fast', quality: 'standard', calls },
  { model: 'mj-v8.2', action: 'generate', speed: 'fast', quality: 'hd', calls },
  { model: 'mj-v8.2', action: 'upscale', calls },
  { model: 'mj-v8.2', action: 'describe', calls },
];

console.table(
  presets.map((p) => {
    const r = estimateMidjourneyCost(p);
    return {
      tier: r.tier,
      unitUsd: `$${r.unitUsd.toFixed(3)}`,
      calls: r.calls,
      totalUsd: `$${r.totalUsd.toFixed(3)}`,
      notes: r.notes,
    };
  }),
);
