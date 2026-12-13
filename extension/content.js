// Feedbite content script: adds a "Summarize" button to LinkedIn posts.
// Provider config and API calls live in providers.js, which loads first.

const { PROVIDERS, SUMMARY_STYLES, DEFAULT_STYLE, summarize, verifyApiKey, pickFallbackModel } = globalThis.FeedbiteProviders;

// Feed post containers. LinkedIn obfuscates class names but keeps these
// data attributes stable. The 2026 feed (/feed/foryou/) marks each post with
// componentkey="expanded<opaque id>"; the older layouts used data-urn.
const POST_SELECTOR = 'div[data-urn], div[componentkey^="expanded"], div[componentkey^="urn:li:activity"]';

const POST_TEXT_SELECTORS = [
  '[data-testid="expandable-text-box"]',
  '.feed-shared-update-v2__description',
  '[data-view-name="feed-commentary"]',
  '.update-components-text'
];

// The post's "..." menu button, which the Summarize button sits next to.
// Class and icon selectors come first because aria-label text is translated
// into the user's LinkedIn language; the English labels are a last resort.
const OPTIONS_BUTTON_SELECTORS = [
  'button:has(svg[id^="ellipses-horizontal"])',
  '.feed-shared-control-menu__trigger',
  'button:has(svg[data-test-icon^="overflow"])',
  'button:has(use[href*="overflow"])',
  'button[aria-label="View more options"]',
  'button[aria-label^="Open control menu"]'
];

// Where to put the button when the "..." menu button can't be found.
const ACTOR_FALLBACK_SELECTORS = [
  '.feed-shared-actor__meta',
  '.update-components-actor__meta'
];

// The collapsed "…more" toggle on long posts.
const SEE_MORE_SELECTORS = [
  '.feed-shared-inline-show-more-text__see-more-less-toggle[aria-expanded="false"]',
  'button.see-more[aria-expanded="false"]'
];

const MIN_POST_CHARS = 50;
const MAX_CACHE_ENTRIES = 100;
const PANEL_GAP = 8;
const PANEL_MARGIN = 16;

let activePanel = null;
let isInitialized = false;
let processScheduled = false;

// Summaries for this page session, keyed by provider, model and post text.
// Holds promises so a second click while a request is in flight reuses it.
const summaryCache = new Map();

// Content scripts run at document_idle, which can be after the load event has
// already fired, so initialize immediately in that case.
if (document.readyState === 'complete') {
  initSummarizer();
} else {
  window.addEventListener('load', initSummarizer, { once: true });
}

// Initialize exactly once. LinkedIn is a SPA, but a single body-wide observer
// already sees the posts rendered after each navigation.
function initSummarizer() {
  if (isInitialized) return;
  isInitialized = true;

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.addedNodes.length) {
        scheduleProcessPosts();
        return;
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  processPosts();

  // Periodic check in case the observer misses something
  setInterval(processPosts, 3000);

  // Close the panel with Escape, or by clicking anywhere outside it.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activePanel) {
      const button = activePanel._button;
      closePanel();
      if (button && button.isConnected) button.focus();
    }
  });

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!activePanel) return;
      if (activePanel.contains(e.target)) return;
      // The Summarize button toggles the panel itself in its click handler.
      if (activePanel._button && activePanel._button.contains(e.target)) return;
      closePanel();
    },
    true
  );
}

// Batch post processing into at most one run per animation frame, so bursts
// of DOM mutations don't trigger hundreds of full-document scans.
function scheduleProcessPosts() {
  if (processScheduled) return;
  processScheduled = true;
  requestAnimationFrame(() => {
    processScheduled = false;
    processPosts();
  });
}

// querySelector over a list of selectors, in order. Unsupported selectors
// (e.g. :has in an old browser) are skipped instead of throwing.
function queryFirst(root, selectors) {
  for (const selector of selectors) {
    try {
      const el = root.querySelector(selector);
      if (el) return el;
    } catch (err) {
      // Invalid selector in this browser; try the next one.
    }
  }
  return null;
}

function findPostTextElement(post) {
  return queryFirst(post, POST_TEXT_SELECTORS);
}

// Post text without button labels ("…more") and screen-reader-only
// prefixes (e.g. the "hashtag" before #tags).
function readPostText(textEl) {
  const clone = textEl.cloneNode(true);
  clone.querySelectorAll('button, .visually-hidden').forEach((el) => el.remove());
  return clone.textContent
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();
}

