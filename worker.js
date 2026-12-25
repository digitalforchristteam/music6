// Small server: contact email, YouTube feed, security headers.
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', ...h } });
const config = async (env, origin) => (await env.ASSETS.fetch(new Request(origin + '/_config.json'))).json();

async function contact(req, env, origin) {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (req.headers.get('origin') !== origin) return json({ error: 'Not allowed' }, 403);
  const form = await req.formData().catch(() => null);
  if (!form) return json({ error: 'Invalid request' }, 400);
  const d = Object.fromEntries([...form].filter(([k, v]) => typeof v === 'string'));
  if (d._honey) return json({ ok: true });
  const get = (k, n) => String(d[k] || '').trim().slice(0, n);
  const f = { Category: get('category', 80), Name: get('name', 100), Email: get('email', 150), Company: get('company', 120), Role: get('role', 100), Country: get('country', 80), Subject: get('subject', 150), Message: get('message', 5000) };
  if (!f.Name || !f.Subject || !f.Message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.Email) || !d.consent) return json({ error: 'Please complete the required fields.' }, 400);
  // Attachments: audio, video and images only, up to 3 files and 20 MB in total.
  const files = form.getAll('files').filter(x => typeof x !== 'string' && x.size);
  const okName = /\.(mp3|wav|m4a|aac|flac|ogg|aiff?|midi?|mp4|mov|m4v|webm|jpe?g|png|gif|webp|heic)$/i;
  if (files.length > 3 || files.reduce((n, x) => n + x.size, 0) > 20 * 1048576 || files.some(x => !(/^(audio|video|image)\//.test(x.type) || okName.test(x.name)))) return json({ error: 'Please attach up to 3 audio, video or image files, 20 MB in total.' }, 400);
  if (env.DB) try { await dbReady(env); await env.DB.prepare('INSERT INTO messages (at, category, name, email, subject, message, company, role, country, files) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(Date.now(), f.Category, f.Name, f.Email, f.Subject, f.Message, f.Company, f.Role, f.Country, files.length).run(); } catch (e) { console.error(e); }
  if (!env.RESEND_API_KEY) return json({ fallback: true }); // the message is saved above; the browser then sends the email through FormSubmit
  const b64 = async x => { const u = new Uint8Array(await x.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const attachments = await Promise.all(files.map(async x => ({ filename: String(x.name || 'file').replace(/[^\w. -]/g, '_').slice(0, 100), content: await b64(x) })));
  if (env.TURNSTILE_SECRET_KEY) {
    const body = new FormData();
    body.append('secret', env.TURNSTILE_SECRET_KEY);
    body.append('response', d['cf-turnstile-response'] || '');
    const v = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body })).json();
    if (!v.success) return json({ error: 'Spam check failed. Please try again.' }, 400);
  }
  const { email } = await config(env, origin);
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.FROM_EMAIL || 'Website enquiry <onboarding@resend.dev>', to: [email], reply_to: f.Email,
      subject: `[${f.Category}] ${f.Subject}`.replace(/[\r\n]/g, ' '),
      ...(attachments.length ? { attachments } : {}),
      text: Object.entries(f).map(([k, v]) => `${k}: ${v || '-'}`).join('\n\n') + '\n\nConsent to be contacted: yes'
    })
  });
  return r.ok ? json({ ok: true }) : json({ error: 'The message could not be sent.' }, 502);
}

