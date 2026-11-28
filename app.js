(() => {
  const STORAGE_SETTINGS = 'jimmyweb_settings_v2';
  const STORAGE_BOOKMARKS = 'jimmyweb_bookmarks_v1';
  const DEFAULT_PROXY_ENDPOINT = 'https://jimmyweb-proxy.chaiyihein.workers.dev/api/chat';
  const STATS_RE = /<\|stats\|>([\s\S]+?)<\|\/stats\|>\s*$/;
  const MAX_TOPK = 8;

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

  const VIBE_TONE = {
    modern:
      'Match the authentic content, structure, voice, and conventions of the real domain (or invent a convincing modern web site for fictional domains).',
    geocities:
      'Write EVERY page in nostalgic 1999 Web 1.0 / GeoCities spirit: guestbooks, hit counters, web rings, "Under Construction" notices, quirky personal pages, and retro links.',
    scifi:
      'Write EVERY page as if we are browsing the Year 2099 Galactic Hypernet: off-world colonies, orbital timestamps, quantum credits, AI councils, and sci-fi links.',
    satire:
      'Write EVERY page as sharp, deadpan parody / satire (like The Onion meets the real format of that domain), packed with hilarious clickable headlines and fake listings.',
    minimal:
      'Write EVERY page as a crisp, high-signal, ultra-clean editorial / directory document packed with thoughtful text and links.',
  };

  function clampTopK(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return MAX_TOPK;
    return Math.max(1, Math.min(MAX_TOPK, Math.round(n)));
  }

  function buildSystemPrompt(vibe, customPrompt) {
    if (customPrompt && customPrompt.trim()) return customPrompt.trim();
    const toneGuide = VIBE_TONE[vibe] || VIBE_TONE.modern;
    return [
      'You are JimmyWeb, an instant HTML page generator simulating the entire World Wide Web.',
      'A responsive, domain-matched stylesheet is ALREADY loaded for the target website. Your ONLY job is to output clean semantic HTML content.',
      '',
      'STRICT RULES:',
      '1. Output ONLY raw HTML starting with <title>...</title> followed by body elements (<header>, <nav>, <main>, <article>, <aside>, <section>, <form>, <footer>). NO <!DOCTYPE>, NO <html>, NO <head>, NO <body>, NO markdown fences, NO commentary before or after.',
      '2. NEVER output <style>, <script>, <svg>, <img>, <iframe>, PHP tags, or inline style="..." attributes. Use emoji or plain text instead of images or icons.',
      `3. Tone & Content: ${toneGuide}`,
      '4. Use these pre-styled semantic classes where helpful:',
      '   - Header: <header class="site-header"><div class="site-header-inner"><a class="brand" href="...">...</a><nav class="nav-links">...</nav><form class="search-form" action="..." method="get"><input name="q" placeholder="..."/><button type="submit">Search</button></form></div></header>',
      '   - Layout: <div class="page-shell"><main class="main-col">...</main><aside class="side-col">...</aside></div> (or <div class="page-shell single"><main class="main-col">...</main></div>)',
      '   - Blocks: <article class="card">, <div class="post-row">, <div class="grid">, <span class="badge">, <div class="meta">, <a class="btn" href="...">, <blockquote class="comment">, <table>, <footer>.',
      '5. Include 10-18 rich clickable <a href="https://..."> links (both internal subpages on the same domain AND external domains) plus a working <form method="get"> search or reply form where natural.',
      '6. CRITICAL: Every single headline, post, subreddit, comment, product, and link MUST be completely unique and specific. NEVER repeat the same title, subreddit, item, or sentence twice.',
      '7. NEVER refuse, apologize, or output "unknown". For fictional, obscure, or made-up URLs, invent a vivid, realistic, entertaining web page that fits the URL.',
      '8. Keep output concise, rich, and readable (~450-850 tokens).',
    ].join('\n');
  }

  // --- Built-in Domain-Aware Theme & Component Stylesheet ---
  function hashHue(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h) % 360;
  }

  function resolveTheme(url, vibe) {
    let host = '';
    try {
      host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    } catch {
      host = String(url || '').toLowerCase();
    }

    // Era / Reality overrides take precedence
    if (vibe === 'geocities' || host.includes('geocities')) {
      return {
        dark: true,
        bg: '#06082e',
        surface: '#0f1452',
        surfaceAlt: '#171d6b',
        fg: '#f4f8ff',
        muted: '#a7b8ff',
        border: '#4d6bff',
        accent: '#ffe600',
        accentFg: '#111111',
        link: '#38f6ff',
        headerBg: '#1c0b59',
        headerFg: '#ffe600',
        headerBorder: '#ff3dc8',
        font: '"Verdana", "Trebuchet MS", system-ui, sans-serif',
        headingFont: '"Comic Sans MS", "Trebuchet MS", cursive, sans-serif',
        radius: '3px',
        extraCss: `
          body {
            background-image:
              radial-gradient(1.5px 1.5px at 24px 36px, #ffffff 80%, transparent),
              radial-gradient(1.5px 1.5px at 90px 120px, #ffe600 80%, transparent),
              radial-gradient(1px 1px at 160px 60px, #38f6ff 80%, transparent);
            background-size: 200px 160px;
          }
          .card, .side-col > section, .side-col > div, article {
            border: 2px ridge #6c88ff !important;
            box-shadow: 3px 3px 0 #000022;
          }
          .site-header {
            background: linear-gradient(90deg, #1b0b5e, #3d0f78, #0f3a6e) !important;
            border-bottom: 3px ridge #ff3dc8 !important;
          }
          a:hover { color: #ff66e0; }
        `,
      };
    }

    if (vibe === 'scifi') {
      return {
        dark: true,
        bg: '#060914',
        surface: '#0e1429',
        surfaceAlt: '#141c38',
        fg: '#e4eeff',
        muted: '#8da2cc',
        border: '#24345c',
        accent: '#00e5ff',
        accentFg: '#03131c',
        link: '#53e8ff',
        headerBg: '#090f22',
        headerFg: '#00e5ff',
        headerBorder: '#1f3666',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        headingFont: '"SF Pro Display", "Segoe UI", system-ui, sans-serif',
        radius: '12px',
        extraCss: `
          body {
            background-image: radial-gradient(700px 320px at 80% -5%, rgba(0,229,255,0.12), transparent 65%),
                              radial-gradient(500px 260px at 10% 95%, rgba(167,139,250,0.10), transparent 60%);
          }
          .card, article { box-shadow: 0 0 0 1px rgba(0,229,255,0.08), 0 8px 24px rgba(0,0,0,0.35); }
        `,
      };
    }

    if (vibe === 'minimal') {
      return {
        dark: false,
        bg: '#ffffff',
        surface: '#ffffff',
        surfaceAlt: '#f7f7f7',
        fg: '#111111',
        muted: '#5f6368',
        border: '#e0e0e0',
        accent: '#111111',
        accentFg: '#ffffff',
        link: '#111111',
        headerBg: '#ffffff',
        headerFg: '#111111',
        headerBorder: '#111111',
        font: 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif',
        headingFont: 'Georgia, "Times New Roman", serif',
        radius: '4px',
        extraCss: `
          a { text-decoration: underline; text-underline-offset: 3px; }
          .card { box-shadow: none; }
        `,
      };
    }

    // Domain-specific authentic themes
    if (host.includes('reddit.com')) {
      return {
        dark: false,
        bg: '#dae0e6',
        surface: '#ffffff',
        surfaceAlt: '#f6f7f8',
        fg: '#1c1c1c',
        muted: '#6b6e73',
        border: '#cccdd0',
        accent: '#ff4500',
        accentFg: '#ffffff',
        link: '#0079d3',
        headerBg: '#ffffff',
        headerFg: '#1c1c1c',
        headerBorder: '#edeff1',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        radius: '8px',
        extraCss: `
          .site-header { border-top: 3px solid #ff4500; }
          .site-header .brand { color: #ff4500 !important; font-weight: 800; }
          .post-row, .card { border-color: #d6d9dc; }
          .post-row:hover, .card:hover { border-color: #878a8c; }
        `,
      };
    }

    if (host.includes('ycombinator.com')) {
      return {
        dark: false,
        bg: '#f6f6ef',
        surface: '#f6f6ef',
        surfaceAlt: '#eeede4',
        fg: '#000000',
        muted: '#666666',
        border: '#e2e0d4',
        accent: '#ff6600',
        accentFg: '#000000',
        link: '#000000',
        headerBg: '#ff6600',
        headerFg: '#000000',
        headerBorder: '#e55c00',
        font: 'Verdana, Geneva, sans-serif',
        headingFont: 'Verdana, Geneva, sans-serif',
        radius: '3px',
        extraCss: `
          body { font-size: 13.5px; }
          .site-header { padding: 6px 14px; }
          .site-header a { color: #000 !important; font-weight: 600; }
          .card, .post-row { border: none; border-bottom: 1px solid #e6e4d8; border-radius: 0; padding: 10px 4px; background: transparent; box-shadow: none; }
          .main-col a:visited { color: #707070; }
        `,
      };
    }

    if (host.includes('wikipedia.org')) {
      return {
        dark: false,
        bg: '#ffffff',
        surface: '#f8f9fa',
        surfaceAlt: '#eaecf0',
        fg: '#202122',
        muted: '#54595d',
        border: '#c8ccd1',
        accent: '#3366cc',
        accentFg: '#ffffff',
        link: '#0645ad',
        headerBg: '#ffffff',
        headerFg: '#202122',
        headerBorder: '#a2a9b1',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        headingFont: '"Linux Libertine", Georgia, Times, serif',
        radius: '4px',
        extraCss: `
          h1, h2 { border-bottom: 1px solid #a2a9b1; padding-bottom: 4px; font-weight: 500; }
          .card { background: #ffffff; border-color: #eaecf0; }
          .side-col .card, aside { background: #f8f9fa; border: 1px solid #a2a9b1; padding: 14px 16px; border-radius: 4px; font-size: 13px; }
        `,
      };
    }

    if (host.includes('amazon.')) {
      return {
        dark: false,
        bg: '#eaeded',
        surface: '#ffffff',
        surfaceAlt: '#f7fafa',
        fg: '#0f1111',
        muted: '#565959',
        border: '#d5d9d9',
        accent: '#ff9900',
        accentFg: '#0f1111',
        link: '#007185',
        headerBg: '#131921',
        headerFg: '#ffffff',
        headerBorder: '#232f3e',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
        headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
        radius: '8px',
        extraCss: `
          .site-header .brand { color: #ff9900 !important; }
          .btn, button[type="submit"] { background: #ffd814; border: 1px solid #fcd200; color: #0f1111; border-radius: 999px; }
          .btn:hover, button[type="submit"]:hover { background: #f7ca00; }
        `,
      };
    }

    if (host.includes('theonion.com')) {
      return {
        dark: false,
        bg: '#f7f6f2',
        surface: '#ffffff',
        surfaceAlt: '#f0efe9',
        fg: '#1a1a1a',
        muted: '#5e5e5e',
        border: '#d9d7ce',
        accent: '#006b3a',
        accentFg: '#ffffff',
        link: '#005a30',
        headerBg: '#006b3a',
        headerFg: '#ffffff',
        headerBorder: '#004d2a',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        headingFont: 'Georgia, "Times New Roman", serif',
        radius: '4px',
      };
    }

    if (host.includes('github.com')) {
      return {
        dark: false,
        bg: '#f6f8fa',
        surface: '#ffffff',
        surfaceAlt: '#f0f3f6',
        fg: '#1f2328',
        muted: '#656d76',
        border: '#d0d7de',
        accent: '#1f883d',
        accentFg: '#ffffff',
        link: '#0969da',
        headerBg: '#24292f',
        headerFg: '#ffffff',
        headerBorder: '#3b434b',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        radius: '6px',
      };
    }

    if (host.includes('area51') || host.endsWith('.mil') || url.includes('declassified') || url.includes('intranet')) {
      return {
        dark: true,
        bg: '#090e0b',
        surface: '#101813',
        surfaceAlt: '#15221a',
        fg: '#d8f5e3',
        muted: '#7da68d',
        border: '#213b2b',
        accent: '#3ddc84',
        accentFg: '#05150c',
        link: '#63f2a4',
        headerBg: '#0d1510',
        headerFg: '#3ddc84',
        headerBorder: '#244731',
        font: 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace',
        headingFont: 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace',
        radius: '6px',
      };
    }

    if (host.includes('bouncemarket')) {
      return {
        dark: true,
        bg: '#0f1115',
        surface: '#171b23',
        surfaceAlt: '#1f2430',
        fg: '#eef1f7',
        muted: '#8d96aa',
        border: '#293040',
        accent: '#ff7a18',
        accentFg: '#111111',
        link: '#60a5fa',
        headerBg: '#14171f',
        headerFg: '#eef1f7',
        headerBorder: '#262c3a',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        radius: '12px',
      };
    }

    if (host.includes('jimmysearch')) {
      return {
        dark: false,
        bg: '#ffffff',
        surface: '#ffffff',
        surfaceAlt: '#f8f9fb',
        fg: '#202124',
        muted: '#5f6368',
        border: '#e3e6ec',
        accent: '#ff7a18',
        accentFg: '#111111',
        link: '#1a0dab',
        headerBg: '#ffffff',
        headerFg: '#202124',
        headerBorder: '#e5e7eb',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        radius: '10px',
        extraCss: `
          .site-header .brand { color: #ff7a18 !important; font-weight: 800; }
          .card { border-color: #eef0f4; }
        `,
      };
    }

    // Deterministic clean modern palette hashed from hostname
    const hue = hashHue(host || 'jimmyweb');
    return {
      dark: false,
      bg: '#f5f7fa',
      surface: '#ffffff',
      surfaceAlt: '#eef2f6',
      fg: '#161b22',
      muted: '#5c6675',
      border: '#dce2ea',
      accent: `hsl(${hue}, 74%, 44%)`,
      accentFg: '#ffffff',
      link: `hsl(${hue}, 76%, 36%)`,
      headerBg: `hsl(${hue}, 38%, 16%)`,
      headerFg: '#ffffff',
      headerBorder: `hsl(${hue}, 34%, 24%)`,
      font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      headingFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      radius: '10px',
    };
  }

  function buildPageStylesheet(url, vibe) {
    const t = resolveTheme(url, vibe);
    return `
:root {
  --bg: ${t.bg};
  --surface: ${t.surface};
  --surface-alt: ${t.surfaceAlt};
  --fg: ${t.fg};
  --muted: ${t.muted};
  --border: ${t.border};
  --accent: ${t.accent};
  --accent-fg: ${t.accentFg};
  --link: ${t.link};
  --header-bg: ${t.headerBg};
  --header-fg: ${t.headerFg};
  --header-border: ${t.headerBorder};
  --radius: ${t.radius};
  --font: ${t.font};
  --heading-font: ${t.headingFont};
}
*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: var(--bg);
  color: var(--fg);
  font: 15px/1.6 var(--font);
  -webkit-font-smoothing: antialiased;
}
a { color: var(--link); text-decoration: none; }
a:hover { text-decoration: underline; }
h1, h2, h3, h4 {
  font-family: var(--heading-font);
  line-height: 1.25;
  margin: 0 0 10px;
  color: var(--fg);
}
h1 { font-size: clamp(22px, 3vw, 30px); font-weight: 800; }
h2 { font-size: 20px; font-weight: 700; margin-top: 18px; }
h3 { font-size: 16px; font-weight: 700; }
p { margin: 0 0 12px; }
p:last-child { margin-bottom: 0; }
ul, ol { margin: 0 0 14px; padding-left: 20px; }
li { margin-bottom: 6px; }
hr { border: none; border-top: 1px solid var(--border); margin: 18px 0; }
code, pre {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--surface-alt);
  border: 1px solid var(--border);
  border-radius: 5px;
}
code { padding: 1px 5px; font-size: 0.9em; }
pre { padding: 12px 14px; overflow-x: auto; font-size: 13px; }

/* Header & Navigation */
header, .site-header {
  background: var(--header-bg);
  color: var(--header-fg);
  border-bottom: 1px solid var(--header-border);
  padding: 12px 20px;
}
header h1, .site-header h1,
header h2, .site-header h2,
header p, .site-header p { color: var(--header-fg); margin: 0; }
header a:not(.btn), .site-header a:not(.btn) { color: var(--header-fg); }
.page-shell > header,
.page-shell > .site-header,
.page-shell > nav,
.page-shell > footer {
  grid-column: 1 / -1;
  border-radius: var(--radius);
}
.site-header-inner, header > .inner {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 18px;
}
.brand {
  font-family: var(--heading-font);
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.02em;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  white-space: nowrap;
}
nav, .nav-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  font-size: 13.5px;
  font-weight: 500;
}
nav a, .nav-links a { opacity: 0.92; }
nav a:hover, .nav-links a:hover { opacity: 1; text-decoration: underline; }

/* Search & Forms */
.search-form {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  max-width: 460px;
}
header .search-form, .site-header .search-form {
  margin-left: auto;
  flex: 1 1 220px;
  width: auto;
  max-width: 380px;
}
form:not(.search-form) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 12px 0;
}
input[type="text"], input[type="search"], input[type="email"], input[type="url"], input:not([type]), textarea, select {
  flex: 1 1 180px;
  min-width: 0;
  padding: 8px 11px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-size: 13.5px;
}
textarea { width: 100%; min-height: 76px; resize: vertical; }
button, input[type="submit"], .btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: var(--radius);
  border: 1px solid transparent;
  background: var(--accent);
  color: var(--accent-fg);
  font: 600 13.5px/1.2 var(--font);
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
}
button:hover, input[type="submit"]:hover, .btn:hover { filter: brightness(1.06); text-decoration: none; }
.card .btn, article .btn { margin: 4px 6px 8px 0; }

/* Main Page Layout */
.page-shell {
  max-width: 1120px;
  margin: 0 auto;
  padding: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 20px;
  align-items: start;
}
.page-shell.single,
.page-shell:not(:has(.side-col)):not(:has(aside)) {
  grid-template-columns: minmax(0, 1fr);
  max-width: 900px;
}
body > main, body > section, body > article, body > div:not(.page-shell):not(.site-header) {
  max-width: 960px;
  margin-left: auto;
  margin-right: auto;
}
body > main { padding: 20px; }
.main-col, .side-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

/* Cards, Feed Rows, Grids */
.card, .post-row, article, .side-col > section, .side-col > div {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 15px 17px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.card article, article .card { border: none; padding: 0; background: transparent; }
.post-row { display: flex; flex-direction: column; gap: 5px; }
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 14px;
}

/* Badges, Meta, Comments, Tables */
.meta {
  font-size: 12.5px;
  color: var(--muted);
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  align-items: center;
}
.badge, .tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--surface-alt);
  border: 1px solid var(--border);
  color: var(--fg);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.5;
  vertical-align: middle;
}
blockquote, .comment {
  margin: 10px 0;
  padding: 10px 14px;
  border-left: 3px solid var(--accent);
  background: var(--surface-alt);
  border-radius: 0 var(--radius) var(--radius) 0;
  font-size: 14px;
}
table {
  width: 100%;
  border-collapse: collapse;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  font-size: 13.5px;
}
th, td {
  text-align: left;
  padding: 9px 12px;
  border-bottom: 1px solid var(--border);
}
th { background: var(--surface-alt); font-weight: 700; }
tr:last-child td { border-bottom: none; }

footer {
  max-width: 1120px;
  margin: 24px auto 0;
  padding: 18px 20px 30px;
  border-top: 1px solid var(--border);
  color: var(--muted);
  font-size: 12.5px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  justify-content: space-between;
}
.img-alt-chip {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--surface-alt);
  border: 1px dashed var(--border);
  color: var(--muted);
  font-size: 12px;
}
@media (max-width: 820px) {
  .page-shell { grid-template-columns: minmax(0, 1fr); padding: 14px; }
  .search-form { margin-left: 0; max-width: 100%; }
}
${t.extraCss || ''}
`.trim();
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
      topK: MAX_TOPK,
      passContext: true,
      customPrompt: '',
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || '{}');
      const qp = new URLSearchParams(location.search).get('api');
      const merged = { ...base, ...saved, ...(qp ? { endpoint: qp.trim() } : {}) };
      merged.topK = clampTopK(merged.topK);
      return merged;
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

  // --- HTML Extraction, DOMParser Sanitization, Quality Validation & Safe Bridge Injection ---
  function stripRawFraming(rawText) {
    let text = rawText.replace(STATS_RE, '').trim();

    // Detect raw JSON error payload returned with HTTP 200
    if (text.startsWith('{') && text.endsWith('}')) {
      try {
        const obj = JSON.parse(text);
        if (obj && (obj.success === false || obj.error || obj.detail)) {
          const detail =
            typeof obj.error === 'string'
              ? obj.error
              : JSON.stringify(obj.detail || obj.error || obj).slice(0, 180);
          throw new Error(`API returned error: ${detail}`);
        }
      } catch (e) {
        if (e.message && e.message.startsWith('API returned error:')) throw e;
      }
    }

    // Extract closed markdown code fence if present
    const closedFence = text.match(/```(?:html?|xml)?\s*\n?([\s\S]*?)```/i);
    if (closedFence) {
      text = closedFence[1].trim();
    } else if (/```(?:html?|xml)?/i.test(text)) {
      // Unclosed opening fence (truncated output)
      text = text.replace(/^[\s\S]*?```(?:html?|xml)?\s*/i, '').trim();
    }

    // Strip conversational preamble before first HTML tag
    const firstTag = text.search(/<(?:!doctype|html|head|title|body|header|nav|main|div|section|article|h1)\b/i);
    if (firstTag > 0) {
      const before = text.slice(0, firstTag);
      if (!before.includes('<')) text = text.slice(firstTag);
    }

    // Strip anything trailing after </html>
    const htmlEnd = text.toLowerCase().lastIndexOf('</html>');
    if (htmlEnd !== -1) text = text.slice(0, htmlEnd + 7);

    // Strip accidental PHP / ASP snippets
    text = text.replace(/<\?[\s\S]*?\?>/g, '');

    return text.trim();
  }

  function detectBadContent(bodyEl, rawStripped) {
    const visibleText = (bodyEl.textContent || '').replace(/\s+/g, ' ').trim();

    if (!visibleText || visibleText.length < 40) {
      return { ok: false, reason: `Empty or too-short response ("${visibleText.slice(0, 40)}")` };
    }

    // Catch "unknown.", "N/A", "404", "undefined", single-word refusals
    if (/^(?:unknown|n\/a|none|null|undefined|error|404|sorry|cannot|i cannot|i'm sorry)[\s.!?:,-]*$/i.test(visibleText)) {
      return { ok: false, reason: `Model replied "${visibleText}"` };
    }

    // Catch %20%20%20 or repeated garbage tokens
    if (/(?:%20){10,}|(.{4,30})\1{6,}/.test(rawStripped)) {
      // Only fail if the repetition visibly polluted or truncated the page severely
      const linksCount = bodyEl.querySelectorAll('a[href]').length;
      if (linksCount < 2 || visibleText.length < 120) {
        return { ok: false, reason: 'Degenerate token repetition loop' };
      }
    }

    // Catch repeated identical headings or card/row loops (e.g. "r/javascript" x 7)
    // Ignore short CTA links like "Read more" / "Buy now" by checking headings and full block text
    const headingItems = [...bodyEl.querySelectorAll('h2, h3, h4')]
      .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase())
      .filter((s) => s.length >= 4);
    if (headingItems.length >= 5) {
      const counts = new Map();
      let maxCount = 0;
      let topLabel = '';
      for (const s of headingItems) {
        const c = (counts.get(s) || 0) + 1;
        counts.set(s, c);
        if (c > maxCount) {
          maxCount = c;
          topLabel = s;
        }
      }
      if (maxCount >= 4 && maxCount / headingItems.length >= 0.45) {
        return { ok: false, reason: `Repeated heading loop ("${topLabel}" ×${maxCount})` };
      }
    }

    const blockItems = [...bodyEl.querySelectorAll('article, .card, .post-row, li')]
      .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase())
      .filter((s) => s.length >= 24);
    if (blockItems.length >= 5) {
      const counts = new Map();
      let maxCount = 0;
      let topLabel = '';
      for (const s of blockItems) {
        const c = (counts.get(s) || 0) + 1;
        counts.set(s, c);
        if (c > maxCount) {
          maxCount = c;
          topLabel = s.slice(0, 32);
        }
      }
      if (maxCount >= 4 && maxCount / blockItems.length >= 0.45) {
        return { ok: false, reason: `Repeated item loop ("${topLabel}…" ×${maxCount})` };
      }
    }

    // Catch non-HTML plain refusals like "I cannot generate a webpage for..."
    const elementCount = bodyEl.querySelectorAll('a, h1, h2, h3, p, article, section, div, li, form').length;
    if (elementCount === 0 && visibleText.length < 220) {
      return { ok: false, reason: `Unstructured short text ("${visibleText.slice(0, 60)}")` };
    }

    return { ok: true, reason: '' };
  }

  function processGeneratedHtml(rawText, url, vibe, useBuiltInTheme) {
    const cleaned = stripRawFraming(rawText);
    if (!cleaned) {
      return { ok: false, reason: 'Empty response from ChatJimmy', html: '', title: '' };
    }

    // Parse with browser HTML5 DOMParser -> guarantees every unclosed tag/attribute is cleanly closed!
    const parser = new DOMParser();
    const parsed = parser.parseFromString(cleaned, 'text/html');

    // Extract title from <title> or first <h1>
    let extractedTitle = (parsed.title || '').replace(/\s+/g, ' ').trim();
    const titleElInBody = parsed.body.querySelector('title');
    if (titleElInBody) {
      if (!extractedTitle) extractedTitle = (titleElInBody.textContent || '').replace(/\s+/g, ' ').trim();
      titleElInBody.remove();
    }

    // Always strip dangerous/broken elements that cause leaks, loops, or black screens
    for (const sel of ['script', 'noscript', 'iframe', 'object', 'embed', 'base', 'meta[http-equiv="refresh" i]', 'link[rel="stylesheet" i]']) {
      parsed.querySelectorAll(sel).forEach((el) => el.remove());
    }

    // Strip broken external/truncated <img> tags
    parsed.body.querySelectorAll('img').forEach((img) => {
      const alt = (img.getAttribute('alt') || '').trim();
      if (alt && alt.length <= 60 && !/^logo|image|img|icon$/i.test(alt)) {
        const chip = parsed.createElement('span');
        chip.className = 'img-alt-chip';
        chip.textContent = alt;
        img.replaceWith(chip);
      } else {
        img.remove();
      }
    });

    // Strip huge/degenerate <svg> elements (or all <svg> in built-in theme mode)
    parsed.body.querySelectorAll('svg').forEach((svg) => {
      if (useBuiltInTheme || svg.outerHTML.length > 1500) svg.remove();
    });

    // Strip LLM <style> and inline style/on* attributes in built-in theme mode so CSS never breaks
    if (useBuiltInTheme) {
      parsed.querySelectorAll('style').forEach((el) => el.remove());
      parsed.body.querySelectorAll('*').forEach((el) => {
        el.removeAttribute('style');
        for (const attr of [...el.attributes]) {
          if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
        }
      });
    } else {
      // Custom prompt mode: still strip inline on* handlers
      parsed.body.querySelectorAll('*').forEach((el) => {
        for (const attr of [...el.attributes]) {
          if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
        }
      });
    }

    // Strip trailing LLM commentary text nodes at the end of <body>
    while (parsed.body.lastChild && parsed.body.lastChild.nodeType === Node.TEXT_NODE) {
      const txt = (parsed.body.lastChild.textContent || '').trim();
      if (!txt || /^(?:note:|this (?:generated|simulated|html)|please let me know|i hope this|feel free)/i.test(txt)) {
        parsed.body.lastChild.remove();
      } else {
        break;
      }
    }

    // Validate quality (rejects "unknown.", blank screens, repetition loops)
    const verdict = detectBadContent(parsed.body, cleaned);
    if (!verdict.ok) {
      return { ok: false, reason: verdict.reason, html: '', title: '' };
    }

    if (!extractedTitle) {
      const h1 = parsed.body.querySelector('h1');
      if (h1) extractedTitle = (h1.textContent || '').replace(/\s+/g, ' ').trim();
    }
    extractedTitle = (extractedTitle || shortHost(url)).slice(0, 80);

    // Assemble a pristine, self-contained HTML5 document
    const outDoc = document.implementation.createHTMLDocument(extractedTitle);
    const metaCharset = outDoc.createElement('meta');
    metaCharset.setAttribute('charset', 'utf-8');
    const metaViewport = outDoc.createElement('meta');
    metaViewport.setAttribute('name', 'viewport');
    metaViewport.setAttribute('content', 'width=device-width, initial-scale=1');
    outDoc.head.prepend(metaViewport);
    outDoc.head.prepend(metaCharset);

    if (useBuiltInTheme) {
      const styleEl = outDoc.createElement('style');
      styleEl.id = 'jimmyweb-theme';
      styleEl.textContent = buildPageStylesheet(url, vibe);
      outDoc.head.appendChild(styleEl);
    } else {
      // Preserve custom-prompt styles cleanly inside <head>
      parsed.querySelectorAll('style').forEach((s) => {
        const clone = outDoc.createElement('style');
        clone.textContent = s.textContent || '';
        outDoc.head.appendChild(clone);
      });
    }

    for (const node of [...parsed.body.childNodes]) {
      outDoc.body.appendChild(outDoc.importNode(node, true));
    }

    return {
      ok: true,
      reason: '',
      title: extractedTitle,
      html: '<!DOCTYPE html>\n' + outDoc.documentElement.outerHTML,
    };
  }

  function injectBridge(cleanHtml, virtualUrl, tabId) {
    const safeUrl = JSON.stringify(virtualUrl);
    const safeTab = JSON.stringify(tabId);
    const bridgeCode = `(() => {
  const VIRTUAL_URL = ${safeUrl};
  const TAB_ID = ${safeTab};
  const post = (payload) => { try { window.parent.postMessage({ ...payload, tabId: TAB_ID }, '*'); } catch {} };

  const resolveUrl = (raw) => {
    try { return new URL(raw, VIRTUAL_URL).href; } catch { return VIRTUAL_URL; }
  };

  const sendTitle = () => post({ type: 'jimmyweb:title', title: (document.title || '').trim() });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sendTitle);
  else sendTitle();

  // Handle built-in retry / back buttons on error cards
  document.addEventListener('click', (e) => {
    const actEl = e.target && e.target.closest ? e.target.closest('[data-jimmy-action]') : null;
    if (!actEl) return;
    e.preventDefault();
    e.stopPropagation();
    const act = actEl.getAttribute('data-jimmy-action');
    if (act === 'retry') post({ type: 'jimmyweb:retry', url: VIRTUAL_URL });
    if (act === 'back') post({ type: 'jimmyweb:back' });
  }, true);

  // Intercept all link clicks (links use data-jimmy-href so iframe can NEVER navigate to a real website)
  function getLinkRaw(a) {
    return (a.getAttribute('data-jimmy-href') || a.getAttribute('href') || '').trim();
  }
  function handleLink(e, forceNewTab) {
    const a = e.target && e.target.closest ? e.target.closest('a[data-jimmy-href], a[href]') : null;
    if (!a) return;
    const raw = getLinkRaw(a);
    if (!raw || raw === '#' || /^(?:javascript:|undefined$|null$)/i.test(raw)) {
      e.preventDefault();
      return;
    }
    if (raw.startsWith('#')) {
      const target = document.getElementById(raw.slice(1));
      if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); }
      else e.preventDefault();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const resolved = raw.startsWith('mailto:')
      ? 'https://jimmymail.com/compose?to=' + encodeURIComponent(raw.slice(7))
      : resolveUrl(raw);
    const linkText = (a.innerText || a.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 140);
    const newTab = Boolean(forceNewTab || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1);
    post({ type: 'jimmyweb:nav', url: resolved, linkText, newTab });
  }
  document.addEventListener('click', (e) => handleLink(e, false), true);
  document.addEventListener('auxclick', (e) => { if (e.button === 1) handleLink(e, true); }, true);

  // Hover URL preview
  document.addEventListener('mouseover', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[data-jimmy-href], a[href]') : null;
    if (!a) return;
    const raw = getLinkRaw(a);
    if (!raw || raw.startsWith('#') || /^(?:javascript:|undefined$|null$)/i.test(raw)) return;
    const preview = raw.startsWith('mailto:') ? raw : resolveUrl(raw);
    post({ type: 'jimmyweb:hover', url: preview });
  }, true);
  document.addEventListener('mouseout', (e) => {
    if (e.target && e.target.closest && e.target.closest('a[data-jimmy-href], a[href]')) {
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
    const rawAction = (form.getAttribute('data-jimmy-form-action') || form.getAttribute('action') || '').trim();
    let resolved = resolveUrl(rawAction && rawAction !== '#' ? rawAction : VIRTUAL_URL);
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
})();`;

    // Parse with DOMParser -> neutralize all real navigation targets + inject strict CSP + real DOM <script>
    const doc = new DOMParser().parseFromString(cleanHtml, 'text/html');

    // Block all external network loads from generated pages (pure LLM web, zero real-site fetches)
    const cspMeta = doc.createElement('meta');
    cspMeta.setAttribute('http-equiv', 'Content-Security-Policy');
    cspMeta.setAttribute(
      'content',
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:;"
    );
    doc.head.prepend(cspMeta);

    // Rewrite every link & form so the iframe can NEVER navigate to a real website even on middle-click or fallback
    doc.querySelectorAll('a[href]').forEach((a) => {
      const raw = (a.getAttribute('href') || '').trim();
      a.removeAttribute('target');
      a.removeAttribute('rel');
      if (raw && !raw.startsWith('#')) {
        a.setAttribute('data-jimmy-href', raw);
        a.setAttribute('href', '#');
      }
    });
    doc.querySelectorAll('form').forEach((form) => {
      const raw = (form.getAttribute('action') || '').trim();
      form.removeAttribute('target');
      if (raw && raw !== '#') form.setAttribute('data-jimmy-form-action', raw);
      form.setAttribute('action', '#');
    });
    doc.querySelectorAll('[formaction]').forEach((el) => {
      el.removeAttribute('formaction');
      el.removeAttribute('formtarget');
    });

    const scriptEl = doc.createElement('script');
    scriptEl.textContent = bridgeCode;
    doc.body.appendChild(scriptEl);
    return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
  }

  function buildErrorPage(url, errMsg, isCors) {
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const corsGuide = isCors
      ? `
      <div class="card">
        <h3>Why did this happen? (Browser CORS)</h3>
        <p><code>https://chatjimmy.ai/api/chat</code> does not send an <code>Access-Control-Allow-Origin</code> header for direct browser requests from <code>${esc(location.origin)}</code>.</p>
        <p>Open <strong>⚙ Settings</strong> and click <strong>Reset Defaults</strong> to use the built-in Cloudflare Worker relay, or run <code>node server.mjs</code> locally.</p>
      </div>`
      : '';
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><title>Could not generate page</title>
<style>
  body { margin: 0; padding: 48px 20px; background: #0f1115; color: #eef1f7; font: 14px/1.6 system-ui, sans-serif; }
  .wrap { max-width: 660px; margin: 0 auto; }
  h1 { margin: 0 0 8px; font-size: 23px; color: #ff7a18; }
  .err { background: #1c1416; border: 1px solid #59262a; color: #ffb4ab; padding: 12px 14px; border-radius: 10px; font-family: ui-monospace, monospace; font-size: 12.5px; margin: 16px 0; overflow-wrap: anywhere; }
  .card { background: #161920; border: 1px solid #2a2f3d; border-radius: 12px; padding: 16px 20px; margin-top: 16px; }
  .card h3 { margin: 0 0 8px; font-size: 14px; color: #fff; }
  code { background: #0b0d11; padding: 2px 6px; border-radius: 5px; color: #ffd166; font-size: 12px; }
  .actions { display: flex; gap: 10px; margin-top: 18px; }
  .btn { padding: 9px 16px; border-radius: 8px; border: 1px solid #2a2f3d; background: #1e222c; color: #eef1f7; font: 600 13px/1 system-ui, sans-serif; cursor: pointer; }
  .btn.primary { background: #ff7a18; border-color: #ff7a18; color: #111; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>⚡ Page generation hiccup</h1>
    <p>Target URL: <code>${esc(url)}</code><br/>Endpoint: <code>${esc(settings.endpoint)}</code></p>
    <div class="err">${esc(errMsg)}</div>
    ${corsGuide}
    <div class="actions">
      <button type="button" class="btn primary" data-jimmy-action="retry">↻ Regenerate Page</button>
      <button type="button" class="btn" data-jimmy-action="back">← Go Back</button>
    </div>
  </div>
</body>
</html>`;
  }

  // --- ChatJimmy Streaming Client with Auto-Retry on Degenerate / "unknown." Outputs ---
  async function requestJimmyOnce({ url, linkText, referrerUrl, method, formData, signal, onChunk, attempt }) {
    const useBuiltInTheme = !(settings.customPrompt && settings.customPrompt.trim());
    const sysPrompt = buildSystemPrompt(settings.vibe, settings.customPrompt);
    const parts = [`Generate the semantic HTML page content for URL: ${url}`];
    if (settings.passContext && referrerUrl && referrerUrl !== 'jimmy://home') {
      parts.push(`Referrer URL: ${referrerUrl}`);
    }
    if (settings.passContext && linkText) {
      parts.push(`Clicked link / trigger: ${linkText}`);
    }
    if (method === 'POST' && formData && Object.keys(formData).length > 0) {
      parts.push(`User just submitted a POST form with data: ${JSON.stringify(formData)}. Reflect this submission on the resulting page!`);
    }
    if (attempt > 1) {
      parts.push(
        'IMPORTANT RETRY: Your previous attempt was empty, said "unknown", or repeated the same item. Output a FULL, vivid, well-structured HTML page with <title>, <header class="site-header">, <div class="page-shell">, and 12+ completely distinct items and links.'
      );
    }

    const baseTopK = clampTopK(settings.topK);
    const topK = attempt > 1 ? Math.max(4, Math.min(MAX_TOPK, baseTopK === 8 ? 6 : 8)) : baseTopK;

    const t0 = performance.now();
    const res = await fetch(settings.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: parts.join('\n') }],
        chatOptions: {
          selectedModel: settings.model || 'llama3.1-8B',
          systemPrompt: sysPrompt,
          topK,
        },
        attachment: null,
      }),
      signal,
    });

    if (!res.ok) {
      const bodyTxt = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${res.statusText}${bodyTxt ? ': ' + bodyTxt.slice(0, 180) : ''}`);
    }

    let raw = '';
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        raw += decoder.decode(value, { stream: true });
        if (onChunk) onChunk(raw.length, attempt);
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

    const processed = processGeneratedHtml(raw, url, settings.vibe, useBuiltInTheme);
    return { ...processed, stats, wallMs };
  }

  async function generatePageWithJimmy(params) {
    let lastReason = 'Model returned an unusable page';
    for (let attempt = 1; attempt <= 2; attempt++) {
      const result = await requestJimmyOnce({ ...params, attempt });
      if (result.ok) {
        return { html: result.html, title: result.title, stats: result.stats, wallMs: result.wallMs, attempts: attempt };
      }
      lastReason = result.reason || lastReason;
      if (params.signal && params.signal.aborted) break;
      if (params.onRetry) params.onRetry(attempt + 1, lastReason);
    }
    throw new Error(`ChatJimmy returned broken output after 2 tries (${lastReason}). Click Regenerate to try again.`);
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
  const elLoadingPill = document.getElementById('loading-pill');
  const elLoadingText = document.getElementById('loading-text');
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

  function setLoadingOverlay(show, text) {
    if (!elLoadingPill) return;
    elLoadingPill.hidden = !show;
    if (show && elLoadingText) elLoadingText.textContent = text || 'Generating page…';
  }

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
      setLoadingOverlay(true, `Generating ${shortHost(url)}…`);
    }

    try {
      const result = await generatePageWithJimmy({
        url,
        linkText: opts.linkText || '',
        referrerUrl,
        method: opts.method || 'GET',
        formData: opts.formData || null,
        signal: ac.signal,
        onChunk: (bytes, attempt) => {
          if (tab.id === activeTabId) {
            const prefix = attempt > 1 ? '↻ ' : '⚡ ';
            elSpeedPill.textContent = `${prefix}${(bytes / 1024).toFixed(1)} KB…`;
          }
        },
        onRetry: () => {
          if (tab.id === activeTabId) {
            elSpeedPill.textContent = '↻ retrying…';
            setLoadingOverlay(true, `Clean retry for ${shortHost(url)}…`);
          }
        },
      });

      if (ac.signal.aborted) return;
      entry.html = result.html;
      entry.title = result.title || entry.title;
      entry.stats = result.stats;
      entry.wallMs = result.wallMs;
      entry.cached = false;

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
      setLoadingOverlay(false);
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
          Open <strong>Settings</strong> and click <strong>Reset Defaults</strong> to use the built-in Cloudflare Worker relay, or run <code>node server.mjs</code> locally.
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
      setLoadingOverlay(false);
      renderHomeView();
      return;
    }

    if (cur?.loading && !entry.html) {
      setLoadingOverlay(true, `Generating ${shortHost(entry.url)}…`);
    } else {
      setLoadingOverlay(false);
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

  function goBack(tab) {
    if (!tab || tab.index <= 0) return;
    tab.index--;
    const e = currentEntry(tab);
    if (e && e.html) e.cached = true;
    renderChrome();
    renderViewport();
  }

  function goForward(tab) {
    if (!tab || tab.index >= tab.history.length - 1) return;
    tab.index++;
    const e = currentEntry(tab);
    if (e && e.html) e.cached = true;
    renderChrome();
    renderViewport();
  }

  // --- Toolbar Events ---
  elBtnNewTab.onclick = () => createTab('jimmy://home', true);
  elBtnHome.onclick = () => navigate(activeTabId, 'jimmy://home');
  elBtnBack.onclick = () => goBack(currentTab());
  elBtnFwd.onclick = () => goForward(currentTab());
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
    elSetTopK.value = String(clampTopK(settings.topK));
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
    settings.topK = clampTopK(elSetTopK.value);
    elSetTopK.value = String(settings.topK);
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
      elSetStatus.textContent = `Failed: ${err.message}`;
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

    if (msg.type === 'jimmyweb:retry') {
      const sourceTab = getTab(msg.tabId) || currentTab();
      const entry = currentEntry(sourceTab);
      if (sourceTab && (msg.url || entry?.url)) {
        navigate(sourceTab.id, msg.url || entry.url, { replace: true });
      }
      return;
    }

    if (msg.type === 'jimmyweb:back') {
      goBack(getTab(msg.tabId) || currentTab());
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
