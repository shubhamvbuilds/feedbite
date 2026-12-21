# Feedbite

AI summaries for LinkedIn posts. Feedbite is a Chrome extension that adds a **Summarize** button to every post in your LinkedIn feed, plus the landing site that promotes it.

- **Chrome Web Store:** https://chromewebstore.google.com/detail/mnbbbmdiphmdplpgoligldmnifckogfc
- **Feedback and bugs:** https://github.com/shubhamvbuilds/feedbite/issues

![Feedbite landing page: a LinkedIn post with its one-click summary](docs/screenshots/landing.png)

## Features

- One-click summaries next to each post's menu, in any LinkedIn language
- Three summary styles: **TL;DR + summary**, **Key takeaways**, and **Worth reading?** (a 1–5 score with a hype check)
- Summaries in the post's language or translated into one of 12 languages
- Bring your own key for **Groq**, **OpenAI** or **Google Gemini**, verified when you save it
- No Feedbite servers: keys stay in the browser, and post text goes only to the provider you choose

## Repository layout

| Path | What it is |
| --- | --- |
| `extension/` | The Chrome extension (Manifest V3, plain JavaScript, no build step) |
| `extension/providers.js` | Provider config, prompts, API calls and response parsing, shared by the popup and content script |
| `extension/content.js` | Content script: finds posts, adds the button, renders the summary panel |
| `extension/popup.*` | Settings popup: provider, API key, model, summary style and language |
| `src/` | Landing site (Vite, React, TypeScript, Tailwind) |
| `scripts/package-extension.mjs` | Builds the Chrome Web Store zip |
| `tests/` | Tests for `providers.js` (Node's built-in test runner) |

## Development

Requires Node 18+.

```bash
npm install
npm run dev          # landing site at http://localhost:8080
npm test             # extension unit tests
npm run lint
npm run build        # landing site production build in dist/
```

### Load the extension locally

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. Click the Feedbite icon, pick a provider, paste an API key and click **Verify & Save**.
4. Open https://www.linkedin.com/feed/ and click **Summarize** on a post.

After editing extension files, click the reload icon on the Feedbite card in `chrome://extensions` and refresh LinkedIn.

## Releasing the extension

1. Bump `version` in `extension/manifest.json`.
2. Run `npm run package:extension`. This checks that every file the manifest references exists and writes `release/feedbite-extension-<version>.zip`.
3. Upload the zip in the Chrome Web Store developer dashboard.

## Deployment

The landing site deploys to Vercel. `vercel.json` rewrites all routes to `index.html` for client-side routing.
