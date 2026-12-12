// Shared AI provider config and API calls, used by both the content script
// and the popup. Loaded before content.js / popup.js; exposes
// globalThis.FeedbiteProviders.

(function () {
  const PROVIDERS = {
    groq: {
      name: 'Groq',
      chatUrl: 'https://api.groq.com/openai/v1/chat/completions',
      modelsUrl: 'https://api.groq.com/openai/v1/models',
      defaultModel: 'llama-3.3-70b-versatile',
      suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
      keyPlaceholder: 'gsk_...',
      keyHelpUrl: 'https://console.groq.com/keys',
      keyHelpText: 'console.groq.com'
    },
    openai: {
      name: 'OpenAI',
      chatUrl: 'https://api.openai.com/v1/chat/completions',
      modelsUrl: 'https://api.openai.com/v1/models',
      defaultModel: 'gpt-4o-mini',
      suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1-nano', 'gpt-4o'],
      keyPlaceholder: 'sk-...',
      keyHelpUrl: 'https://platform.openai.com/api-keys',
      keyHelpText: 'platform.openai.com'
    },
    gemini: {
      name: 'Gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
      defaultModel: 'gemini-2.5-flash',
      suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro'],
      keyPlaceholder: 'AIza...',
      keyHelpUrl: 'https://aistudio.google.com/app/apikey',
      keyHelpText: 'aistudio.google.com'
    }
  };

  const SYSTEM_PROMPT =
    "You are a helpful assistant that summarizes LinkedIn posts. You MUST output valid JSON. " +
    "The JSON object must have exactly two keys: 'tldr' (a string with a one-sentence summary) " +
    "and 'details' (a string with a concise paragraph of key points).";

  // Very long posts are cut to keep requests fast and within model limits.
  const MAX_POST_CHARS = 12000;
  const REQUEST_TIMEOUT_MS = 30000;

  class ProviderError extends Error {
    constructor(message, kind) {
      super(message);
      this.name = 'ProviderError';
      // 'auth' | 'rate_limit' | 'model' | 'server' | 'http' | 'network' | 'timeout' | 'blocked' | 'empty'
      this.kind = kind;
    }
  }

  function authHeaders(provider, apiKey) {
    return provider === 'gemini'
      ? { 'x-goog-api-key': apiKey }
      : { Authorization: `Bearer ${apiKey}` };
  }

  function describeHttpError(status, providerName, detail) {
    const suffix = detail ? ` (${detail})` : '';
    const looksLikeKeyError = /api[ _-]?key/i.test(detail || '');

    if (status === 401 || status === 403 || (status === 400 && looksLikeKeyError)) {
      return new ProviderError(
        `Your ${providerName} API key was rejected. Check it in the Feedbite settings.`,
        'auth'
      );
    }
    if (status === 429) {
      return new ProviderError(
        `${providerName} rate limit or quota reached. Wait a moment and try again${suffix}.`,
        'rate_limit'
      );
    }
    if (status === 404) {
      return new ProviderError(
        `Model not found on ${providerName}. Pick another model in the Feedbite settings${suffix}.`,
        'model'
      );
    }
    if (status >= 500) {
      return new ProviderError(
        `${providerName} is having problems right now (error ${status}). Try again shortly.`,
        'server'
      );
    }
    return new ProviderError(detail || `${providerName} request failed (error ${status}).`, 'http');
  }

  // fetch with a timeout and friendly errors. Resolves to the parsed JSON body.
  async function requestJson(url, options, providerName) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;

    try {
      response = await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new ProviderError(`${providerName} took too long to respond. Try again.`, 'timeout');
      }
      throw new ProviderError(`Couldn't reach ${providerName}. Check your internet connection.`, 'network');
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const detail = body && body.error && typeof body.error.message === 'string' ? body.error.message : '';
      throw describeHttpError(response.status, providerName, detail);
    }

    try {
      return await response.json();
    } catch (err) {
      throw new ProviderError(`${providerName} returned a response Feedbite couldn't read.`, 'empty');
    }
  }

  // Turn raw model text into { tldr, details }. Tolerates markdown code
  // fences and non-JSON answers.
  function parseSummary(content) {
    const cleaned = String(content)
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');

    try {
      const parsed = JSON.parse(cleaned);
      if (parsed && typeof parsed === 'object') {
        return {
          tldr: parsed.tldr == null ? '' : parsed.tldr,
          details: parsed.details == null ? '' : parsed.details
        };
      }
    } catch (err) {
      // Fall through: show the raw answer.
    }
    return { tldr: '', details: cleaned };
  }

  async function summarizeWithChatApi(provider, text, apiKey, model) {
    const config = PROVIDERS[provider];
    const data = await requestJson(
      config.chatUrl,
      {
        method: 'POST',
        headers: { ...authHeaders(provider, apiKey), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: `Summarize this LinkedIn post:\n\n${text}` }
          ],
          response_format: { type: 'json_object' }
        })
      },
      config.name
    );

    const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
    const content = choice && choice.message ? choice.message.content : null;

    if (!content) {
      if (choice && choice.finish_reason === 'content_filter') {
        throw new ProviderError(`${config.name} declined to summarize this post.`, 'blocked');
      }
      throw new ProviderError(`${config.name} returned an empty response. Try again.`, 'empty');
    }
    return parseSummary(content);
  }

  async function summarizeWithGemini(text, apiKey, model) {
    const config = PROVIDERS.gemini;
    const url = `${config.baseUrl}/${encodeURIComponent(model)}:generateContent`;
    const data = await requestJson(
      url,
      {
        method: 'POST',
        headers: { ...authHeaders('gemini', apiKey), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: `Summarize this LinkedIn post:\n\n${text}` }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      },
      config.name
    );

    const blockReason = data && data.promptFeedback && data.promptFeedback.blockReason;
    if (blockReason) {
      throw new ProviderError(`Gemini blocked this post (${blockReason}).`, 'blocked');
    }

    const candidate = data && Array.isArray(data.candidates) ? data.candidates[0] : null;
    const parts = candidate && candidate.content && Array.isArray(candidate.content.parts) ? candidate.content.parts : [];
    const content = parts.map((part) => (typeof part.text === 'string' ? part.text : '')).join('');

    if (!content) {
      if (candidate && (candidate.finishReason === 'SAFETY' || candidate.finishReason === 'PROHIBITED_CONTENT')) {
        throw new ProviderError('Gemini declined to summarize this post.', 'blocked');
      }
      throw new ProviderError('Gemini returned an empty response. Try again.', 'empty');
    }
    return parseSummary(content);
  }

  // Summarize a post. Resolves to { tldr, details }; rejects with ProviderError.
  async function summarize(text, { provider, apiKey, model }) {
    const config = PROVIDERS[provider] || PROVIDERS.groq;
    const providerId = PROVIDERS[provider] ? provider : 'groq';
    const finalModel = model || config.defaultModel;
    const input = text.length > MAX_POST_CHARS ? `${text.slice(0, MAX_POST_CHARS)}…` : text;

    if (providerId === 'gemini') {
      return summarizeWithGemini(input, apiKey, finalModel);
    }
    return summarizeWithChatApi(providerId, input, apiKey, finalModel);
  }

  // Check a key by listing the provider's models (free, no tokens used).
  // Resolves to { allModels, chatModels }; rejects with ProviderError.
  async function verifyApiKey(provider, apiKey) {
    const config = PROVIDERS[provider];
    const url = provider === 'gemini' ? `${config.baseUrl}?pageSize=1000` : config.modelsUrl;
    const data = await requestJson(url, { headers: authHeaders(provider, apiKey) }, config.name);

    if (provider === 'gemini') {
      const models = Array.isArray(data && data.models) ? data.models : [];
      const allModels = models.map((m) => String(m.name || '').replace(/^models\//, '')).filter(Boolean);
      const chatModels = models
        .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => String(m.name || '').replace(/^models\//, ''))
        .filter((id) => id.startsWith('gemini') && !/embedding|image|tts|audio|live/i.test(id));
      return { allModels, chatModels };
    }

    const allModels = (Array.isArray(data && data.data) ? data.data : []).map((m) => m.id).filter(Boolean);
    const excluded = /whisper|tts|guard|embedding|audio|realtime|transcribe|image|dall-e|moderation|search|codex|computer-use/i;
    const chatModels = allModels.filter((id) =>
      provider === 'openai'
        ? /^(gpt-|o\d|chatgpt)/.test(id) && !excluded.test(id)
        : !excluded.test(id)
    );
    return { allModels, chatModels };
  }

  globalThis.FeedbiteProviders = { PROVIDERS, ProviderError, summarize, verifyApiKey, parseSummary };
})();
