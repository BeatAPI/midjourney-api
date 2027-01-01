import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BeatAPIError,
  estimateMidjourneyCost,
  extractMediaUrls,
  MidjourneyClient,
  validatePromptFlags,
} from '../dist/index.js';

test('estimates offline Midjourney V9 and V8.2 rates per call', () => {
  assert.equal(estimateMidjourneyCost({ model: 'mj-v9', quality: 'standard', calls: 10 }).totalUsd, 0.85);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v9', quality: 'hd', calls: 10 }).totalUsd, 1.3);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v9', quality: '4k', calls: 5 }).totalUsd, 0.75);
  for (const [quality, unit, three] of [['standard', 0.085, 0.255], ['hd', 0.13, 0.39], ['4k', 0.15, 0.45]]) {
    const single = estimateMidjourneyCost({ quality });
    assert.equal(single.unitUsd, unit);
    assert.equal(single.totalUsd, unit);
    assert.equal(estimateMidjourneyCost({ quality, calls: 3 }).totalUsd, three);
  }
  assert.equal(estimateMidjourneyCost({ action: 'variation', quality: 'hd' }).unitUsd, 0.13);
  for (const action of ['variation', 'blend']) {
    assert.throws(() => estimateMidjourneyCost({ action, quality: '4k' }), /4k/);
  }
  for (const calls of [0, -1, 1.5]) assert.throws(() => estimateMidjourneyCost({ calls }), /positive integer/);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', speed: 'relax', quality: 'hd', calls: 10 }).totalUsd, 0.55);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', speed: 'fast', quality: 'standard', calls: 10 }).totalUsd, 0.8);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', speed: 'fast', quality: 'hd', calls: 10 }).totalUsd, 1.1);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', action: 'upscale', calls: 4 }).totalUsd, 0.08);
  assert.equal(estimateMidjourneyCost({ model: 'mj-v8.2', action: 'describe', calls: 3 }).totalUsd, 0.06);
  assert.throws(() => estimateMidjourneyCost({ model: 'mj-v9', action: 'upscale' }));
  assert.throws(() => estimateMidjourneyCost({ model: 'mj-v8.2', quality: '4k' }));
});

test('keeps V9 mill precision without changing out-of-range estimates', () => {
  for (const [quality, calls, expected] of [
    ['standard', 9_999_999_999_500, 849_999_999_957.5],
    ['hd', 9_999_999_999_501, 1_299_999_999_935.13],
    ['4k', 9_999_999_999_999, 1_499_999_999_999.85],
    ['4k', Number.MAX_SAFE_INTEGER, 1_351_079_888_211_148.5],
  ]) {
    assert.equal(estimateMidjourneyCost({ quality, calls }).totalUsd, expected);
  }
});

test('rejects unsupported estimate fields and pseudo-tiers before applying defaults', () => {
  assert.equal(estimateMidjourneyCost().unitUsd, 0.085);
  for (const input of [
    { thinking: true }, { thinking: 'on', quality: 'hd', calls: 3 }, { thinking: false },
    { prompt: 'photo --thinking', quality: '4k' }, { prompt: 'photo' },
    { model: 'mj-v9-hd-thinking' }, { quality: 'standard_thinking' },
    { model: 'mj-v8.2', quality: 'hd_thinking' }, { speed: 'thinking' },
  ]) assert.throws(() => estimateMidjourneyCost(input));
});