let memo = { at: 0, key: '', videos: [] };
const channelId = y => (String(y.channel || '').match(/UC[\w-]{22}/) || [])[0];
function parseVideos(html, have = []) {
  const out = [...have];
  for (const m of html.matchAll(/"videoRenderer":\{"videoId":"([\w-]{11})"[\s\S]{0,1500}?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/g)) {
    if (out.some(v => v.id === m[1])) continue;
    try { out.push({ id: m[1], title: JSON.parse('"' + m[2] + '"') }); } catch {}
  }
  return out;
}
async function youtube(env, origin) {
  const { youtube: y = {} } = await config(env, origin);
  const hidden = String(y.hiddenIds || '').split(/[\s,]+/).filter(Boolean);
  const key = [y.channel, !!env.YOUTUBE_API_KEY].join('|');
  if (memo.key !== key || Date.now() - memo.at > 900e3) {
    let videos = [];
    try {
      if (env.YOUTUBE_API_KEY && y.channel) {
        // Full channel history (up to 200 videos) when an API key exists.
        const api = 'https://www.googleapis.com/youtube/v3/';
        const get = async u => (await fetch(u + '&key=' + env.YOUTUBE_API_KEY, { cf: { cacheTtl: 900, cacheEverything: true } })).json();
        let id = channelId(y);
        if (!id) id = (await get(`${api}channels?part=id&forHandle=${encodeURIComponent((y.channel.match(/@[\w.-]+/) || [y.channel])[0])}`)).items?.[0]?.id;
        let page = '';
        for (let n = 0; id && n < 4; n++) {
          const list = await get(`${api}playlistItems?part=snippet,status&maxResults=50&playlistId=UU${id.slice(2)}${page}`);
          (list.items || []).filter(i => i.status?.privacyStatus === 'public').forEach(i => videos.push({ id: i.snippet.resourceId.videoId, title: i.snippet.title }));
          if (!list.nextPageToken) break;
          page = '&pageToken=' + list.nextPageToken;
        }
      }
      if (!videos.length && channelId(y)) {
        // No key needed: the channel's public Videos page lists about 30 of the newest videos.
        const r = await fetch(`https://www.youtube.com/channel/${channelId(y)}/videos?hl=en`, { headers: { 'accept-language': 'en', cookie: 'CONSENT=YES+1; SOCS=CAI' }, cf: { cacheTtl: 900, cacheEverything: true } });
        if (r.ok) videos = parseVideos(await r.text(), videos);
      }
      const wantTitle = String(y.featuredTitle || '').trim().toLowerCase();
      if (wantTitle && channelId(y) && videos.filter(v => v.title.toLowerCase().includes(wantTitle)).length < (y.featuredCount || 8)) {
        // Older matching videos: search the channel for the featured title so the grid can fill with real matches only.
        const r = await fetch(`https://www.youtube.com/channel/${channelId(y)}/search?query=${encodeURIComponent(y.featuredTitle)}&hl=en`, { headers: { 'accept-language': 'en', cookie: 'CONSENT=YES+1; SOCS=CAI' }, cf: { cacheTtl: 900, cacheEverything: true } });
        if (r.ok) videos = parseVideos(await r.text(), videos);
      }
      if (videos.length < 15 && channelId(y)) {
        // No key needed: YouTube's public channel feed lists the latest 15 videos.
        const r = await fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + channelId(y), { cf: { cacheTtl: 900, cacheEverything: true } });
        if (r.ok) videos = [...videos, ...(await r.text()).split('<entry>').slice(1).map(e => ({ id: (e.match(/<yt:videoId>([\w-]{11})</) || [])[1], title: decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1]) }))
          .filter(v => v.id && v.title && !videos.some(o => o.id === v.id))];
      }
    } catch (e) { console.error(e); }
    if (videos.length) memo = { at: Date.now(), key, videos };
  }
  const shown = memo.videos.filter(v => !hidden.includes(v.id));
  const want = String(y.featuredTitle || '').trim().toLowerCase();
  const count = y.featuredCount || 8;
  let featured = want ? shown.filter(v => v.title.toLowerCase().includes(want)).slice(0, count) : [];
  // Keep the 4 x 2 grid full: if fewer videos match, top up with the newest other videos from the channel.
  if (want && featured.length < count && y.padFeatured === true) featured = [...featured, ...shown.filter(v => !featured.includes(v)).slice(0, count - featured.length)];
  return json({ configured: !!shown.length, videos: shown, featured }, 200, { 'cache-control': 'public, max-age=900, stale-while-revalidate=1800' });
}