function findButtonPlacement(post) {
  const optionsBtn = queryFirst(post, OPTIONS_BUTTON_SELECTORS);
  if (optionsBtn && optionsBtn.parentElement) {
    optionsBtn.parentElement.classList.add('feedbite-actions-container');
    return { container: optionsBtn.parentElement, referenceNode: optionsBtn };
  }

  const actorImage =
    post.querySelector('[data-view-name="feed-header-actor-image"]') ||
    post.querySelector('[data-view-name="feed-actor-image"]');
  const container =
    queryFirst(post, ACTOR_FALLBACK_SELECTORS) ||
    (actorImage && actorImage.parentElement && actorImage.parentElement.parentElement);

  return container ? { container, referenceNode: null } : null;
}

function processPosts() {
  document.querySelectorAll(POST_SELECTOR).forEach((post) => {
    if (post.dataset.feedbite) return;

    // Post text or header may not have rendered yet: leave the post
    // unmarked so a later scan retries it.
    const textEl = findPostTextElement(post);
    if (!textEl) return;

    if (readPostText(textEl).length <= MIN_POST_CHARS) {
      post.dataset.feedbite = 'skipped';
      return;
    }

    const placement = findButtonPlacement(post);
    if (!placement) return;
    if (placement.container.querySelector('.summarize-btn')) {
      post.dataset.feedbite = 'ready';
      return;
    }

    addSummarizeButton(post, placement);
    post.dataset.feedbite = 'ready';
  });
}

function addSummarizeButton(post, { container, referenceNode }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'summarize-btn';
  button.title = 'Summarize this post with Feedbite';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = `
    <svg class="summarize-btn-icon" aria-hidden="true" viewBox="0 0 16 16" fill="none">
      <rect class="summarize-btn-rule" x="2" y="2.5" width="1.75" height="11" rx="0.875"></rect>
      <path d="M6.5 4.5h7.5M6.5 8h7.5M6.5 11.5h4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path>
    </svg>
    <span>Summarize</span>
  `;

  if (referenceNode) {
    container.insertBefore(button, referenceNode);

    // Runtime alignment correction: once rendered, measure the vertical
    // center difference against the "..." button and nudge ours to match.
    // This handles all layout types (flex, block, grid).
    requestAnimationFrame(() => {
      const btnRect = button.getBoundingClientRect();
      const refRect = referenceNode.getBoundingClientRect();

      if (btnRect.height && refRect.height) {
        const diff = (refRect.top + refRect.height / 2) - (btnRect.top + btnRect.height / 2);
        if (Math.abs(diff) > 1) {
          button.style.transform = `translateY(${diff}px)`;
        }
      }
    });
  } else {
    container.appendChild(button);
  }

  // Match LinkedIn's light or dark mode (it can differ from the OS setting).
  button.dataset.theme = detectTheme(button);

  button.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();

    button.dataset.theme = detectTheme(button);
    const wasOpenHere = activePanel && activePanel._button === button;
    closePanel();
    if (!wasOpenHere) {
      openPanel(post, button);
    }
  });
}

function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(null, (result) => resolve(result || {}));
  });
}

// Expand a collapsed long post, then read its full text.
async function getFullPostText(post) {
  let textEl = findPostTextElement(post);
  if (!textEl) return '';

  const seeMore = queryFirst(post, SEE_MORE_SELECTORS) || textEl.querySelector('button[aria-expanded="false"]');
  if (seeMore) {
    seeMore.click();
    await new Promise((resolve) => setTimeout(resolve, 250));
    textEl = findPostTextElement(post) || textEl;
    return readPostText(textEl);
  }

  // The 2026 feed's "…more" toggle has no expanded/collapsed attribute, so
  // click it, keep whichever reading is longer, and undo the click if it
  // collapsed a post the user had already expanded.
  const toggle = post.querySelector('button[data-testid="expandable-text-button"]');
  const before = readPostText(textEl);
  if (!toggle) return before;

  toggle.click();
  await new Promise((resolve) => setTimeout(resolve, 250));
  const after = readPostText(findPostTextElement(post) || textEl);

  if (after.length < before.length) {
    const undo = post.querySelector('button[data-testid="expandable-text-button"]');
    if (undo) undo.click();
    return before;
  }
  return after;
}

function hashText(text) {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(36);
}

function getCachedSummary(key, produce) {
  if (summaryCache.has(key)) return summaryCache.get(key);

  const promise = produce().catch((err) => {
    // Never cache failures: the next click should retry.
    summaryCache.delete(key);
    throw err;
  });

  summaryCache.set(key, promise);
  if (summaryCache.size > MAX_CACHE_ENTRIES) {
    summaryCache.delete(summaryCache.keys().next().value);
  }
  return promise;
}

