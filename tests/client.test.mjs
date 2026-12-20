import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BeatAPIError,
  estimateMidjourneyCost,
  extractMediaUrls,
  MidjourneyClient,
  validatePromptFlags,
} from '../dist/index.js';

test('estimates verified BeatAPI Midjourney V9 and V8.2 pricing accurately', () => {
  assert.equal(estimateMidjourneyCost({ model: 'mj-v9', quality: 'standard', calls: 10 }).totalUsd, 0.85);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v9', quality: 'hd', calls: 10 }).totalUsd, 0.85);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v9', quality: '4k', calls: 5 }).totalUsd, 0.5);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', speed: 'relax', quality: 'hd', calls: 10 }).totalUsd, 0.55);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', speed: 'fast', quality: 'standard', calls: 10 }).totalUsd, 0.8);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', speed: 'fast', quality: 'hd', calls: 10 }).totalUsd, 1.1);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', action: 'upscale', calls: 4 }).totalUsd, 0.08);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', action: 'describe', calls: 3 }).totalUsd, 0.06);
  assert.throws(() => estimateMidjourneyCost({ model: 'mj-v9', action: 'upscale' }));
  assert.throws(() => estimateMidjourneyCost({ model: 'mj-v8.2', quality: '4k' }));
});

test('validates Midjourney prompt flags and catches refused gateway flags', () => {
  const ok = validatePromptFlags('Editorial studio portrait --ar 3:4 --s 150 --raw');
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.acceptedFlags, ['--ar', '--s', '--raw']);

  const bad = validatePromptFlags('Editorial portrait --v 7 --fast --hd');
  assert.equal(bad.valid, false);
  assert.deepEqual(bad.refusedFlags, ['--v', '--fast', '--hd']);
});

test('validates V9 4K and V8.2 draft constraints before calling gateway', () => {
  const client = new MidjourneyClient({ apiKey: 'test-key' });
  assert.throws(() =>
    client.buildGeneratePayload({
      model: 'mj-v9',
      prompt: 'Product render',
      quality: '4k',
      images: ['https://example.com/ref.png'],
    }),
  );
  assert.throws(() =>
    client.buildGeneratePayload({
      model: 'mj-v8.2',
      prompt: 'Product render',
      draft: true,
      quality: 'hd',
    }),
  );
  const v9Payload = client.buildGeneratePayload({
    model: 'mj-v9',
    prompt: 'Sunset coast --s 120',
    quality: 'hd',
    aspect_ratio: '16:9',
  });
  assert.deepEqual(v9Payload, {
    model: 'mj-v9',
    action: 'generate',
    prompt: 'Sunset coast --s 120',
    aspect_ratio: '16:9',
    quality: 'hd',
  });
});

test('creates task, polls until succeeded, and extracts media URLs with mocked fetch', async () => {
  const calls = [];
  let pollCount = 0;
  const mockFetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (String(url).endsWith('/v1/images/tasks')) {
      return new Response(JSON.stringify({ data: { id: 'task_0123456789abcdef0123456789abcdef', status: 'queued' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    pollCount += 1;
    return new Response(
      JSON.stringify({
        data: {
          id: 'task_0123456789abcdef0123456789abcdef',
          status: 'succeeded',
          output: {
            media: [
              { url: 'https://cdn.beatapi.io/mock/1.png' },
              { url: 'https://cdn.beatapi.io/mock/2.png' },
            ],
            data: { follow_ups: ['variation'] },
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const client = new MidjourneyClient({ apiKey: 'test-key', fetch: mockFetch });
  const task = await client.imagine({ model: 'mj-v9', prompt: 'Minimalist cabin in snow', quality: 'hd' });
  assert.equal(task.id, 'task_0123456789abcdef0123456789abcdef');

  const done = await client.waitForTask(task.id, { defaultIntervalMs: 10 });
  assert.equal(pollCount, 1);
  assert.deepEqual(extractMediaUrls(done), [
    'https://cdn.beatapi.io/mock/1.png',
    'https://cdn.beatapi.io/mock/2.png',
  ]);

  const variation = await client.variation({
    model: 'mj-v9',
    source_task_id: task.id,
    index: 2,
  });
  assert.equal(variation.status, 'queued');
  assert.equal(calls[2].body.action, 'variation');
  assert.equal(calls[2].body.index, 2);
});

test('throws BeatAPIError when API key is missing', async () => {
  const client = new MidjourneyClient({ apiKey: '' });
  await assert.rejects(() => client.generate({ prompt: 'Hello' }), BeatAPIError);
});
