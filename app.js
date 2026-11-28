(() => {
  const STORAGE_SETTINGS = 'jimmyweb_settings_v2';
  const STORAGE_BOOKMARKS = 'jimmyweb_bookmarks_v1';
  const DEFAULT_PROXY_ENDPOINT = 'https://jimmyweb-proxy.chaiyihein.workers.dev/api/chat';
  const STATS_RE = /<\|stats\|>([\s\S]+?)<\|\/stats\|>\s*$/;

  const IS_LOCALHOST =
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1' ||
    location.hostname === '0.0.0.0';

  const DEFAULT_BOOKMARKS = [
    { icon: '🔍', title: 'JimmySearch', url: 'https://jimmysearch.com/' },
    { icon: '🟠', title: 'Hacker News', url: 'https://news.ycombinator.com/' },
    { icon: '📖', title: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page' },
    { icon: '📦', title: 'Amazon', url: 'https://www.amazon.com/s?k=time+machine' },
    { icon: '👽', title: 'Reddit', url: 'https://www.reddit.com/r/all' },
    { icon: '🧅', title: 'The Onion', url: 'https://www.theonion.com/' },
    { icon: '🌈', title: 'GeoCities 1999', url: 'https://geocities.com/SiliconValley/9999/' },
    { icon: '🛸', title: 'Area 51', url: 'https://area51.gov/intranet/declassified' },
    { icon: '⚡', title: 'Bouncemarket', url: 'https://bouncemarket.minhanhday.com/' },
  ];

  const LUCKY_URLS = [
    'https://en.wikipedia.org/wiki/Great_Emu_Space_Program',
    'https://www.amazon.com/dp/B09QUANTUMTOASTER',
    'https://news.ycombinator.com/item?id=99999999',
    'https://mars-airbnb.com/rooms/olympus-mons-glass-dome',
    'https://1998-pizzahut.com/cyber-order',
    'https://github.com/torvalds/linux-rewritten-in-css',
    'https://www.reddit.com/r/timetravelers_advice',
    'https://cat-parliament.gov.uk/bills/mandatory-3am-zoomies',
    'https://stockmarket.moon/ticker/CHEESE',
    'https://geocities.com/Area51/Vault/4242/alien-recipes.html',
  ];

  const VIBE_INSTRUCTIONS = {
    modern:
      'Match the authentic visual design, brand colors, layout, and tone of the real domain (or invent a convincing modern web design for fictional domains).',
    geocities:
      'Render EVERY site in glorious 1999 GeoCities / Web 1.0 style: tiled/vibrant backgrounds, beveled tables, visitor counters, guestbooks, "Under Construction" badges, and retro links.',
    scifi:
      'Render EVERY site as if we are browsing the Year 2099 Galactic Hypernet: dark holographic UI, off-world colonies, quantum prices, orbital timestamps, and sci-fi links.',
    satire:
      'Render EVERY site as hilarious, sharp deadpan parody / satire (like The Onion meets the real layout of that site), packed with funny clickable headlines and fake products.',
    minimal:
      'Render EVERY site as a super crisp, fast, ultra-clean typographic page (like brutalist/minimalist web) with high-signal content and lots of links.',
  };

  function buildSystemPrompt(vibe, customPrompt) {
    if (customPrompt && customPrompt.trim()) return customPrompt.trim();
    const styleGuide = VIBE_INSTRUCTIONS[vibe] || VIBE_INSTRUCTIONS.modern;
    return [
      'You are JimmyWeb, an instant HTML5 page generator simulating the entire World Wide Web.',
      'Given a URL (plus optional clicked link text, referring URL, or submitted form data), output a COMPLETE, rich, visually styled standalone HTML5 document.',
      '',
      'STRICT RULES:',
      '1. Output ONLY raw HTML starting with <!DOCTYPE html> and ending with </html>. NO markdown code fences, NO commentary before or after </html>.',
      `2. Style: ${styleGuide}`,
      '3. Include clean inline <style> so the page looks awesome immediately with zero external CSS/JS/images.',
      '4. Never reference external images or CDNs (use crisp inline SVG logos/art, CSS badges, or emoji so nothing shows broken icons).',
      '5. Include 10-20 rich clickable <a href="https://..."> links (both internal subpages like /article/..., /user/..., /item?id=..., /search?q=... AND external sites) so the user can endlessly surf down rabbit holes.',
      '6. Include working HTML <form action="..." method="get"> search bars, comment boxes, or interactive forms where natural for that site.',
      '7. Keep total HTML around 500-1100 tokens so it renders in ~100ms while feeling genuinely dense, readable, and fun.',
    ].join('\n');
  }

  // --- Settings & Bookmarks ---
  function defaultEndpoint() {
    const qp = new URLSearchParams(location.search).get('api');
    if (qp) return qp.trim();
    return IS_LOCALHOST ? '/api/chat' : DEFAULT_PROXY_ENDPOINT;
  }

  function loadSettings() {
    const base = {
      endpoint: defaultEndpoint(),
      vibe: 'modern',
      model: 'llama3.1-8B',
      topK: 8,
      passContext: true,
      customPrompt: '',
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || '{}');
      const qp = new URLSearchParams(location.search).get('api');
      return { ...base, ...saved, ...(qp ? { endpoint: qp.trim() } : {}) };
    } catch {
      return base;
    }
  }

  function loadBookmarks() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_BOOKMARKS) || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return DEFAULT_BOOKMARKS.map((b) => ({ ...b }));
  }

  let settings = loadSettings();
  let bookmarks = loadBookmarks();

  function saveSettings() {
    try { localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings)); } catch {}
  }
  function saveBookmarks() {
    try { localStorage.setItem(STORAGE_BOOKMARKS, JSON.stringify(bookmarks)); } catch {}
  }

  // --- URL normalization ---
  function normalizeInputToUrl(raw) {
    const s = (raw || '').trim();
    if (!s || s === 'jimmy://home') return 'jimmy://home';
    if (/^https?:\/\//i.test(s)) return s;
    // Looks like a domain / hostname (no spaces and has a dot or localhost)
    if (!/\s/.test(s) && (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(s) || /^localhost(:\d+)?/i.test(s))) {
      return 'https://' + s;
    }
    return `https://jimmysearch.com/search?q=${encodeURIComponent(s)}`;
  }

  function shortHost(url) {
    if (url === 'jimmy://home') return 'New Tab';
    try {
      const u = new URL(url);
      return u.hostname.replace(/^www\./, '') + (u.pathname !== '/' ? u.pathname.slice(0, 18) : '');
    } catch {
      return url.slice(0, 24);
    }
  }

  // --- HTML Extraction & Sandbox Bridge Injection ---
  function extractHtml(rawText) {
    let text = rawText.replace(STATS_RE, '').trim();
    // Strip markdown code fences if Llama wrapped it
    const fence = text.match(/```(?:html?)?\s*([\s\S]*?)```/i);
    if (fence) text = fence[1].trim();

    const docStart = text.search(/<!doctype\s+html|<html[\s>]/i);
    if (docStart !== -1) text = text.slice(docStart);
    const htmlEnd = text.toLowerCase().lastIndexOf('</html>');
    if (htmlEnd !== -1) text = text.slice(0, htmlEnd + 7);

    // Strip meta refresh that could try escaping iframe
    text = text.replace(/<meta[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi, '');

    if (!/<html[\s>]/i.test(text)) {
      text = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;padding:0 1rem;line-height:1.6;}</style></head><body>${text}</body></html>`;
    }
    return text;
  }

  function injectBridge(html, virtualUrl, tabId) {
    const safeUrl = JSON.stringify(virtualUrl);
    const safeTab = JSON.stringify(tabId);
    const bridge = `
<script>
(() => {
  const VIRTUAL_URL = ${safeUrl};
  const TAB_ID = ${safeTab};
  const post = (payload) => { try { window.parent.postMessage({ ...payload, tabId: TAB_ID }, '*'); } catch {} };

  const resolveUrl = (raw) => {
    try { return new URL(raw, VIRTUAL_URL).href; } catch { return VIRTUAL_URL; }
  };

  // Report page title to parent browser chrome
  const sendTitle = () => post({ type: 'jimmyweb:title', title: (document.title || '').trim() });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sendTitle);
  else sendTitle();

  // Intercept all link clicks
  function handleLink(e, forceNewTab) {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const raw = (a.getAttribute('href') || '').trim();
    if (!raw || raw.startsWith('javascript:')) { e.preventDefault(); return; }
    if (raw === '#') { e.preventDefault(); return; }
    if (raw.startsWith('#')) {
      const target = document.getElementById(raw.slice(1));
      if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const resolved = resolveUrl(raw);
    const linkText = (a.innerText || a.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 140);
    const newTab = Boolean(forceNewTab || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1);
    post({ type: 'jimmyweb:nav', url: resolved, linkText, newTab });
  }
  document.addEventListener('click', (e) => handleLink(e, false), true);
  document.addEventListener('auxclick', (e) => { if (e.button === 1) handleLink(e, true); }, true);

  // Hover URL preview
  document.addEventListener('mouseover', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const raw = (a.getAttribute('href') || '').trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('javascript:')) return;
    post({ type: 'jimmyweb:hover', url: resolveUrl(raw) });
  }, true);
  document.addEventListener('mouseout', (e) => {
    if (e.target && e.target.closest && e.target.closest('a[href]')) {
      post({ type: 'jimmyweb:hover', url: '' });
    }
  }, true);

  // Intercept all HTML forms (GET and POST)
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    e.preventDefault();
    e.stopPropagation();
    const method = (form.getAttribute('method') || 'get').toLowerCase();
    const rawAction = (form.getAttribute('action') || '').trim();
    let resolved = resolveUrl(rawAction || VIRTUAL_URL);
    const fd = new FormData(form);
    const params = {};
    for (const [k, v] of fd.entries()) {
      if (typeof v === 'string') params[k] = v.slice(0, 300);
    }
    if (method === 'get') {
      try {
        const u = new URL(resolved);
        for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
        resolved = u.href;
      } catch {}
    }
    post({
      type: 'jimmyweb:nav',
      url: resolved,
      method: method.toUpperCase(),
      formData: params,
      linkText: 'Submitted ' + method.toUpperCase() + ' form',
    });
  }, true);

  // Intercept window.open
  window.open = (u) => {
    if (u) post({ type: 'jimmyweb:nav', url: resolveUrl(String(u)), newTab: true, linkText: '' });
    return null;
  };
})();
</script>`;

    if (/<\/body>/i.test(html)) {
      return html.replace(/<\/body>/i, bridge + '\n</body>');
    }
    if (/<\/html>/i.test(html)) {
      return html.replace(/<\/html>/i, bridge + '\n</html>');
    }
    return html + bridge;
  }

  function buildErrorPage(url, errMsg, isCors) {
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const corsGuide = isCors
      ? `
      <div class="card">
        <h3>Why did this happen? (Browser CORS)</h3>
        <p><code>https://chatjimmy.ai/api/chat</code> currently does not return an <code>Access-Control-Allow-Origin</code> header, so browsers block direct cross-origin fetches from <code>${esc(location.origin)}</code>.</p>
        <h3>3 ways to run JimmyWeb live right now:</h3>
        <ol>
          <li><strong>Free 30-second Cloudflare Worker relay (works for everyone at <code>yiheinchai.com/jimmyweb</code>):</strong>
            Run <code>cd worker && npx wrangler deploy</code> from the repo, then click <strong>⚙ Settings</strong> (top-right) and paste your <code>https://jimmyweb-proxy.&lt;you&gt;.workers.dev/api/chat</code> URL (or share <code>?api=https://…</code>).</li>
          <li><strong>Run locally right now (zero dependencies):</strong>
            Run <code>node server.mjs</code> in the repo and open <code>http://localhost:3456</code> (auto-proxies <code>/api/chat</code> with live streaming).</li>
          <li><strong>Direct browser mode:</strong> Enable a CORS-header extension for <code>chatjimmy.ai</code>, then hit <strong>↻</strong>.</li>
        </ol>
      </div>`
      : '';
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><title>Could not generate page</title>
<style>
  body { margin: 0; padding: 48px 20px; background: #0f1115; color: #eef1f7; font: 14px/1.6 system-ui, sans-serif; }
  .wrap { max-width: 680px; margin: 0 auto; }
  h1 { margin: 0 0 8px; font-size: 24px; color: #ff7a18; }
  .err { background: #1c1416; border: 1px solid #59262a; color: #ffb4ab; padding: 12px 14px; border-radius: 10px; font-family: ui-monospace, monospace; font-size: 12.5px; margin: 16px 0; }
  .card { background: #161920; border: 1px solid #2a2f3d; border-radius: 12px; padding: 16px 20px; margin-top: 16px; }
  .card h3 { margin: 0 0 8px; font-size: 14px; color: #fff; }
  code { background: #0b0d11; padding: 2px 6px; border-radius: 5px; color: #ffd166; font-size: 12px; }
  li { margin-bottom: 8px; color: #c7cedd; }
  li strong { color: #fff; }
  a { color: #ff7a18; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>⚡ Could not reach ChatJimmy</h1>
    <p>Target URL: <code>${esc(url)}</code><br/>Endpoint: <code>${esc(settings.endpoint)}</code></p>
    <div class="err">${esc(errMsg)}</div>
    ${corsGuide}
    <p style="margin-top:18px"><a href="${esc(url)}">Try again</a></p>
  </div>
</body>
</html>`;
  }

  // --- ChatJimmy Streaming Client ---
  async function generatePageWithJimmy({ url, linkText, referrerUrl, method, formData, signal, onChunk }) {
    const sysPrompt = buildSystemPrompt(settings.vibe, settings.customPrompt);
    const parts = [`Generate the complete standalone HTML5 web page for URL: ${url}`];
    if (settings.passContext && referrerUrl && referrerUrl !== 'jimmy://home') {
      parts.push(`Referrer URL: ${referrerUrl}`);
    }
    if (settings.passContext && linkText) {
      parts.push(`Clicked link / trigger: ${linkText}`);
    }
    if (method === 'POST' && formData && Object.keys(formData).length > 0) {
      parts.push(`User just submitted a POST form with data: ${JSON.stringify(formData)}. Reflect this submission on the resulting page!`);
    }

    const t0 = performance.now();
    const res = await fetch(settings.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: parts.join('\n') }],
        chatOptions: {
          selectedModel: settings.model || 'llama3.1-8B',
          systemPrompt: sysPrompt,
          topK: Number(settings.topK) || 8,
        },
        attachment: null,
      }),
      signal,
    });

    if (!res.ok) {
      const bodyTxt = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${res.statusText}${bodyTxt ? ': ' + bodyTxt.slice(0, 160) : ''}`);
    }

    let raw = '';
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        raw += decoder.decode(value, { stream: true });
        if (onChunk) onChunk(raw.length);
      }
      raw += decoder.decode();
    } else {
      raw = await res.text();
    }

    const wallMs = performance.now() - t0;
    const statsMatch = raw.match(STATS_RE);
    let stats = null;
    if (statsMatch) {
      try { stats = JSON.parse(statsMatch[1]); } catch {}
    }
    const html = extractHtml(raw);
    return { html, stats, wallMs };
  }

  // --- Browser State (Multi-Tab) ---
  let nextTabId = 1;
  const tabs = [];
  let activeTabId = null;
  let sourceMode = false;
  const recentHistory = [];

  // DOM refs
  const elTabs = document.getElementById('tabs');
  const elBtnNewTab = document.getElementById('btn-new-tab');
  const elBtnBack = document.getElementById('btn-back');
  const elBtnFwd = document.getElementById('btn-fwd');
  const elBtnReload = document.getElementById('btn-reload');
  const elBtnHome = document.getElementById('btn-home');
  const elOmniboxForm = document.getElementById('omnibox-form');
  const elOmnibox = document.getElementById('omnibox');
  const elBtnBookmark = document.getElementById('btn-bookmark');
  const elSpeedPill = document.getElementById('speed-pill');
  const elConnDot = document.getElementById('conn-dot');
  const elBtnSource = document.getElementById('btn-source');
  const elBtnSettings = document.getElementById('btn-settings');
  const elBookmarksBar = document.getElementById('bookmarks-bar');
  const elProgress = document.getElementById('progress-bar');
  const elHomeView = document.getElementById('home-view');
  const elFrame = document.getElementById('page-frame');
  const elSourceView = document.getElementById('source-view');
  const elSourceMeta = document.getElementById('source-meta');
  const elSourceCode = document.getElementById('source-code');
  const elBtnCopySource = document.getElementById('btn-copy-source');
  const elHoverUrl = document.getElementById('hover-url');

  // Settings Drawer refs
  const elBackdrop = document.getElementById('settings-backdrop');
  const elDrawer = document.getElementById('settings-drawer');
  const elSetEndpoint = document.getElementById('set-endpoint');
  const elSetVibe = document.getElementById('set-vibe');
  const elSetModel = document.getElementById('set-model');
  const elSetTopK = document.getElementById('set-topk');
  const elSetContext = document.getElementById('set-context');
  const elSetPrompt = document.getElementById('set-prompt');
  const elSetStatus = document.getElementById('settings-status');

  const getTab = (id) => tabs.find((t) => t.id === id) || null;
  const currentTab = () => getTab(activeTabId);
  const currentEntry = (tab) => (tab && tab.index >= 0 ? tab.history[tab.index] : null);

  function createTab(initialUrl = 'jimmy://home', activate = true) {
    const tab = {
      id: `tab-${nextTabId++}`,
      history: [{ url: 'jimmy://home', title: 'New Tab', html: null, stats: null, wallMs: 0 }],
      index: 0,
      loading: false,
      abort: null,
    };
    tabs.push(tab);
    if (activate) activeTabId = tab.id;
    renderChrome();
    if (initialUrl && initialUrl !== 'jimmy://home') {
      navigate(tab.id, initialUrl);
    } else if (activate) {
      renderViewport();
    }
    return tab;
  }

  function closeTab(tabId) {
    const idx = tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    const [removed] = tabs.splice(idx, 1);
    if (removed.abort) removed.abort.abort();
    if (tabs.length === 0) {
      createTab('jimmy://home', true);
      return;
    }
    if (activeTabId === tabId) {
      activeTabId = tabs[Math.min(idx, tabs.length - 1)].id;
    }
    renderChrome();
    renderViewport();
  }

  function switchTab(tabId) {
    if (!getTab(tabId)) return;
    activeTabId = tabId;
    elHoverUrl.hidden = true;
    renderChrome();
    renderViewport();
  }

  async function navigate(tabId, rawUrl, opts = {}) {
    const tab = getTab(tabId);
    if (!tab) return;
    const url = normalizeInputToUrl(rawUrl);

    if (tab.abort) {
      tab.abort.abort();
      tab.abort = null;
    }

    const prevEntry = currentEntry(tab);
    const referrerUrl = opts.referrerUrl ?? prevEntry?.url ?? null;

    if (url === 'jimmy://home') {
      if (!opts.replace) {
        tab.history = tab.history.slice(0, tab.index + 1);
        tab.history.push({ url: 'jimmy://home', title: 'New Tab', html: null, stats: null, wallMs: 0 });
        tab.index = tab.history.length - 1;
      }
      tab.loading = false;
      renderChrome();
      if (tab.id === activeTabId) renderViewport();
      return;
    }

    const entry = {
      url,
      title: opts.linkText || shortHost(url),
      html: null,
      stats: null,
      wallMs: 0,
      cached: false,
    };

    if (opts.replace && tab.index >= 0) {
      tab.history[tab.index] = entry;
    } else {
      tab.history = tab.history.slice(0, tab.index + 1);
      tab.history.push(entry);
      tab.index = tab.history.length - 1;
    }

    const ac = new AbortController();
    tab.abort = ac;
    tab.loading = true;
    elHoverUrl.hidden = true;

    renderChrome();
    if (tab.id === activeTabId) {
      elProgress.classList.add('active');
      elSpeedPill.textContent = 'generating…';
      elSpeedPill.className = 'speed-pill live';
    }

    try {
      const result = await generatePageWithJimmy({
        url,
        linkText: opts.linkText || '',
        referrerUrl,
        method: opts.method || 'GET',
        formData: opts.formData || null,
        signal: ac.signal,
        onChunk: (bytes) => {
          if (tab.id === activeTabId) {
            elSpeedPill.textContent = `⚡ ${(bytes / 1024).toFixed(1)} KB…`;
          }
        },
      });

      if (ac.signal.aborted) return;
      entry.html = result.html;
      entry.stats = result.stats;
      entry.wallMs = result.wallMs;
      entry.cached = false;

      // Extract <title> immediately
      const tm = result.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (tm && tm[1].trim()) entry.title = tm[1].replace(/<[^>]+>/g, '').trim().slice(0, 80);

      // Add to recent history
      const existingH = recentHistory.findIndex((h) => h.url === url);
      if (existingH !== -1) recentHistory.splice(existingH, 1);
      recentHistory.unshift({ url, title: entry.title });
      if (recentHistory.length > 12) recentHistory.length = 12;

      elConnDot.className = 'pulse-dot ok';
    } catch (err) {
      if (ac.signal.aborted) return;
      const msg = err?.message || String(err);
      const isCors =
        err instanceof TypeError &&
        /fetch|network|cors/i.test(msg) &&
        settings.endpoint.startsWith('http');
      entry.html = buildErrorPage(url, msg, isCors);
      entry.title = isCors ? 'CORS Setup Needed' : 'Load Error';
      entry.error = msg;
      elConnDot.className = 'pulse-dot err';
    } finally {
      if (tab.abort === ac) {
        tab.abort = null;
        tab.loading = false;
      }
      renderChrome();
      if (tab.id === activeTabId) renderViewport();
    }
  }

  function renderChrome() {
    const cur = currentTab();
    const entry = currentEntry(cur);

    // Tabs
    elTabs.replaceChildren();
    for (const tab of tabs) {
      const te = currentEntry(tab);
      const div = document.createElement('div');
      div.className = 'tab' + (tab.id === activeTabId ? ' active' : '') + (tab.loading ? ' loading' : '');
      div.setAttribute('role', 'tab');
      div.title = te?.url || 'New Tab';
      div.innerHTML = `
        <span class="tab-ico">${tab.loading ? '◌' : te?.url === 'jimmy://home' ? '⚡' : '🌐'}</span>
        <span class="tab-title"></span>
        <button type="button" class="tab-close" title="Close tab">✕</button>
      `;
      div.querySelector('.tab-title').textContent = te?.title || 'New Tab';
      div.onclick = (e) => {
        if (e.target.closest('.tab-close')) return;
        switchTab(tab.id);
      };
      div.querySelector('.tab-close').onclick = (e) => {
        e.stopPropagation();
        closeTab(tab.id);
      };
      elTabs.append(div);
    }

    // Nav buttons
    elBtnBack.disabled = !cur || cur.index <= 0;
    elBtnFwd.disabled = !cur || cur.index >= cur.history.length - 1;
    elBtnReload.disabled = !entry || entry.url === 'jimmy://home';

    // Omnibox
    if (document.activeElement !== elOmnibox) {
      elOmnibox.value = entry && entry.url !== 'jimmy://home' ? entry.url : '';
    }

    // Bookmark star
    const isBookmarked = Boolean(entry && bookmarks.some((b) => b.url === entry.url));
    elBtnBookmark.textContent = isBookmarked ? '★' : '☆';
    elBtnBookmark.classList.toggle('saved', isBookmarked);
    elBtnBookmark.style.visibility = entry && entry.url !== 'jimmy://home' ? 'visible' : 'hidden';

    // Progress & Speed pill
    elProgress.classList.toggle('active', Boolean(cur?.loading));
    if (!cur?.loading) {
      if (!entry || entry.url === 'jimmy://home') {
        elSpeedPill.textContent = 'Taalas HC1 ready';
        elSpeedPill.className = 'speed-pill';
      } else if (entry.error) {
        elSpeedPill.textContent = 'error';
        elSpeedPill.className = 'speed-pill err';
      } else if (entry.cached) {
        elSpeedPill.textContent = 'cached · 0ms';
        elSpeedPill.className = 'speed-pill';
      } else if (entry.stats?.decode_rate) {
        const rate = Math.round(entry.stats.decode_rate).toLocaleString();
        const genMs = Math.round((entry.stats.total_time || 0) * 1000);
        const toks = entry.stats.decode_tokens || 0;
        elSpeedPill.textContent = `⚡ ${rate} tok/s · ${genMs}ms (${toks}t)`;
        elSpeedPill.className = 'speed-pill fast';
      } else {
        elSpeedPill.textContent = `⚡ ${Math.round(entry.wallMs)}ms`;
        elSpeedPill.className = 'speed-pill fast';
      }
    }

    elBtnSource.classList.toggle('active', sourceMode);
  }

  function renderBookmarksBar() {
    elBookmarksBar.replaceChildren();
    for (const bm of bookmarks) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bm-chip';
      btn.title = bm.url;
      btn.textContent = `${bm.icon || '🌐'} ${bm.title}`;
      btn.onclick = (e) => {
        if (e.metaKey || e.ctrlKey) createTab(bm.url, true);
        else navigate(activeTabId, bm.url);
      };
      elBookmarksBar.append(btn);
    }
  }

  function renderHomeView() {
    const needsCorsHint = !IS_LOCALHOST && settings.endpoint.includes('chatjimmy.ai');
    elHomeView.innerHTML = `
      <div class="home-inner">
        <div class="home-hero">
          <h1 class="home-logo">⚡ Jimmy<span>Web</span></h1>
          <p class="home-sub">
            A browser inside your browser where every single website, link, and search result is generated on the fly by
            <strong>ChatJimmy (Taalas HC1)</strong> at ~15,000 tokens/sec.
          </p>
        </div>

        <form class="home-search" id="home-search-form">
          <input id="home-search-input" type="text" placeholder="Type any URL (e.g. wikipedia.org/wiki/Moon_Cheese) or search anything…" autofocus />
          <button type="submit" class="go-btn">Browse ⚡</button>
          <button type="button" id="home-lucky-btn" class="lucky-btn">I'm Feeling Lucky</button>
        </form>

        ${needsCorsHint ? `
        <div class="home-notice">
          <strong>Heads up on CORS:</strong> <code>chatjimmy.ai/api/chat</code> doesn't send CORS headers for GitHub Pages.
          Point <strong>Endpoint</strong> to your Cloudflare Worker relay (<code>worker/worker.js</code> in this repo) or run <code>node server.mjs</code> locally.
          <button type="button" class="pill-btn" id="home-open-settings">⚙ Configure Endpoint</button>
        </div>` : ''}

        <div class="home-section">
          <h3>Portals to Hallucinate</h3>
          <div class="portal-grid" id="home-portals"></div>
        </div>

        ${recentHistory.length ? `
        <div class="home-section">
          <h3>Recent Rabbit Holes</h3>
          <div class="portal-grid" id="home-recent"></div>
        </div>` : ''}
      </div>
    `;

    elHomeView.querySelector('#home-search-form').onsubmit = (e) => {
      e.preventDefault();
      const q = elHomeView.querySelector('#home-search-input').value.trim();
      if (q) navigate(activeTabId, q);
    };
    elHomeView.querySelector('#home-lucky-btn').onclick = () => {
      const pick = LUCKY_URLS[Math.floor(Math.random() * LUCKY_URLS.length)];
      navigate(activeTabId, pick);
    };
    const cfgBtn = elHomeView.querySelector('#home-open-settings');
    if (cfgBtn) cfgBtn.onclick = openSettings;

    const portalsEl = elHomeView.querySelector('#home-portals');
    for (const bm of DEFAULT_BOOKMARKS) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'portal-card';
      card.innerHTML = `<strong>${bm.icon} ${bm.title}</strong><span></span>`;
      card.querySelector('span').textContent = bm.url.replace(/^https?:\/\//, '');
      card.onclick = () => navigate(activeTabId, bm.url);
      portalsEl.append(card);
    }

    const recentEl = elHomeView.querySelector('#home-recent');
    if (recentEl) {
      for (const h of recentHistory.slice(0, 8)) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'portal-card';
        card.innerHTML = `<strong></strong><span></span>`;
        card.querySelector('strong').textContent = h.title || shortHost(h.url);
        card.querySelector('span').textContent = h.url.replace(/^https?:\/\//, '');
        card.onclick = () => navigate(activeTabId, h.url);
        recentEl.append(card);
      }
    }
  }

  function renderViewport() {
    const cur = currentTab();
    const entry = currentEntry(cur);

    if (!entry || entry.url === 'jimmy://home') {
      elHomeView.hidden = false;
      elFrame.hidden = true;
      elSourceView.hidden = true;
      renderHomeView();
      return;
    }

    elHomeView.hidden = true;
    if (sourceMode) {
      elSourceView.hidden = false;
      elFrame.hidden = true;
      elSourceMeta.textContent = `${entry.url} · ${(entry.html || '').length.toLocaleString()} bytes`;
      elSourceCode.textContent = entry.html || '<!-- generating… -->';
    } else {
      elSourceView.hidden = true;
      elFrame.hidden = false;
      if (entry.html) {
        elFrame.srcdoc = injectBridge(entry.html, entry.url, cur.id);
      }
    }
  }

  // --- Toolbar Events ---
  elBtnNewTab.onclick = () => createTab('jimmy://home', true);
  elBtnHome.onclick = () => navigate(activeTabId, 'jimmy://home');
  elBtnBack.onclick = () => {
    const cur = currentTab();
    if (!cur || cur.index <= 0) return;
    cur.index--;
    const e = currentEntry(cur);
    if (e && e.html) e.cached = true;
    renderChrome();
    renderViewport();
  };
  elBtnFwd.onclick = () => {
    const cur = currentTab();
    if (!cur || cur.index >= cur.history.length - 1) return;
    cur.index++;
    const e = currentEntry(cur);
    if (e && e.html) e.cached = true;
    renderChrome();
    renderViewport();
  };
  elBtnReload.onclick = () => {
    const cur = currentTab();
    const entry = currentEntry(cur);
    if (!entry || entry.url === 'jimmy://home') return;
    navigate(cur.id, entry.url, { replace: true });
  };
  elOmniboxForm.onsubmit = (e) => {
    e.preventDefault();
    elOmnibox.blur();
    navigate(activeTabId, elOmnibox.value);
  };
  elOmnibox.onfocus = () => elOmnibox.select();

  elBtnBookmark.onclick = () => {
    const entry = currentEntry(currentTab());
    if (!entry || entry.url === 'jimmy://home') return;
    const idx = bookmarks.findIndex((b) => b.url === entry.url);
    if (idx !== -1) bookmarks.splice(idx, 1);
    else bookmarks.push({ icon: '⭐', title: (entry.title || shortHost(entry.url)).slice(0, 22), url: entry.url });
    saveBookmarks();
    renderBookmarksBar();
    renderChrome();
  };

  elBtnSource.onclick = () => {
    sourceMode = !sourceMode;
    renderChrome();
    renderViewport();
  };
  elBtnCopySource.onclick = async () => {
    const entry = currentEntry(currentTab());
    if (!entry?.html) return;
    try {
      await navigator.clipboard.writeText(entry.html);
      elBtnCopySource.textContent = 'Copied!';
      setTimeout(() => { elBtnCopySource.textContent = 'Copy HTML'; }, 1500);
    } catch {}
  };

  // --- Settings Drawer ---
  function openSettings() {
    elSetEndpoint.value = settings.endpoint;
    elSetVibe.value = settings.vibe;
    elSetModel.value = settings.model;
    elSetTopK.value = String(settings.topK);
    elSetContext.checked = Boolean(settings.passContext);
    elSetPrompt.value = settings.customPrompt || '';
    elSetStatus.textContent = '';
    elSetStatus.className = 'settings-status';
    elBackdrop.hidden = false;
    elDrawer.hidden = false;
  }
  function closeSettings() {
    elBackdrop.hidden = true;
    elDrawer.hidden = true;
  }
  elBtnSettings.onclick = openSettings;
  elBackdrop.onclick = closeSettings;
  document.getElementById('btn-close-settings').onclick = closeSettings;

  document.getElementById('btn-save-settings').onclick = () => {
    settings.endpoint = elSetEndpoint.value.trim() || defaultEndpoint();
    settings.vibe = elSetVibe.value;
    settings.model = elSetModel.value.trim() || 'llama3.1-8B';
    settings.topK = Math.max(1, Math.min(50, Number(elSetTopK.value) || 8));
    settings.passContext = elSetContext.checked;
    settings.customPrompt = elSetPrompt.value;
    saveSettings();
    elSetStatus.textContent = 'Saved! Reload or navigate to apply.';
    elSetStatus.className = 'settings-status ok';
    renderViewport();
    setTimeout(closeSettings, 450);
  };

  document.getElementById('btn-reset-settings').onclick = () => {
    localStorage.removeItem(STORAGE_SETTINGS);
    settings = loadSettings();
    openSettings();
    elSetStatus.textContent = 'Reset to defaults.';
    elSetStatus.className = 'settings-status ok';
  };

  document.getElementById('btn-test-conn').onclick = async () => {
    const ep = elSetEndpoint.value.trim() || defaultEndpoint();
    elSetStatus.textContent = `Testing ${ep}…`;
    elSetStatus.className = 'settings-status';
    const t0 = performance.now();
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Say OK' }],
          chatOptions: { selectedModel: elSetModel.value.trim() || 'llama3.1-8B', systemPrompt: '', topK: 1 },
          attachment: null,
        }),
      });
      const txt = await res.text();
      const ms = Math.round(performance.now() - t0);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 80)}`);
      elSetStatus.textContent = `Connected! (${ms}ms)`;
      elSetStatus.className = 'settings-status ok';
      elConnDot.className = 'pulse-dot ok';
    } catch (err) {
      elSetStatus.textContent = `Failed: ${err.message} (likely CORS — use Cloudflare Worker or node server.mjs)`;
      elSetStatus.className = 'settings-status err';
      elConnDot.className = 'pulse-dot err';
    }
  };

  // --- Messages from sandboxed iframe ---
  window.addEventListener('message', (event) => {
    if (event.source !== elFrame.contentWindow) return;
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'jimmyweb:hover') {
      if (msg.url) {
        elHoverUrl.textContent = msg.url;
        elHoverUrl.hidden = false;
      } else {
        elHoverUrl.hidden = true;
      }
      return;
    }

    if (msg.type === 'jimmyweb:title' && msg.title) {
      const tab = getTab(msg.tabId);
      const entry = currentEntry(tab);
      if (entry && entry.url !== 'jimmy://home') {
        entry.title = msg.title.slice(0, 80);
        renderChrome();
      }
      return;
    }

    if (msg.type === 'jimmyweb:nav' && msg.url) {
      const sourceTab = getTab(msg.tabId) || currentTab();
      const refUrl = currentEntry(sourceTab)?.url || null;
      if (msg.newTab) {
        const nt = createTab('jimmy://home', true);
        navigate(nt.id, msg.url, {
          linkText: msg.linkText,
          referrerUrl: refUrl,
          method: msg.method,
          formData: msg.formData,
        });
      } else if (sourceTab) {
        navigate(sourceTab.id, msg.url, {
          linkText: msg.linkText,
          referrerUrl: refUrl,
          method: msg.method,
          formData: msg.formData,
        });
      }
    }
  });

  // Boot! Support ?url=... deep links
  renderBookmarksBar();
  const initialUrl = new URLSearchParams(location.search).get('url');
  createTab(initialUrl || 'jimmy://home', true);
})();