// Latest articles from the Substack feed, cached for an hour.
let news = { at: 0, key: '', posts: [] };
const decode = t => String(t || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { const code = parseInt(n, x ? 16 : 10); return code <= 0x10ffff ? String.fromCodePoint(code) : m; })
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
export function parseFeed(xml) {
  return (xml.match(/<item>[\s\S]*?<\/item>/g) || []).map(item => {
    const tag = n => decode((item.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`)) || [])[1]);
    const yt = (item.match(/(?:youtube(?:-nocookie)?\.com\/embed\/|youtu\.be\/|youtube\.com\/watch\?v=)([\w-]{11})/) || [])[1];
    const image = decode((item.match(/<enclosure[^>]*url="([^"]+)"[^>]*type="image/) || item.match(/<img[^>]*src="([^"]+)"/) || [])[1]) || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : '');
    return { title: tag('title'), link: tag('link'), date: tag('pubDate'), summary: tag('description').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 220), image: /^https:\/\//.test(image) ? image : '' };
  }).filter(p => p.title && /^https:\/\//.test(p.link));
}
async function latestNews(env, origin) {
  const { substack } = await config(env, origin);
  if (!substack) return json({ posts: [] });
  if (news.key !== substack || Date.now() - news.at > 900e3) {
    const r = await fetch(substack + '/feed', { headers: { 'user-agent': 'Mozilla/5.0 (compatible; website news reader)', accept: 'application/rss+xml, application/xml' }, cf: { cacheTtl: 900, cacheEverything: true } });
    if (!r.ok) return json({ posts: news.posts, error: 'Feed returned ' + r.status });
    news = { at: Date.now(), key: substack, posts: parseFeed(await r.text()).slice(0, 9) };
  }
  return json({ posts: news.posts }, 200, { 'cache-control': 'public, max-age=900, stale-while-revalidate=1800' });
}

// Private song pages: /private/<song-name>/<secret>. Anything wrong looks exactly like a missing page.
const sha256 = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const notYet = d => d && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date().toISOString().slice(0, 10) > d; // true once the date has passed
const hush = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow, noarchive', 'referrer-policy': 'origin', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' };
async function missing(env, origin) {
  const r = await env.ASSETS.fetch(new Request(origin + '/404.html'));
  return new Response(await r.text(), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', ...hush } });
}
async function privatePage(req, env, u) {
  const [, , slug = '', token = '', extra = ''] = u.pathname.split('/');
  if (!/^[a-z0-9-]{1,80}$/.test(slug) || !/^[A-Za-z0-9_-]{16,64}$/.test(token) || (extra && extra !== 'audio') || u.pathname.split('/').length > 5) return missing(env, u.origin);
  const all = await (await env.ASSETS.fetch(new Request(u.origin + '/_private.json'))).json();
  const song = all.find(s => s.slug === slug);
  const hash = await sha256(token);
  const link = song && song.links.find(l => same(l.hash, hash));
  if (!song || !link || notYet(song.expires) || notYet(link.expires)) return missing(env, u.origin);
  if (extra === 'audio') {
    if (!song.audio) return missing(env, u.origin);
    const headers = new Headers(); for (const h of ['range', 'if-range']) if (req.headers.get(h)) headers.set(h, req.headers.get(h));
    const a = await env.ASSETS.fetch(new Request(u.origin + '/_private/' + song.audio, { headers }));
    const h = new Headers(a.headers); for (const [k, v] of Object.entries(hush)) h.set(k, v);
    return new Response(a.body, { status: a.status, headers: h });
  }
  const tpl = await (await env.ASSETS.fetch(new Request(u.origin + '/_private.html'))).text();
  const html = tpl.replace('<!--PRIVATE-->', () => song.html.replaceAll('__ASRC__', `/private/${slug}/${token}/audio`)).replaceAll('__ORIGIN__', u.origin);
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', ...hush } });
}


// ---- Admin sign-in (ID and password in a D1 database) ----
const SEED = { id: 'judefication', salt: '133e6753a764550239e9dd0875973316', hash: 'd270210ca98af48d87450f6dcebef9579d556ebe0ca03f566c9c0630ae27406e' }; // only a salted fingerprint of the starting password is stored, never the password
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = s => Uint8Array.from(s.match(/../g) || [], x => parseInt(x, 16));
let ready;
function dbReady(env) {
  return ready ||= (async () => {
    await env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS admin (id TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, exp INTEGER NOT NULL)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS attempts (ip TEXT NOT NULL, at INTEGER NOT NULL)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, category TEXT, name TEXT, email TEXT, subject TEXT, message TEXT, company TEXT, role TEXT, country TEXT, files INTEGER)')
    ]);
    if (!(await env.DB.prepare('SELECT 1 FROM admin LIMIT 1').first())) await env.DB.prepare('INSERT INTO admin (id, salt, hash) VALUES (?, ?, ?)').bind(SEED.id, SEED.salt, SEED.hash).run();
  })().catch(e => { ready = null; throw e; });
}
async function fingerprint(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: 100000 }, key, 256));
}
const cookie = (v, age) => `jc_admin=${v}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${age}`;
async function session(req, env) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|; )jc_admin=([A-Za-z0-9_-]{30,80})/);
  if (!m) return null;
  const row = await env.DB.prepare('SELECT exp FROM sessions WHERE h = ?').bind(await sha256(m[1])).first();
  return row && row.exp > Date.now() ? await env.DB.prepare('SELECT id FROM admin LIMIT 1').first() : null;
}
async function github(env) {
  const s = Object.fromEntries(((await env.DB.prepare('SELECT k, v FROM settings').all()).results || []).map(r => [r.k, r.v]));
  const token = env.GITHUB_TOKEN || s.token, repo = env.GITHUB_REPO || s.repo;
  return { token, repo, branch: env.GITHUB_BRANCH || s.branch || 'main' };
}
async function admin(req, env, u) {
  if (!env.DB) return json({ error: 'The database is not connected yet.' }, 503);
  const no = { 'cache-control': 'no-store' };
  await dbReady(env);
  const path = u.pathname.replace('/api/admin/', '');
  if (req.method !== 'GET' && (req.headers.get('x-requested-with') !== 'admin' || (req.headers.get('origin') && req.headers.get('origin') !== u.origin))) return json({ error: 'Not allowed.' }, 403, no);
  if (path === 'login' && req.method === 'POST') {
    const ip = req.headers.get('cf-connecting-ip') || 'x', since = Date.now() - 15 * 60e3;
    await env.DB.prepare('DELETE FROM attempts WHERE at < ?').bind(since).run();
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM attempts WHERE ip = ?').bind(ip).first()).n;
    if (n >= 6) return json({ error: 'Too many tries. Please wait 15 minutes and try again.' }, 429, no);
    const d = await req.json().catch(() => ({}));
    const row = await env.DB.prepare('SELECT * FROM admin WHERE id = ?').bind(String(d.id || '').trim().toLowerCase().slice(0, 60)).first();
    const calc = await fingerprint(String(d.password || '').slice(0, 200), row ? row.salt : SEED.salt);
    if (!row || !same(calc, row.hash)) { await env.DB.prepare('INSERT INTO attempts (ip, at) VALUES (?, ?)').bind(ip, Date.now()).run(); return json({ error: 'That ID or password is not right.' }, 401, no); }
    const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' })[c]);
    await env.DB.prepare('DELETE FROM sessions WHERE exp < ?').bind(Date.now()).run();
    await env.DB.prepare('INSERT INTO sessions (h, exp) VALUES (?, ?)').bind(await sha256(token), Date.now() + 7 * 864e5).run();
    return json({ ok: true }, 200, { ...no, 'set-cookie': cookie(token, 7 * 86400) });
  }
  const me = await session(req, env);
  if (!me) return json({ error: 'Please sign in.' }, 401, no);
  if (path === 'me') { const g = await github(env); return json({ ok: true, id: me.id, github: { connected: !!(g.token && g.repo), repo: g.repo || '', branch: g.branch } }, 200, no); }
  if (path === 'logout') { await env.DB.prepare('DELETE FROM sessions').run(); return json({ ok: true }, 200, { ...no, 'set-cookie': cookie('', 0) }); }
  if (path === 'password' && req.method === 'POST') {
    const d = await req.json().catch(() => ({})), row = await env.DB.prepare('SELECT * FROM admin LIMIT 1').first();
    if (!same(await fingerprint(String(d.current || ''), row.salt), row.hash)) return json({ error: 'Your current password is not right.' }, 400, no);
    if (String(d.next || '').length < 10) return json({ error: 'Please choose at least 10 characters.' }, 400, no);
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    await env.DB.prepare('UPDATE admin SET salt = ?, hash = ? WHERE id = ?').bind(salt, await fingerprint(String(d.next), salt), row.id).run();
    await env.DB.prepare('DELETE FROM sessions').run();
    return json({ ok: true }, 200, { ...no, 'set-cookie': cookie('', 0) });
  }
  if (path === 'github' && req.method === 'POST') {
    const d = await req.json().catch(() => ({})), repo = String(d.repo || '').trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$|\.git$/g, ''), branch = String(d.branch || 'main').trim(), token = String(d.token || '').trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) return json({ error: 'Please enter the repository as name/repository and paste the token.' }, 400, no);
    const t = await fetch(`https://api.github.com/repos/${repo}/contents/content.json?ref=${encodeURIComponent(branch)}`, { headers: { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json', 'user-agent': 'jc-admin' } });
    if (!t.ok) return json({ error: t.status === 401 ? 'GitHub did not accept that token.' : 'GitHub could not find content.json in that repository and branch. Check the name and the token permissions.' }, 400, no);
    for (const [k, v] of [['repo', repo], ['branch', branch], ['token', token]]) await env.DB.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run();
    return json({ ok: true }, 200, no);
  }
  if (path.startsWith('gh/')) {
    const g = await github(env);
    if (!g.token || !g.repo) return json({ error: 'GitHub is not connected yet.' }, 409, no);
    const file = path.slice(3);
    if (!/^[\w.-]{1,120}$/.test(file) || !['GET', 'PUT'].includes(req.method)) return json({ error: 'Not allowed.' }, 400, no);
    const r = await fetch(`https://api.github.com/repos/${g.repo}/contents/${file}${req.method === 'GET' ? '?ref=' + encodeURIComponent(g.branch) : ''}`, { method: req.method, headers: { authorization: 'Bearer ' + g.token, accept: 'application/vnd.github+json', 'user-agent': 'jc-admin', 'content-type': 'application/json' }, body: req.method === 'PUT' ? await req.text() : undefined });
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', ...no } });
  }
  if (path === 'messages') {
    if (req.method === 'DELETE') { await env.DB.prepare('DELETE FROM messages WHERE id = ?').bind(+u.searchParams.get('id') || 0).run(); return json({ ok: true }, 200, no); }
    return json({ messages: (await env.DB.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 200').all()).results || [] }, 200, no);
  }
  return json({ error: 'Not found.' }, 404, no);
}

const moved = { '/songs': '/music', '/about': '/story', '/collaborate': '/collab', '/links': '/news' };

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    try {
      if (u.pathname === '/api/contact') return await contact(req, env, u.origin);
      if (u.pathname.startsWith('/api/admin/')) return await admin(req, env, u);
      // Fresh content: feeds are re-read every 15 minutes and shared across all visitors from Cloudflare's cache.
      if (req.method === 'GET' && (u.pathname === '/api/youtube' || u.pathname === '/api/news')) {
        const key = new Request(u.origin + u.pathname), hit = await caches.default.match(key);
        if (hit) return hit;
        const r = u.pathname === '/api/youtube' ? await youtube(env, u.origin) : await latestNews(env, u.origin).catch(() => json({ posts: news.posts, error: 'Feed unavailable' }));
        if (r.ok) ctx.waitUntil(caches.default.put(key, r.clone()));
        return r;
      }
    } catch (e) {
      console.error(e);
      return json({ error: 'Something went wrong.' }, 500);
    }
    if (u.pathname === '/private' || u.pathname.startsWith('/private/')) return await privatePage(req, env, u).catch(() => missing(env, u.origin));
    if (u.pathname.startsWith('/_')) return missing(env, u.origin); // internal files are never public
    const to = moved[u.pathname.replace(/\/$/, '')];
    if (to) return Response.redirect(u.origin + to + u.search, 301);
    let res = await env.ASSETS.fetch(req);
    const type = res.headers.get('content-type') || '';
    const h = new Headers(res.headers);
    h.set('x-content-type-options', 'nosniff');
    h.set('referrer-policy', 'strict-origin-when-cross-origin');
    h.set('x-frame-options', 'DENY');
    h.set('strict-transport-security', 'max-age=31536000');
    // Browser caching: fingerprinted code and fonts for a year, pictures and video for a week, pages for a minute.
    if (/\.[0-9a-f]{8}\.(css|js)$/.test(u.pathname) || /\.woff2$/.test(u.pathname) || /\/upload-/.test(u.pathname)) h.set('cache-control', 'public, max-age=31536000, immutable');
    else if (/\.(webp|png|jpe?g|ico|mp4)$/.test(u.pathname)) h.set('cache-control', 'public, max-age=604800, stale-while-revalidate=86400');
    else if (/html/.test(type)) h.set('cache-control', 'public, max-age=60, stale-while-revalidate=600');
    let body = res.body;
    if (/html|xml|text\/plain/.test(type) && res.status !== 304 && req.method !== 'HEAD') {
      body = (await res.text()).replaceAll('__ORIGIN__', u.origin);
      h.delete('content-length'); h.delete('etag');
    }
    return new Response(body, { status: res.status, headers: h });
  }
};