test('rejects hidden or inherited estimate intent without reading getters', () => {
  class Quote {
    quality = 'hd';
    get thinking() { throw new Error('unexpected getter read'); }
  }
  for (const input of [
    new Quote(),
    Object.create({ thinking: true }),
    Object.defineProperty({ quality: 'hd' }, 'thinking', { value: true }),
    Object.create({ quality: '4k', prompt: 'photo --thinking' }),
    Object.defineProperty({}, 'prompt', { value: 'photo' }),
  ]) assert.throws(() => estimateMidjourneyCost(input), /For Thinking/);
  assert.equal(estimateMidjourneyCost(Object.create({ quality: 'hd', calls: 3 })).totalUsd, 0.39);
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

test('variation checks the resolved V9 model before sending a prompt', async () => {
  const calls = [];
  const client = new MidjourneyClient({ apiKey: 'mock', defaultModel: 'mj-v9', fetch: async (_, init) => {
    calls.push(JSON.parse(init.body));
    return Response.json({ data: { status: 'queued' } });
  } });
  const args = { source_task_id: 'task_' + 'a'.repeat(32), index: 2 };
  for (const prompt of ['photo', '   ', 'photo --v 7']) {
    await assert.rejects(client.variation({ ...args, prompt }), { message: 'Omit prompt for mj-v9 variation. Use source_task_id and index.' });
  }
  await assert.rejects(client.variation({ ...args, source_task_id: 'private-id', prompt: 'private-text' }), {
    message: 'Omit prompt for mj-v9 variation. Use source_task_id and index.',
  });
  for (const prompt of ['photo', '', null]) {
    await assert.rejects(client.createTask({ ...args, model: 'mj-v9', action: 'variation', prompt }), /Omit prompt/);
  }
  assert.equal(calls.length, 0);
  for (const prompt of [undefined, null, '']) await client.variation({ ...args, prompt });
  assert.ok(calls.every((body) => !('prompt' in body)));
  await client.variation({ ...args, model: 'mj-v8.2', prompt: 'photo' });
  assert.equal(calls.at(-1).prompt, 'photo');
});

test('variation reads prompt once and createTask checks the serialized body', async () => {
  const bodies = [];
  const fetch = async (_, init) => {
    bodies.push(JSON.parse(init.body));
    return Response.json({ data: { status: 'queued' } });
  };
  const client = new MidjourneyClient({ apiKey: 'mock', defaultModel: 'mj-v9', fetch });
  const task = { model: 'mj-v9', action: 'variation', source_task_id: 'task_' + 'b'.repeat(32), index: 2 };
  const generate = { model: 'mj-v9', prompt: 'studio' };
  let reads = 0;
  const moving = () => ({ ...task, get prompt() { return reads++ ? 'second' : undefined; } });
  await client.variation(moving());
  assert.equal(reads, 1);
  reads = 0;
  await client.createTask(moving());
  assert.equal(reads, 1);
  await client.createTask(Object.defineProperty({ ...generate }, 'action', { value: 'variation' }));
  await client.createTask(Object.assign(Object.create({ action: 'variation' }), generate));
  await client.createTask(Object.defineProperty({ ...generate }, 'action', { get() { throw Error('hidden'); } }));
  let calls = 0;
  await client.createTask({ ...task, prompt: 'ignored', toJSON() { calls++; return generate; } });
  assert.equal(calls, 1);
  for (const apiKey of ['mock', '']) {
    const c = new MidjourneyClient({ apiKey, fetch });
    await assert.rejects(c.createTask({ toJSON() { calls++; return { ...task, prompt: 'private' }; } }),
      { message: 'Omit prompt for mj-v9 variation. Use source_task_id and index.' });
  }
  assert.equal(calls, 3);
  assert.deepEqual(bodies, [task, task, generate, generate, generate, generate]);
});

test('createTask rejects a missing JSON body without affecting bodyless GETs', async () => {
  const calls = [];
  const fetch = async (_, init) => {
    calls.push(init);
    return Response.json({ data: { status: 'succeeded' } });
  };
  for (const apiKey of ['mock', '']) {
    const client = new MidjourneyClient({ apiKey, fetch });
    let reads = 0;
    const payload = { toJSON() { reads++; return undefined; } };
    await assert.rejects(client.createTask(payload, 'known'), { message: 'Task creation requires a JSON body.' });
    assert.equal(reads, 1);
    assert.equal(calls.length, 0);
  }
  await new MidjourneyClient({ apiKey: 'mock', fetch }).getTask('task_' + 'a'.repeat(32));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].body, undefined);
  assert.ok(!('Content-Type' in calls[0].headers) && !('Idempotency-Key' in calls[0].headers));
});
