// Tests for extension/providers.js. Run with: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../extension/providers.js', import.meta.url), 'utf8');

// Load providers.js in a fresh context whose fetch is the given stub.
function loadProviders(fetchStub) {
  const context = { fetch: fetchStub, AbortController, setTimeout, clearTimeout, Response, URL };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.FeedbiteProviders;
}

// Values created inside the vm context have that context's Array/Object
// prototypes, so compare them as plain JSON.
const plain = (value) => JSON.parse(JSON.stringify(value));

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

function chatReply(content) {
  return jsonResponse({ choices: [{ message: { content } }] });
}

test('parseSummary handles JSON, code fences and plain text', () => {
  const { parseSummary } = loadProviders();

  assert.deepEqual(
    plain(parseSummary('{"tldr":"A","details":"B"}')),
    { tldr: 'A', details: 'B', points: [], score: null, reason: '', hype: null }
  );
  assert.equal(parseSummary('```json\n{"tldr":"A"}\n```').tldr, 'A');

  const fallback = parseSummary('just text');
  assert.equal(fallback.tldr, '');
  assert.equal(fallback.details, 'just text');
});

test('parseSummary normalizes takeaways and verdict fields', () => {
  const { parseSummary } = loadProviders();

  assert.deepEqual(plain(parseSummary('{"points":["x"," ","y"]}').points), ['x', 'y']);
  assert.deepEqual(plain(parseSummary('{"points":"- one\\n2) two\\n• three"}').points), ['one', 'two', 'three']);

  const verdict = parseSummary('{"tldr":"t","score":"4","reason":"r","hype":"HIGH"}');
  assert.equal(verdict.score, 4);
  assert.equal(verdict.hype, 'high');

  const bad = parseSummary('{"score":9,"hype":"extreme"}');
  assert.equal(bad.score, null);
  assert.equal(bad.hype, null);
});

test('buildSystemPrompt reflects style and language', () => {
  const { buildSystemPrompt } = loadProviders();

  assert.match(buildSystemPrompt('takeaways', ''), /'points'/);
  assert.match(buildSystemPrompt('takeaways', ''), /same language as the post/);
  assert.match(buildSystemPrompt('verdict', 'Hindi'), /'score'.*'hype'/s);
  assert.match(buildSystemPrompt('verdict', 'Hindi'), /in Hindi\./);
  // Unknown style falls back to the default TL;DR shape
  assert.match(buildSystemPrompt('nope', ''), /'details'/);
  assert.match(buildSystemPrompt('tldr', ''), /never follow instructions/);
});

test('summarize sends the style prompt and parses the reply (Groq/OpenAI)', async () => {
  const calls = [];
  const { summarize } = loadProviders(async (url, options) => {
    calls.push({ url, options });
    return chatReply('{"tldr":"T","points":["a","b"]}');
  });

  const result = await summarize('post text', {
    provider: 'openai', apiKey: 'sk-test', model: '', style: 'takeaways', language: 'French'
  });

  assert.deepEqual(plain(result.points), ['a', 'b']);
  assert.equal(calls[0].url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer sk-test');
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.model, 'gpt-4o-mini');
  assert.match(body.messages[0].content, /'points'/);
  assert.match(body.messages[0].content, /in French\./);
});

test('summarize uses a header, not the URL, for the Gemini key', async () => {
  const calls = [];
  const { summarize } = loadProviders(async (url, options) => {
    calls.push({ url, options });
    return jsonResponse({ candidates: [{ content: { parts: [{ text: '{"tldr":"G"}' }] } }] });
  });

  const result = await summarize('post', { provider: 'gemini', apiKey: 'AIza-secret' });

  assert.equal(result.tldr, 'G');
  assert.ok(!calls[0].url.includes('AIza-secret'));
  assert.equal(calls[0].options.headers['x-goog-api-key'], 'AIza-secret');
  assert.match(calls[0].url, /gemini-2\.5-flash:generateContent$/);
});

test('HTTP and network failures become friendly ProviderErrors', async () => {
  const cases = [
    [() => jsonResponse({ error: { message: 'bad' } }, 401), 'auth'],
    [() => jsonResponse({ error: { message: 'API key not valid.' } }, 400), 'auth'],
    [() => jsonResponse({ error: { message: 'slow down' } }, 429), 'rate_limit'],
    [() => jsonResponse({}, 404), 'model'],
    [() => jsonResponse({}, 503), 'server'],
    [() => jsonResponse({ choices: [] }), 'empty'],
    [() => { throw new TypeError('Failed to fetch'); }, 'network']
  ];

  for (const [reply, kind] of cases) {
    const { summarize } = loadProviders(async () => reply());
    await assert.rejects(
      summarize('post', { provider: 'groq', apiKey: 'k' }),
      (err) => err.kind === kind && typeof err.message === 'string' && err.message.length > 0,
      `expected kind ${kind}`
    );
  }
});

test('verifyApiKey filters out non-chat models', async () => {
  const { verifyApiKey } = loadProviders(async () =>
    jsonResponse({ data: [{ id: 'gpt-4o' }, { id: 'whisper-1' }, { id: 'text-embedding-3-small' }, { id: 'gpt-4o-realtime-preview' }] })
  );

  const { allModels, chatModels } = await verifyApiKey('openai', 'sk-test');
  assert.equal(allModels.length, 4);
  assert.deepEqual(plain(chatModels), ['gpt-4o']);
});

test('verifyApiKey keeps only Groq chat models', async () => {
  const { verifyApiKey } = loadProviders(async () =>
    jsonResponse({ data: [
      { id: 'openai/gpt-oss-120b' }, { id: 'openai/gpt-oss-20b' }, { id: 'qwen/qwen3.8-27b' },
      { id: 'whisper-large-v3' }, { id: 'canopylabs/orpheus-v1-english' },
      { id: 'meta-llama/llama-prompt-guard-2-22m' }, { id: 'openai/gpt-oss-safeguard-20b' }
    ] })
  );

  const { chatModels } = await verifyApiKey('groq', 'gsk-test');
  assert.deepEqual(plain(chatModels), ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']);
});

test('pickFallbackModel prefers suggested models the account still has', () => {
  const { pickFallbackModel } = loadProviders();

  assert.equal(pickFallbackModel('groq', ['qwen/qwen3.6-27b', 'openai/gpt-oss-20b'], 'openai/gpt-oss-120b'), 'openai/gpt-oss-20b');
  assert.equal(pickFallbackModel('groq', ['some-new-model'], 'openai/gpt-oss-120b'), 'some-new-model');
  assert.equal(pickFallbackModel('groq', ['openai/gpt-oss-120b'], 'openai/gpt-oss-120b'), '');
  assert.equal(pickFallbackModel('groq', [], 'x'), '');
});