async function openPanel(post, button) {
  const panel = createSummaryPanel(button);
  activePanel = panel;
  showLoadingState(panel);

  try {
    const settings = await getSettings();
    const provider = PROVIDERS[settings.provider] ? settings.provider : 'groq';
    const config = PROVIDERS[provider];
    const apiKey = settings[`${provider}ApiKey`];

    if (!apiKey) {
      showError(
        panel,
        `Add your ${config.name} API key first: click the Feedbite icon in the Chrome toolbar (under the puzzle-piece menu if it isn't pinned).`
      );
      return;
    }

    // customModel is the pre-1.2 single-model setting, kept as a fallback
    // until the popup migrates it to a per-provider key.
    // A model the user picked is never swapped silently. Without one we use
    // the built-in default, or the replacement found when it was retired.
    const chosenModel = settings[`${provider}Model`] || settings.customModel || '';
    const model = chosenModel || settings[`${provider}AutoModel`] || config.defaultModel;

    const text = await getFullPostText(post);
    if (!text) {
      throw new Error("Couldn't find this post's text. Scroll a little and try again.");
    }

    const style = SUMMARY_STYLES[settings.summaryStyle] ? settings.summaryStyle : DEFAULT_STYLE;
    const language = typeof settings.summaryLanguage === 'string' ? settings.summaryLanguage : '';

    const run = (modelId) =>
      getCachedSummary([provider, modelId, style, language, hashText(text)].join('|'), () =>
        summarize(text, { provider, apiKey, model: modelId, style, language })
      );

    let summary;
    try {
      summary = await run(model);
    } catch (error) {
      if (!error || error.kind !== 'model' || chosenModel) throw error;
      const fallback = await findReplacementModel(provider, apiKey, model);
      if (!fallback) throw error;
      summary = await run(fallback);
    }

    if (panel.isConnected && activePanel === panel) {
      showSummary(panel, summary, text);
    }
  } catch (error) {
    console.error('Feedbite: error summarizing post:', error);
    if (panel.isConnected && activePanel === panel) {
      // A rejected key needs a settings change, so retrying can't help.
      const retry = error && error.kind === 'auth'
        ? null
        : () => {
          closePanel(panel);
          openPanel(post, button);
        };
      showError(panel, (error && error.message) || 'Failed to summarize post.', retry);
    }
  }
}

// The default model was retired: pick one the account still has and
// remember it, so later summaries don't hit the dead model first.
async function findReplacementModel(provider, apiKey, failedModel) {
  try {
    const { chatModels } = await verifyApiKey(provider, apiKey);
    const fallback = pickFallbackModel(provider, chatModels, failedModel);
    if (fallback) {
      chrome.storage.local.set({ [`${provider}AutoModel`]: fallback });
    }
    return fallback;
  } catch (err) {
    return '';
  }
}

function createSummaryPanel(button) {
  const panel = document.createElement('div');
  panel.className = 'summary-panel';
  panel.dataset.theme = detectTheme(button);
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Feedbite post summary');
  panel._button = button;
  button.setAttribute('aria-expanded', 'true');

  document.body.appendChild(panel);

  // Track the button with fixed positioning on every frame. This handles
  // window scroll, inner-container scroll, resizing and layout shifts.
  const updatePosition = () => {
    if (!panel.isConnected) return;

    // The post was removed (e.g. LinkedIn re-rendered the feed)
    if (!button.isConnected) {
      closePanel(panel);
      return;
    }

    const btnRect = button.getBoundingClientRect();
    const width = Math.min(360, window.innerWidth - PANEL_MARGIN * 2);
    const top = btnRect.bottom + PANEL_GAP;
    const left = Math.max(PANEL_MARGIN, btnRect.right - width);

    panel.style.position = 'fixed';
    panel.style.zIndex = '10000';
    panel.style.top = `${top}px`;
    panel.style.left = `${left}px`;
    panel.style.width = `${width}px`;
    panel.style.maxHeight = `${Math.max(160, window.innerHeight - top - PANEL_MARGIN)}px`;

    // Hide while the button is scrolled out of view, so the panel doesn't
    // float detached from its post; it reappears when scrolled back.
    const offScreen = btnRect.bottom < 0 || btnRect.top > window.innerHeight;
    if (offScreen) {
      panel.style.opacity = '0';
      panel.style.pointerEvents = 'none';
    } else if (panel.classList.contains('show')) {
      panel.style.opacity = '';
      panel.style.pointerEvents = '';
    }

    panel._frame = requestAnimationFrame(updatePosition);
  };

  updatePosition();
  requestAnimationFrame(() => panel.classList.add('show'));

  return panel;
}

