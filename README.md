# ⚡ JimmyWeb

A full **browser-in-a-browser** where every single webpage, link, search, and form submission is generated live in ~100ms by **ChatJimmy (Taalas HC1, ~15,000 tok/s)**.

Live site: **https://yiheinchai.com/jimmyweb/**

## Features

- **Real multi-tab browser UI:** Tabs (`+` / `✕`), Back / Forward (instant 0ms cache), Reload (`↻` re-hallucinates an alternate version of the same URL), Home (`⌂`), omnibox (any URL *or* search query), bookmarks bar + `☆` bookmarking, bottom-left hover URL preview, and **`</>` View Source**.
- **Seamless link & form interception:** Every `<a href>` (relative or absolute), Ctrl/Cmd/middle-click (new tab), and `<form>` (`GET` and `POST`) inside the sandboxed `iframe` routes right back into ChatJimmy — passing the clicked link text, referrer URL, and submitted form fields for coherent rabbit holes.
- **Reality / Era Modes:** Switch between *Modern Web*, *1999 GeoCities*, *Year 2099 Sci-Fi*, *Unhinged Satire*, or *Minimal*, plus `topK` and custom system prompts in **⚙ Settings**.
- **Live Taalas HC1 telemetry:** Displays `tok/s`, hardware generation ms, and decoded tokens right in the toolbar.

## Live Deployment & CORS Relay

`https://chatjimmy.ai/api/chat` does **not** return an `Access-Control-Allow-Origin` header, so the browser client sends requests directly through the deployed Cloudflare Worker CORS relay (`worker/worker.js`):

- **Live Browser App:** https://yiheinchai.com/jimmyweb/
- **Default CORS Relay:** `https://jimmyweb-proxy.chaiyihein.workers.dev/api/chat` (streaming pass-through to `https://chatjimmy.ai/api/chat`)

### Local Dev Server
```bash
node server.mjs
# Open http://localhost:3456 (auto-uses local /api/chat proxy)
```

### Redeploying the Cloudflare Worker
```bash
cd worker && npx wrangler deploy
```
