document.addEventListener('DOMContentLoaded', async () => {
  const { PROVIDERS, SUMMARY_STYLES, SUMMARY_LANGUAGES, DEFAULT_STYLE, verifyApiKey } = globalThis.FeedbiteProviders;

  const providerSelect = document.getElementById('provider');
  const apiKeyLabel = document.getElementById('apiKeyLabel');
  const apiKeyInput = document.getElementById('apiKey');
  const removeKeyBtn = document.getElementById('removeKeyBtn');
  const keyHelpLink = document.getElementById('keyHelpLink');
  const modelInput = document.getElementById('model');
  const modelOptions = document.getElementById('modelOptions');
  const saveBtn = document.getElementById('saveBtn');
  const status = document.getElementById('status');
  const versionEl = document.getElementById('version');
  const styleSelect = document.getElementById('summaryStyle');
  const languageSelect = document.getElementById('summaryLanguage');

  let statusTimer = null;

  versionEl.textContent = `v${chrome.runtime.getManifest().version}`;

  const stored = await chrome.storage.local.get(null);
  const initialProvider = PROVIDERS[stored.provider] ? stored.provider : 'groq';

  // Before 1.2 one "customModel" was shared by all providers, so switching
  // provider kept a model name the new provider doesn't have. Move it to the
  // provider it was saved for.
  if (stored.customModel !== undefined) {
    if (stored.customModel && !stored[`${initialProvider}Model`]) {
      stored[`${initialProvider}Model`] = stored.customModel;
      await chrome.storage.local.set({ [`${initialProvider}Model`]: stored.customModel });
    }
    delete stored.customModel;
    await chrome.storage.local.remove('customModel');
  }

  showProvider(initialProvider);
  setupSummaryOptions();

  providerSelect.addEventListener('change', () => {
    showProvider(providerSelect.value);
    clearStatus();
  });

  apiKeyInput.addEventListener('input', () => {
    removeKeyBtn.hidden = !apiKeyInput.value;
  });

  removeKeyBtn.addEventListener('click', async () => {
    const provider = providerSelect.value;
    apiKeyInput.value = '';
    removeKeyBtn.hidden = true;
    delete stored[`${provider}ApiKey`];
    await chrome.storage.local.remove(`${provider}ApiKey`);
    showStatus('API key removed', 'success');
  });

  saveBtn.addEventListener('click', async () => {
    const provider = providerSelect.value;
    const config = PROVIDERS[provider];
    const apiKey = apiKeyInput.value.trim();
    const model = modelInput.value.trim();

    if (!apiKey) {
      showStatus('Please enter an API key', 'error');
      return;
    }

    setBusy(true);
    showStatus(`Checking your ${config.name} key…`, 'pending', { persist: true });

    let warning = '';
    try {
      const { allModels, chatModels } = await verifyApiKey(provider, apiKey);
      fillModelOptions(provider, chatModels);
      if (model && allModels.length && !allModels.includes(model)) {
        warning = `Saved, but "${model}" isn't one of your ${config.name} models. Summaries may fail.`;
      }
    } catch (err) {
      if (err && err.kind === 'auth') {
        setBusy(false);
        showStatus(err.message, 'error', { persist: true });
        return;
      }
      // Network or provider trouble: the key may still be fine, so save it.
      warning = `Saved, but couldn't verify the key: ${err && err.message ? err.message : 'unknown error'}`;
    }

    const update = { provider, [`${provider}ApiKey`]: apiKey };
    if (model) update[`${provider}Model`] = model;
    await chrome.storage.local.set(update);
    if (!model) {
      await chrome.storage.local.remove(`${provider}Model`);
      delete stored[`${provider}Model`];
    }
    Object.assign(stored, update);

    setBusy(false);
    if (warning) {
      showStatus(warning, 'warning', { persist: true });
    } else {
      showStatus('Key verified and saved!', 'success');
    }
  });

  // Style and language don't need a key check, so they save on change.
  function setupSummaryOptions() {
    styleSelect.replaceChildren(
      ...Object.entries(SUMMARY_STYLES).map(([id, style]) => new Option(style.label, id))
    );
    languageSelect.replaceChildren(
      ...SUMMARY_LANGUAGES.map((language) => new Option(language || 'Same as post', language))
    );

    styleSelect.value = SUMMARY_STYLES[stored.summaryStyle] ? stored.summaryStyle : DEFAULT_STYLE;
    languageSelect.value = SUMMARY_LANGUAGES.includes(stored.summaryLanguage) ? stored.summaryLanguage : '';

    styleSelect.addEventListener('change', () => saveSummaryOption('summaryStyle', styleSelect.value));
    languageSelect.addEventListener('change', () => saveSummaryOption('summaryLanguage', languageSelect.value));
  }

  async function saveSummaryOption(key, value) {
    stored[key] = value;
    await chrome.storage.local.set({ [key]: value });
    showStatus('Saved. New summaries will use this.', 'success');
  }

  function showProvider(provider) {
    const config = PROVIDERS[provider];
    providerSelect.value = provider;

    apiKeyLabel.textContent = `${config.name} API Key`;
    apiKeyInput.placeholder = config.keyPlaceholder;
    apiKeyInput.value = stored[`${provider}ApiKey`] || '';
    removeKeyBtn.hidden = !apiKeyInput.value;

    keyHelpLink.href = config.keyHelpUrl;
    keyHelpLink.textContent = config.keyHelpText;

    modelInput.value = stored[`${provider}Model`] || '';
    modelInput.placeholder = `Default: ${config.defaultModel}`;
    fillModelOptions(provider, []);
  }

  function fillModelOptions(provider, fetchedModels) {
    const config = PROVIDERS[provider];
    const ids = [...new Set([...config.suggestedModels, ...fetchedModels.slice().sort()])].slice(0, 40);
    modelOptions.replaceChildren(
      ...ids.map((id) => {
        const option = document.createElement('option');
        option.value = id;
        return option;
      })
    );
  }

  function setBusy(busy) {
    saveBtn.disabled = busy;
    saveBtn.querySelector('span').textContent = busy ? 'Verifying…' : 'Verify & Save';
  }

  function clearStatus() {
    clearTimeout(statusTimer);
    status.textContent = '';
    status.className = '';
  }

  function showStatus(message, type, { persist = false } = {}) {
    clearTimeout(statusTimer);
    status.textContent = message;
    status.className = type;
    if (!persist) {
      statusTimer = setTimeout(clearStatus, 3000);
    }
  }
});