// LinkedIn can be in dark mode independently of the OS setting, so look at
// the background the button actually sits on.
function detectTheme(node) {
  for (let n = node.parentElement; n && n.nodeType === 1; n = n.parentElement) {
    const match = getComputedStyle(n).backgroundColor.match(/[\d.]+/g);
    if (!match) continue;
    const [r, g, b, a = 1] = match.map(Number);
    if (a < 0.5) continue;
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return luminance < 0.5 ? 'dark' : 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function closePanel(panel = activePanel) {
  if (!panel) return;
  if (activePanel === panel) activePanel = null;

  if (panel._frame) cancelAnimationFrame(panel._frame);
  if (panel._button) panel._button.setAttribute('aria-expanded', 'false');

  panel.classList.remove('show');
  panel.classList.add('hide');
  setTimeout(() => panel.remove(), 300);
}

function renderPanel(panel, { titleHtml, titleClass = '', bodyHtml }) {
  panel.innerHTML = `
    <div class="summary-header">
      <div class="summary-title ${titleClass}">${titleHtml}</div>
      <button type="button" class="close-btn" title="Close (Esc)" aria-label="Close summary">
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <path d="M4 4l8 8M12 4l-8 8"></path>
        </svg>
      </button>
    </div>
    <div class="summary-content" aria-live="polite">${bodyHtml}</div>
  `;

  panel.querySelector('.close-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    closePanel(panel);
  });
}

function showLoadingState(panel) {
  renderPanel(panel, {
    titleHtml: '<span class="spinner" aria-hidden="true"></span>Summarizing',
    bodyHtml: `
      <div class="feedbite-rule feedbite-placeholder" aria-label="Reading the post">
        <span></span><span></span><span></span>
      </div>`
  });
}

// All dynamic text below is inserted with textContent, never as HTML: model
// output is derived from untrusted post text.
function showSummary(panel, summary, sourceText = '') {
  renderPanel(panel, {
    titleHtml: 'Summary<span class="feedbite-meta"></span>',
    bodyHtml: '<div class="feedbite-rule"></div>'
  });

  const content = panel.querySelector('.feedbite-rule');
  const s = summary || {};
  const blocks = [];

  if (s.tldr) {
    blocks.push(el('p', 'summary-text feedbite-tldr', s.tldr));
  }

  // "Worth reading?" style
  if (s.score) {
    const verdict = el('div', 'feedbite-verdict');
    const score = el('div', 'feedbite-score');
    score.setAttribute('aria-label', `Worth reading: ${s.score} out of 5`);
    const pips = el('span', 'feedbite-pips');
    pips.setAttribute('aria-hidden', 'true');
    for (let i = 1; i <= 5; i++) {
      pips.append(el('span', i <= s.score ? 'feedbite-pip feedbite-pip-on' : 'feedbite-pip'));
    }
    score.append(
      el('span', 'feedbite-score-label', 'Worth reading'),
      pips,
      el('span', 'feedbite-score-value', `${s.score}/5`)
    );
    verdict.append(score);
    if (s.hype) {
      verdict.append(el('span', `feedbite-hype feedbite-hype-${s.hype}`, `Hype: ${s.hype}`));
    }
    blocks.push(verdict);
    if (s.reason) blocks.push(el('p', 'summary-text feedbite-details', s.reason));
  }

  // "Key takeaways" style
  if (s.points && s.points.length) {
    const list = el('ul', 'feedbite-points');
    s.points.forEach((point) => list.append(el('li', 'summary-text', point)));
    blocks.push(list);
  }

  // "TL;DR + summary" style, and the fallback for non-JSON answers
  if (s.details) {
    blocks.push(el('p', 'summary-text feedbite-details', s.details));
  }

  if (!blocks.length) {
    blocks.push(el('p', 'summary-text', 'The AI returned an empty summary. Try again.'));
  }

  // The verdict reads first, above the one-line summary
  if (s.score && s.tldr) {
    const verdictIndex = blocks.findIndex((b) => b.classList.contains('feedbite-verdict'));
    blocks.unshift(...blocks.splice(verdictIndex, 1));
  }

  content.append(...blocks);

  const before = countWords(sourceText);
  const after = countWords(blocks.map((b) => b.textContent).join(' '));
  if (before && after) {
    panel.querySelector('.feedbite-meta').textContent = `${before} → ${after} words`;
  }
}

function countWords(text) {
  return (String(text || '').trim().match(/\S+/g) || []).length;
}

// Create an element with plain-text content (never parsed as HTML).
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = toDisplayText(text);
  return node;
}

function showError(panel, message, onRetry) {
  renderPanel(panel, {
    titleHtml: "Couldn't summarize",
    titleClass: 'feedbite-error-title',
    bodyHtml: '<div class="feedbite-rule feedbite-rule-error"><p class="summary-text feedbite-error"></p></div>'
  });

  panel.querySelector('.feedbite-error').textContent = toDisplayText(message);

  if (onRetry) {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'feedbite-retry-btn';
    retry.textContent = 'Try again';
    retry.addEventListener('click', (e) => {
      e.stopPropagation();
      onRetry();
    });
    panel.querySelector('.feedbite-rule').appendChild(retry);
  }
}

// Coerce model/API output into a plain string for display.
function toDisplayText(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(toDisplayText).join('\n');
  try {
    return JSON.stringify(value);
  } catch (e) {
    return String(value);
  }
}
