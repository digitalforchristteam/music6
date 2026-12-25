// Turns content.json into the finished website in ./dist. Cloudflare runs this automatically.
const fs = require('fs');
const SRC = '.'; // everything sits side by side in this one folder
const c = JSON.parse(fs.readFileSync(`${SRC}/content.json`, 'utf8'));
const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);

// Stylesheet and script get a fingerprint in their name, so browsers keep them for a year and still pick up every update.
const crypto = require('crypto');
const minCss = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};,])\s*/g, '$1').replace(/;}/g, '}').replace(/([{;])\s+/g, '$1').trim();
const fp = (f, fn) => { const t = fn(fs.readFileSync(`${SRC}/${f}`, 'utf8')); const [n, e] = f.split('.'); return [`${n}.${crypto.createHash('md5').update(t).digest('hex').slice(0, 8)}.${e}`, t]; };
const [CSS, cssText] = fp('styles.css', minCss), [JS, jsText] = fp('app.js', t => t);

const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const paras = t => String(t || '').split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const url = c.siteUrl ? c.siteUrl.replace(/\/+$/, '') : '__ORIGIN__';
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';
const slug = s => String(s).toLowerCase().replace(/&/g, 'n').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const songs = (c.songs || []).filter(s => !s.hidden && s.title);

const ytId = u => (String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1] || (/^[\w-]{11}$/.test(u) ? u : '');
const spotify = u => { const m = String(u || '').match(/open\.spotify\.com\/(?:intl-\w+\/)?(?:embed\/)?(track|album|playlist|artist|episode)\/(\w+)/); return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : ''; };

// Deterministic waveform artwork for songs without a cover
function wave(seed, n = 36) {
  let h = 7; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) % 100003;
  let bars = '';
  for (let i = 0; i < n; i++) {
    h = (h * 137 + 29) % 100003;
    const v = 10 + (h % 70) * Math.sin(Math.PI * (i + 1) / (n + 1));
    bars += `<rect x="${i * 10}" y="${50 - v / 2}" width="5" height="${v}" rx="2.5"/>`;
  }
  return `<svg class="wave" viewBox="0 0 ${n * 10} 100" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
}

const names = { youtube: 'YouTube', spotify: 'Spotify', instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', substack: 'Substack', linkedin: 'LinkedIn' };
const icons = {"_credit":"Brand icons: Font Awesome Free (fontawesome.com), CC BY 4.0. Logos are trademarks of their owners.","youtube":{"w":576,"h":512,"d":"M549.7 124.1C543.5 100.4 524.9 81.8 501.4 75.5 458.9 64 288.1 64 288.1 64S117.3 64 74.7 75.5C51.2 81.8 32.7 100.4 26.4 124.1 15 167 15 256.4 15 256.4s0 89.4 11.4 132.3c6.3 23.6 24.8 41.5 48.3 47.8 42.6 11.5 213.4 11.5 213.4 11.5s170.8 0 213.4-11.5c23.5-6.3 42-24.2 48.3-47.8 11.4-42.9 11.4-132.3 11.4-132.3s0-89.4-11.4-132.3zM232.2 337.6l0-162.4 142.7 81.2-142.7 81.2z"},"spotify":{"w":512,"h":512,"d":"M256 8a248 248 0 1 0 0 496 248 248 0 1 0 0-496zM356.7 372.9c-4.2 0-6.8-1.3-10.7-3.6-62.4-37.6-135-39.2-206.7-24.5-3.9 1-9 2.6-11.9 2.6-9.7 0-15.8-7.7-15.8-15.8 0-10.3 6.1-15.2 13.6-16.8 81.9-18.1 165.6-16.5 237 26.2 6.1 3.9 9.7 7.4 9.7 16.5s-7.1 15.4-15.2 15.4zm26.9-65.6c-5.2 0-8.7-2.3-12.3-4.2-62.5-37-155.7-51.9-238.6-29.4-4.8 1.3-7.4 2.6-11.9 2.6-10.7 0-19.4-8.7-19.4-19.4s5.2-17.8 15.5-20.7c27.8-7.8 56.2-13.6 97.8-13.6 64.9 0 127.6 16.1 177 45.5 8.1 4.8 11.3 11 11.3 19.7-.1 10.8-8.5 19.5-19.4 19.5zm31-76.2c-5.2 0-8.4-1.3-12.9-3.9-71.2-42.5-198.5-52.7-280.9-29.7-3.6 1-8.1 2.6-12.9 2.6-13.2 0-23.3-10.3-23.3-23.6 0-13.6 8.4-21.3 17.4-23.9 35.2-10.3 74.6-15.2 117.5-15.2 73 0 149.5 15.2 205.4 47.8 7.8 4.5 12.9 10.7 12.9 22.6 0 13.6-11 23.3-23.2 23.3z"},"instagram":{"w":448,"h":512,"d":"M224.3 141a115 115 0 1 0 -.6 230 115 115 0 1 0 .6-230zm-.6 40.4a74.6 74.6 0 1 1 .6 149.2 74.6 74.6 0 1 1 -.6-149.2zm93.4-45.1a26.8 26.8 0 1 1 53.6 0 26.8 26.8 0 1 1 -53.6 0zm129.7 27.2c-1.7-35.9-9.9-67.7-36.2-93.9-26.2-26.2-58-34.4-93.9-36.2-37-2.1-147.9-2.1-184.9 0-35.8 1.7-67.6 9.9-93.9 36.1s-34.4 58-36.2 93.9c-2.1 37-2.1 147.9 0 184.9 1.7 35.9 9.9 67.7 36.2 93.9s58 34.4 93.9 36.2c37 2.1 147.9 2.1 184.9 0 35.9-1.7 67.7-9.9 93.9-36.2 26.2-26.2 34.4-58 36.2-93.9 2.1-37 2.1-147.8 0-184.8zM399 388c-7.8 19.6-22.9 34.7-42.6 42.6-29.5 11.7-99.5 9-132.1 9s-102.7 2.6-132.1-9c-19.6-7.8-34.7-22.9-42.6-42.6-11.7-29.5-9-99.5-9-132.1s-2.6-102.7 9-132.1c7.8-19.6 22.9-34.7 42.6-42.6 29.5-11.7 99.5-9 132.1-9s102.7-2.6 132.1 9c19.6 7.8 34.7 22.9 42.6 42.6 11.7 29.5 9 99.5 9 132.1s2.7 102.7-9 132.1z"},"tiktok":{"w":448,"h":512,"d":"M448.5 209.9c-44 .1-87-13.6-122.8-39.2l0 178.7c0 33.1-10.1 65.4-29 92.6s-45.6 48-76.6 59.6-64.8 13.5-96.9 5.3-60.9-25.9-82.7-50.8-35.3-56-39-88.9 2.9-66.1 18.6-95.2 40-52.7 69.6-67.7 62.9-20.5 95.7-16l0 89.9c-15-4.7-31.1-4.6-46 .4s-27.9 14.6-37 27.3-14 28.1-13.9 43.9 5.2 31 14.5 43.7 22.4 22.1 37.4 26.9 31.1 4.8 46-.1 28-14.4 37.2-27.1 14.2-28.1 14.2-43.8l0-349.4 88 0c-.1 7.4 .6 14.9 1.9 22.2 3.1 16.3 9.4 31.9 18.7 45.7s21.3 25.6 35.2 34.6c19.9 13.1 43.2 20.1 67 20.1l0 87.4z"},"facebook":{"w":512,"h":512,"d":"M512 256C512 114.6 397.4 0 256 0S0 114.6 0 256C0 376 82.7 476.8 194.2 504.5l0-170.3-52.8 0 0-78.2 52.8 0 0-33.7c0-87.1 39.4-127.5 125-127.5 16.2 0 44.2 3.2 55.7 6.4l0 70.8c-6-.6-16.5-1-29.6-1-42 0-58.2 15.9-58.2 57.2l0 27.8 83.6 0-14.4 78.2-69.3 0 0 175.9C413.8 494.8 512 386.9 512 256z"},"linkedin":{"w":448,"h":512,"d":"M416 32L31.9 32C14.3 32 0 46.5 0 64.3L0 447.7C0 465.5 14.3 480 31.9 480L416 480c17.6 0 32-14.5 32-32.3l0-383.4C448 46.5 433.6 32 416 32zM135.4 416l-66.4 0 0-213.8 66.5 0 0 213.8-.1 0zM102.2 96a38.5 38.5 0 1 1 0 77 38.5 38.5 0 1 1 0-77zM384.3 416l-66.4 0 0-104c0-24.8-.5-56.7-34.5-56.7-34.6 0-39.9 27-39.9 54.9l0 105.8-66.4 0 0-213.8 63.7 0 0 29.2 .9 0c8.9-16.8 30.6-34.5 62.9-34.5 67.2 0 79.7 44.3 79.7 101.9l0 117.2z"},"soundcloud":{"w":640,"h":512,"d":"M640.2 298.6c-1.3 23.1-11.5 44.8-28.4 60.5s-39.2 24.4-62.3 24.1l-218 0c-4.8 0-9.4-2-12.8-5.4s-5.3-8-5.3-12.8l0-234.8c-.2-4 .9-8 3.1-11.4s5.3-6.1 9-7.7c0 0 20.1-13.9 62.3-13.9 25.8 0 51.1 6.9 73.3 20.1 17.3 10.2 32.3 23.8 44.1 40.1s20 34.8 24.2 54.4c7.5-2.1 15.3-3.2 23.1-3.2 11.7-.1 23.3 2.2 34.2 6.7s20.5 11.3 28.7 19.7 14.6 18.3 18.9 29.3 6.3 22.6 5.9 34.3zm-354-153.5c.1-1 0-2-.3-2.9s-.8-1.8-1.5-2.6-1.5-1.3-2.4-1.7c-1.8-.8-4-.8-5.8 0-.9 .4-1.7 1-2.4 1.7s-1.2 1.6-1.5 2.6-.4 1.9-.3 2.9c-6 78.9-10.6 152.9 0 231.6 .2 1.7 1 3.3 2.3 4.5 2.6 2.4 6.8 2.4 9.4 0 1.3-1.2 2.1-2.8 2.3-4.5 11.3-79.4 6.6-152 0-231.6l.2 0zm-44 27.3c-.2-1.8-1.1-3.5-2.4-4.7s-3.1-1.9-5-1.9-3.6 .7-5 1.9-2.2 2.9-2.4 4.7c-7.9 67.9-7.9 136.5 0 204.4 .3 1.8 1.2 3.4 2.5 4.5s3.1 1.8 4.8 1.8 3.5-.6 4.8-1.8 2.2-2.8 2.5-4.5c8.8-67.8 8.8-136.5 .1-204.4l.1 0zm-44.3-6.9c-.2-1.8-1-3.4-2.3-4.6s-3-1.8-4.8-1.8-3.5 .7-4.8 1.8-2.1 2.8-2.3 4.6c-6.7 72-10.2 139.3 0 211.1 0 1.9 .7 3.7 2.1 5s3.1 2.1 5 2.1 3.7-.7 5-2.1 2.1-3.1 2.1-5c10.5-72.8 7.3-138.2 .1-211.1l-.1 0zm-44 20.6c0-1.9-.8-3.8-2.1-5.2s-3.2-2.1-5.2-2.1-3.8 .8-5.2 2.1-2.1 3.2-2.1 5.2c-8.1 63.3-8.1 127.5 0 190.8 .2 1.8 1 3.4 2.4 4.6s3.1 1.9 4.8 1.9 3.5-.7 4.8-1.9 2.2-2.8 2.4-4.6c8.8-63.3 8.9-127.5 .3-190.8l-.1 0zm-44.5 47.6c0-1.9-.8-3.8-2.1-5.1s-3.2-2.1-5.1-2.1-3.8 .8-5.1 2.1-2.1 3.2-2.1 5.1c-10.5 49.2-5.5 93.9 .4 143.6 .3 1.6 1.1 3.1 2.3 4.2s2.8 1.7 4.5 1.7 3.2-.6 4.5-1.7 2.1-2.5 2.3-4.2c6.6-50.4 11.6-94.1 .4-143.6zm-44.1-7.5c-.2-1.8-1.1-3.5-2.4-4.8s-3.2-1.9-5-1.9-3.6 .7-5 1.9-2.2 2.9-2.4 4.8c-9.3 50.2-6.2 94.4 .3 144.5 .7 7.6 13.6 7.5 14.4 0 7.2-50.9 10.5-93.8 .3-144.5l-.2 0zM20.7 250.8c-.2-1.8-1.1-3.5-2.4-4.8s-3.2-1.9-5-1.9-3.6 .7-5 1.9-2.3 2.9-2.4 4.8c-8.5 33.7-5.9 61.6 .6 95.4 .2 1.7 1 3.3 2.3 4.4s2.9 1.8 4.7 1.8 3.4-.6 4.7-1.8 2.1-2.7 2.3-4.4c7.5-34.5 11.2-61.8 .4-95.4l-.2 0z"},"bluesky":{"w":576,"h":512,"d":"M407.8 294.7c-3.3-.4-6.7-.8-10-1.3 3.4 .4 6.7 .9 10 1.3zM288 227.1C261.9 176.4 190.9 81.9 124.9 35.3 61.6-9.4 37.5-1.7 21.6 5.5 3.3 13.8 0 41.9 0 58.4S9.1 194 15 213.9c19.5 65.7 89.1 87.9 153.2 80.7 3.3-.5 6.6-.9 10-1.4-3.3 .5-6.6 1-10 1.4-93.9 14-177.3 48.2-67.9 169.9 120.3 124.6 164.8-26.7 187.7-103.4 22.9 76.7 49.2 222.5 185.6 103.4 102.4-103.4 28.1-156-65.8-169.9-3.3-.4-6.7-.8-10-1.3 3.4 .4 6.7 .9 10 1.3 64.1 7.1 133.6-15.1 153.2-80.7 5.9-19.9 15-138.9 15-155.5s-3.3-44.7-21.6-52.9c-15.8-7.1-40-14.9-103.2 29.8-66.1 46.6-137.1 141.1-163.2 191.8z"},"substack":{"w":448,"h":512,"d":"M448 512L224 386.4 0 512 0 230.7 448 230.7 448 512zm0-336.2l-448 0 0-60.5 448 0 0 60.5zM448 0L448 60.5 0 60.5 0 0 448 0z"}}; // Font Awesome Free brand icons (CC BY 4.0)
const icon = (key = '') => { const k = key.replace(/2$/, ''); return icons[k] ? `<svg class="ico" viewBox="0 0 ${icons[k].w} ${icons[k].h}" aria-hidden="true" fill="currentColor"><path d="${icons[k].d}"/></svg>` : ''; };
Object.assign(icons, {"bolt": {"w": 448, "h": 512, "d": "M338.8-9.9c11.9 8.6 16.3 24.2 10.9 37.8L271.3 224 416 224c13.5 0 25.5 8.4 30.1 21.1s.7 26.9-9.6 35.5l-288 240c-11.3 9.4-27.4 9.9-39.3 1.3s-16.3-24.2-10.9-37.8L176.7 288 32 288c-13.5 0-25.5-8.4-30.1-21.1s-.7-26.9 9.6-35.5l288-240c11.3-9.4 27.4-9.9 39.3-1.3z"}, "hat-cowboy": {"w": 640, "h": 512, "d": "M182.2 76.1L130.8 307.5C145.5 324.9 167.4 336 192 336l256 0c24.6 0 46.5-11.1 61.2-28.5L457.8 76.1c-5.7-25.8-28.6-44.1-55-44.1-12.2 0-24.1 4-33.8 11.3l-4.7 3.5c-26.3 19.7-62.4 19.7-88.6 0L271 43.3c-9.8-7.3-21.6-11.3-33.8-11.3-26.4 0-49.3 18.3-55 44.1zM64 256c0-17.7-14.3-32-32-32S0 238.3 0 256C0 362 86 448 192 448l256 0c106 0 192-86 192-192 0-17.7-14.3-32-32-32s-32 14.3-32 32c0 70.7-57.3 128-128 128l-256 0c-70.7 0-128-57.3-128-128z"}, "wand-magic-sparkles": {"w": 576, "h": 512, "d": "M263.4-27L278.2 9.8 315 24.6c3 1.2 5 4.2 5 7.4s-2 6.2-5 7.4L278.2 54.2 263.4 91c-1.2 3-4.2 5-7.4 5s-6.2-2-7.4-5L233.8 54.2 197 39.4c-3-1.2-5-4.2-5-7.4s2-6.2 5-7.4L233.8 9.8 248.6-27c1.2-3 4.2-5 7.4-5s6.2 2 7.4 5zM110.7 41.7l21.5 50.1 50.1 21.5c5.9 2.5 9.7 8.3 9.7 14.7s-3.8 12.2-9.7 14.7l-50.1 21.5-21.5 50.1c-2.5 5.9-8.3 9.7-14.7 9.7s-12.2-3.8-14.7-9.7L59.8 164.2 9.7 142.7C3.8 140.2 0 134.4 0 128s3.8-12.2 9.7-14.7L59.8 91.8 81.3 41.7C83.8 35.8 89.6 32 96 32s12.2 3.8 14.7 9.7zM464 304c6.4 0 12.2 3.8 14.7 9.7l21.5 50.1 50.1 21.5c5.9 2.5 9.7 8.3 9.7 14.7s-3.8 12.2-9.7 14.7l-50.1 21.5-21.5 50.1c-2.5 5.9-8.3 9.7-14.7 9.7s-12.2-3.8-14.7-9.7l-21.5-50.1-50.1-21.5c-5.9-2.5-9.7-8.3-9.7-14.7s3.8-12.2 9.7-14.7l50.1-21.5 21.5-50.1c2.5-5.9 8.3-9.7 14.7-9.7zM460 0c11 0 21.6 4.4 29.5 12.2l42.3 42.3C539.6 62.4 544 73 544 84s-4.4 21.6-12.2 29.5l-88.2 88.2-101.3-101.3 88.2-88.2C438.4 4.4 449 0 460 0zM44.2 398.5L308.4 134.3 409.7 235.6 145.5 499.8C137.6 507.6 127 512 116 512s-21.6-4.4-29.5-12.2L44.2 457.5C36.4 449.6 32 439 32 428s4.4-21.6 12.2-29.5z"}, "guitar": {"w": 512, "h": 512, "d": "M465 7c-9.4-9.4-24.6-9.4-33.9 0L383 55c-2.4 2.4-4.3 5.3-5.5 8.5l-15.4 41-77.5 77.6c-45.1-29.4-99.3-30.2-131 1.6-11 11-18 24.6-21.4 39.6-3.7 16.6-19.1 30.7-36.1 31.6-25.6 1.3-49.3 10.7-67.3 28.6-44.8 44.8-36.4 125.8 18.7 180.9S183.6 528 228.4 483.2c17.9-17.9 27.4-41.7 28.6-67.3 .9-17 15-32.3 31.6-36.1 15-3.4 28.6-10.5 39.6-21.4 31.8-31.8 31-85.9 1.6-131l77.6-77.6 41-15.4c3.2-1.2 6.1-3.1 8.5-5.5l48-48c9.4-9.4 9.4-24.6 0-33.9L465 7zM208 256a48 48 0 1 1 0 96 48 48 0 1 1 0-96z"}, "record-vinyl": {"w": 512, "h": 512, "d": "M0 256a256 256 0 1 1 512 0 256 256 0 1 1 -512 0zm256-96a96 96 0 1 1 0 192 96 96 0 1 1 0-192zm0 240a144 144 0 1 0 0-288 144 144 0 1 0 0 288zm0-112a32 32 0 1 0 0-64 32 32 0 1 0 0 64z"}, "microphone-lines": {"w": 384, "h": 512, "d": "M96 96c0-53 43-96 96-96 50.3 0 91.6 38.7 95.7 88L232 88c-13.3 0-24 10.7-24 24s10.7 24 24 24l56 0 0 48-56 0c-13.3 0-24 10.7-24 24s10.7 24 24 24l55.7 0c-4.1 49.3-45.3 88-95.7 88-53 0-96-43-96-96L96 96zM24 160c13.3 0 24 10.7 24 24l0 40c0 79.5 64.5 144 144 144s144-64.5 144-144l0-40c0-13.3 10.7-24 24-24s24 10.7 24 24l0 40c0 97.9-73.3 178.7-168 190.5l0 49.5 48 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-144 0c-13.3 0-24-10.7-24-24s10.7-24 24-24l48 0 0-49.5C73.3 402.7 0 321.9 0 224l0-40c0-13.3 10.7-24 24-24z"}}); // Font Awesome Free solid icons (CC BY 4.0)
const socials = () => Object.entries(names).filter(([k]) => safeUrl(c.socials?.[k]))
  .map(([k, n]) => `<a href="${esc(c.socials[k])}" target="_blank" rel="noopener me" aria-label="${n}" title="${n}">${icon(k)}</a>`).join('');
// Turns a profile address into something that can be shown inside the page.
const profileEmbed = (k, link) => {
  const u = new URL(link), [first = '', second = ''] = u.pathname.split('/').filter(Boolean);
  if (k === 'youtube') {
    const id = [second, c.youtube?.channel].find(x => /^UC[\w-]{22}$/.test(x || ''));
    return id ? `https://www.youtube-nocookie.com/embed/videoseries?list=UU${id.slice(2)}` : '';
  }
  if (k === 'spotify') { const m = u.pathname.match(/(artist|playlist|album|track)\/([A-Za-z0-9]+)/); return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : ''; }
  if (k === 'substack') { const handle = first.match(/^@([\w-]+)$/); return handle ? `https://${handle[1]}.substack.com/embed` : ''; }
  if (k === 'instagram') return first ? `https://www.instagram.com/${encodeURIComponent(first)}/embed` : '';
  if (k === 'tiktok') return first.startsWith('@') ? `https://www.tiktok.com/embed/${first}` : '';
  if (k === 'facebook') return `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(link)}&tabs=timeline&width=500&height=600`;
  return '';
};
// Content shown directly in the page.
const feed = (k, heading, more) => {
  const link = safeUrl(c.socials?.[k]) && c.socials[k];
  if (!link) return '';
  const head = `<h2>${icon(k)} ${esc(heading || names[k])}</h2>`;
  const src = profileEmbed(k, link), kind = k.replace(/2$/, '');
  return src ? `<article class="feed ${kind}">${head}<iframe title="${esc(heading || names[k])}" src="${esc(src)}" loading="lazy" allow="encrypted-media; clipboard-write; picture-in-picture; fullscreen" allowfullscreen></iframe>${more ? `<p><a class="read" href="${esc(link)}" target="_blank" rel="noopener">${esc(more)}</a></p>` : ''}</article>` : '';
};
const contactBtn = (label, topic = 'General Enquiry', cls = 'btn') => `<a class="${cls}" href="/contact" data-contact="${esc(topic)}">${esc(label)}</a>`;

const topics = ['General Enquiry', 'Music Collaboration', 'Song Requests', 'Other Enquiries'];
function form(id) {
  const f = (name, label, attrs = '', opt) => `<label>${label}${opt ? ' <small>optional</small>' : ''}<input name="${name}" ${attrs}></label>`;
  return `<form class="cform" novalidate data-to="${esc(c.email)}">
  <label class="full">What's it about?<select name="category">${topics.map(t => `<option${t === 'General Enquiry' ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
  ${f('name', 'Your name', 'required autocomplete="name" maxlength="100"')}
  ${f('email', 'Email address', 'type="email" required autocomplete="email" maxlength="150"')}
  ${f('subject', 'Subject', 'required maxlength="150"')}
  <label class="full">Your message<textarea name="message" rows="5" required maxlength="5000"></textarea></label>
  <div class="full attach"><label>Attach audio, video or images <small>optional</small><input type="file" name="files" multiple accept="audio/*,video/*,image/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.aif,.aiff,.mid,.midi,.mp4,.mov,.m4v,.webm,.jpg,.jpeg,.png,.gif,.webp,.heic"></label><p class="hint">Up to 3 files, 20 MB in total. A demo, a voice memo or a photo all work.</p><ul class="picked" aria-live="polite"></ul></div>
  <details class="full extra"><summary>Tell me a bit more about you (optional)</summary><div>
  ${f('company', 'Company or organisation', 'autocomplete="organization" maxlength="120"', 1)}
  ${f('role', 'Professional role', 'autocomplete="organization-title" maxlength="100"', 1)}
  ${f('country', 'Country', 'autocomplete="country-name" maxlength="80"', 1)}
  </div></details>
  <input class="hp" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true">
  ${c.turnstileSiteKey ? `<div class="full turnstile" data-key="${esc(c.turnstileSiteKey)}"></div>` : ''}
  <label class="full check"><input type="checkbox" name="consent" required> <span>I agree that my details may be used to reply to this enquiry, as described in the <a href="/privacy">privacy policy</a>.</span></label>
  <div class="full"><button class="btn" type="submit">Send it over</button>
  <p class="status" role="status" aria-live="polite"></p>
  <p class="alt">Rather just email? <a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p></div>
</form>`;
}

function card(s) {
  const yt = ytId(s.youtube), sp = spotify(s.spotify), au = s.audio ? '/' + s.audio : '';
  const src = au ? ['audio', au] : yt ? ['youtube', yt] : sp ? ['spotify', sp] : null;
  const art = s.art ? `<img src="/${esc(s.art)}" alt="Cover artwork for ${esc(s.title)}" loading="lazy">`
    : yt ? `<img src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt="" loading="lazy">` : wave(s.title);
  const moods = s.mood || [];
  const platforms = [yt && 'YouTube', sp && 'Spotify'].filter(Boolean);
  const hay = [s.title, s.genre, s.style, s.tempo, s.description, s.tags, moods.join(' '), platforms.join(' '), s.lyrics, s.notes].join(' ').toLowerCase();
  const more = (label, text) => text ? `<details><summary>${label}</summary><div class="more">${paras(text)}</div></details>` : '';
  const stream = (type, value, label) => `<button type="button" class="chip play" data-type="${type}" data-src="${esc(value)}" data-title="${esc(s.title)}">${label}</button>`;
  return `<article class="song" data-genre="${esc(s.genre)}" data-mood="${esc(moods.join('|'))}" data-style="${esc(s.style)}" data-platform="${platforms.join('|')}" data-search="${esc(hay)}">
  <div class="art">${art}${src ? `<button type="button" class="play" data-type="${src[0]}" data-src="${esc(src[1])}" data-title="${esc(s.title)}" aria-label="Play ${esc(s.title)}"></button>` : ''}<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>
  <h3>${esc(s.title)}</h3><p class="meta">${esc([s.genre, s.style, ...moods, s.tempo].filter(Boolean).join(' · '))}</p>
  ${s.description ? `<p>${esc(s.description)}</p>` : ''}
  <div class="stream">${yt ? stream('youtube', yt, 'Play on YouTube') : ''}${sp ? stream('spotify', sp, 'Play on Spotify') : ''}</div>
  ${more('Lyrics', s.lyrics)}${more('Behind the song', s.notes)}
  ${contactBtn('Ask about this song', 'Song Requests', 'link').replace('data-contact', `data-subject="Song enquiry: ${esc(s.title)}" data-contact`)}
</article>`;
}

// Picture sizes are read from the files, so nothing has to be kept in sync by hand.
const dim = f => {
  try {
    const b = fs.readFileSync(`${SRC}/${f}`);
    if (b.toString('ascii', 8, 12) === 'WEBP') {
      const t = b.toString('ascii', 12, 16);
      if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
      if (t === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
      return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    }
    if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  } catch {}
  return null;
};
const sizes = new Proxy({}, { get: (t, f) => (f in t ? t[f] : (t[f] = dim(f))) });
// Images: real dimensions (no layout jumps) and a lighter copy for phones.
function img(file, alt, eager, wide = '(max-width: 800px) 100vw, 50vw') {
  if (!file) return '';
  const s = sizes[file], small = file.replace(/\.webp$/, '-sm.webp'), sm = small !== file && fs.existsSync(`${SRC}/${small}`) ? sizes[small] : null;
  const set = s && sm ? ` srcset="/${esc(small)} ${sm[0]}w, /${esc(file)} ${s[0]}w" sizes="${wide}"` : '';
  return `<img src="/${esc(file)}"${set} alt="${esc(alt)}"${s ? ` width="${s[0]}" height="${s[1]}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
}
const shot = (file, caption, cls = '') => file ? `<figure class="shot reveal ${cls}">${img(file, caption || c.name + ', songwriter')}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>` : '';
// The last sentence of a headline is set in italic.
const accent = t => esc(t).replace(/(eighty-eight keys\.)/i, '<em>$1</em>');
const clip = v => v ? `<figure class="clip reveal"><video src="/${esc(v.file)}" poster="/${esc(v.poster)}" muted loop playsinline preload="none" aria-label="${esc(v.caption)}"></video><button type="button" class="vtoggle">Pause</button><figcaption>${esc(v.caption)}</figcaption></figure>` : '';
const eyebrow = t => `<p class="eyebrow">${esc(t)}</p>`;
const title = (kicker, h, text, cls = '') => `<section class="wrap title">${eyebrow(kicker)}<h1>${h}</h1>${text ? `<p class="lead${cls ? ' ' + cls : ''}">${text}</p>` : ''}</section>`;
const closing = (h = 'Got half an idea? That is plenty.', text = 'A line, a feeling, a voice you can hear it in. Send it over and we will see where it goes.', buttons, cls = '') => `<section class="closing reveal${cls ? ' ' + cls : ''}"><div class="wrap"><h2>${h}</h2><p>${text}</p><div class="actions">${buttons || `${contactBtn('Say hello', 'General Enquiry', 'btn light')}<a class="btn outline" href="/music">Hear the music</a>`}</div></div></section>`;
const credits = () => (c.credits || []).length ? `<section class="wrap block reveal"><h2>Credits</h2><ul class="rows">${c.credits.map(k => `<li><h3>${safeUrl(k.url) ? `<a href="${esc(k.url)}" target="_blank" rel="noopener">${esc(k.title)}</a>` : esc(k.title)}</h3><p>${esc(k.role)}</p><span>${esc(k.year)}</span></li>`).join('')}</ul></section>` : '';
const substack = () => safeUrl(c.socials?.substack);
const substackHost = () => { const m = String(substack()).match(/substack\.com\/@([\w-]+)/) || String(substack()).match(/\/\/([\w-]+)\.substack\.com/); return m ? `https://${m[1]}.substack.com` : ''; };

const pages = {};

pages.home = () => {
  const tiles = [
    ['/music', 'Music', 'Press play and find a song that sounds like you.', c.tiles?.music || 'photo-musictile.webp'],
    ['/story', 'Story', 'Piano at ten, a church song at fifteen, and the long way back.', c.images.story],
    ['/collab', 'Collab', 'Co-writes, and songs looking for the right voice.', c.images.collaborate],
    ['/news', 'News', 'Notes from the piano stool, straight from my Substack.', 'photo-newstile.webp']];
  return `<section class="hero"><div class="wrap">
  <div class="hero-text">${eyebrow('Julian Chua · Songwriter · UK & US')}<h1>${accent(c.hero.headline)}</h1>
  <p class="lead">${esc(c.hero.text)}</p>
  <div class="actions"><a class="btn" href="/music">Hear the music</a><a class="btn ghost" href="/story">Read my story</a></div><p class="socials hero-soc">${socials()}</p></div>
  <figure class="hero-img">${img(c.hero.image, c.name + ', songwriter, smiling among pianos', true, '(max-width: 860px) 100vw, 46vw')}</figure></div></section>
  <div class="band qband" role="region" aria-label="Songwriters on songwriting, quotes with sources"><div class="track">${[0, 1].map(k => `<ul class="set"${k ? ' aria-hidden="true"' : ''}>${(c.quotes || []).map(q => `<li><i>♪</i><q>${esc(q.text)}</q><span class="by"><b>${esc(q.who)}</b>${safeUrl(q.url) ? `, <a href="${esc(q.url)}" target="_blank" rel="noopener"${k ? ' tabindex="-1"' : ''}>${esc(q.source)}</a>` : ''}</span></li>`).join('')}</ul>`).join('')}</div></div>
  <section class="wrap block"><ul class="tiles">${tiles.map(t => `<li class="reveal"><a href="${t[0]}">${img(t[3], t[1], false, '(max-width: 700px) 100vw, 25vw')}<span class="tt"><strong>${t[1]}</strong><small>${esc(t[2])}</small></span><b aria-hidden="true">→</b></a></li>`).join('')}</ul></section>
  ${c.youtube?.channel ? `<section class="wrap block tight fresh" aria-labelledby="fresh-h"><header class="head"><div>${eyebrow('Fresh from my YouTube')}<h2 id="fresh-h">What I have been up to lately</h2></div><div class="morelinks">${safeUrl(c.socials?.youtube) ? `<a class="btn ghost" href="${esc(safeUrl(c.socials.youtube))}" target="_blank" rel="noopener">All videos on YouTube</a>` : ''}</div></header>
  <div class="latestgrid" id="latest8" aria-live="polite" data-yt="${esc(safeUrl(c.socials?.youtube) || '')}" data-sub="${esc(substack() || '')}">${Array.from({ length: 8 }, () => '<div class="lcard ph" aria-hidden="true"><i></i><span></span></div>').join('')}</div></section>` : ''}`;
};

const labels = ['Age 10', 'Age 15', 'Then', 'Later', 'Full circle', 'Today'];
const chapters = (from, to) => `<div class="wrap story">${c.about.story.slice(from, to).map((s, i) => `<section class="chapter reveal${s.image && s.image !== c.images.about ? ' with-img' : ''}"><p class="when">${esc(s.when || labels[from + i] || '')}</p><div class="words"><h2>${esc(s.heading)}</h2>${paras(s.text)}</div>${s.image && s.image !== c.images.about ? shot(s.image, s.caption) : ''}</section>`).join('')}</div>`;
const storynav = on => `<nav class="storynav wrap" aria-label="My story, parts one and two"><a href="/story"${on === 1 ? ' aria-current="page"' : ''}><small>Part one</small><span>How it started</span></a><a href="/way-back"${on === 2 ? ' aria-current="page"' : ''}><small>Part two</small><span>The way back</span></a></nav>`;
pages.story = () => `${title('My story', esc(c.about.headline), esc(c.about.intro || ''), 'long')}
${storynav(1)}
<div class="wrap"><figure class="cover">${img(c.images.about, c.name + ' at a grand piano', true, '100vw')}</figure></div>
<section class="wrap numbers reveal" aria-label="At a glance"><dl>${[['10', 'the age I met the piano'], ['15', 'my first song, written for church'], ['6', 'genres I write in'], ['UK + US', 'the two markets I write for']].map(n => `<div><dt>${n[0]}</dt><dd>${n[1]}</dd></div>`).join('')}</dl></section>
${chapters(0, 3)}
<div class="next wrap"><a class="btn" href="/way-back">My story part two: the way back</a></div>`;

pages['way-back'] = () => `${title('My story, part two', 'The way <em>back.</em>', 'Some detours, one big realisation, and a piano waiting exactly where I left it.')}
${storynav(2)}
${chapters(3, 6)}
<section class="wrap block reveal"><header class="head"><div>${eyebrow('Along the way')}<h2>Slow afternoons and long walks</h2></div></header><div class="pair">${(c.clips || []).map(clip).join('')}</div><div class="trio">${(c.about.photos || []).map(p => shot(p.file, '', /harbour|coast|parlour/.test(p.file) ? 'land' : '')).join('')}</div></section>
${credits()}
<section class="wrap block reveal"><header class="head"><div>${eyebrow('How I write')}<h2>My principles I take to every songwriting session</h2></div></header><ul class="notes">${c.philosophy.map(p => `<li><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join('')}</ul></section>
<div class="next wrap"><a class="btn outline" href="/story">My story part one: how it started</a></div>
${closing(esc(c.about.closing), 'Tell me your version of the long way round. I would like to hear it.')}`;

const genreText = {
  Country: 'Stories first. A plain-spoken line, a real place, a chorus a whole room can sing back.',
  Pop: 'A melody that will not leave you alone, with something honest underneath the shine.',
  Rock: 'Big choruses and a bit of grit. Written at the piano, built to be played loud.',
  Alternative: 'The slightly sideways take. Odd corners, unexpected chords, feeling that is never too tidy.',
  'R&B': 'Groove, space and a vocal with room to breathe. Warm, close and a little bit vulnerable.',
  EDM: 'Piano-born hooks with a big drop. Euphoric builds made for open-air singalongs and late-night dance floors.' };
pages.music = () => {
  const ft = c.youtube?.featuredTitle || 'Melodies in the moment', fc = c.youtube?.featuredCount || 8;
  const ytLink = safeUrl(c.socials?.youtube);
  const featured = `<section class="wrap block tight" id="featured"><header class="head"><div>${eyebrow('Featured series')}<h2>${esc(ft)}</h2><p class="muted">I tinkle on the piano regularly as a routine to capture impromptu ideas which I later curate and turn into actual original music.</p></div>${ytLink ? `<a class="btn ghost" href="${esc(ytLink)}" target="_blank" rel="noopener">Watch on YouTube</a>` : ''}</header>
<div class="ytgrid" aria-live="polite" data-yt="${esc(ytLink || '')}">${Array.from({ length: fc }, () => `<div class="ytcard ph" aria-hidden="true"><i></i><span>${esc(ft)}</span></div>`).join('')}</div></section>`;
  // Spotify: shows the real player once a link is added in the admin, a placeholder until then.
  const spotifyFeed = feed('spotify') || `<article class="feed spotify soon"><h2>${icon('spotify')} Spotify</h2><div class="soon-card"><span class="sp" aria-hidden="true">${icon('spotify')}</span><strong>Coming soon to Spotify</strong><p>My songs will appear here as soon as they are released.</p><div class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div></article>`;
  const listen = `<section class="wrap block tight"><div class="feeds one">${spotifyFeed}</div></section>`;
  const chipArt = { YouTube: ['youtube', '#e62117'], Spotify: ['spotify', '#1db954'], Country: ['hat-cowboy', '#d9902f'], Pop: ['wand-magic-sparkles', '#e0457b'], Rock: ['guitar', '#d9381e'], Alternative: ['record-vinyl', '#1f9d8f'], 'R&B': ['microphone-lines', '#7b4fd0'], EDM: ['bolt', '#1b8ad6'] };
  const chips = (key, label, list) => `<fieldset data-filter="${key}"><legend>${label}</legend>${list.map(v => { const a = chipArt[v]; return `<button type="button" aria-pressed="false" data-value="${esc(v)}"${a ? ` class="vis" style="--c:${a[1]}"` : ''}>${a ? `<span class="ci" aria-hidden="true">${icon(a[0])}</span>` : ''}<span>${esc(v)}</span></button>`; }).join('')}</fieldset>`;
  const embeds = (c.spotifyEmbeds || []).map(e => ({ t: e.title, u: spotify(e.url) })).filter(e => e.u);
  return `${title('Music', 'Creative Juices Flow. <em>Where New Songs Begin.</em>', 'Capturing melodies in the moment - Whenever I sit at the piano, I let the melodies enter my soul and travel through my fingers.')}
${featured}
<section class="wrap block tight"><header class="head"><div>${eyebrow('What I write')}<h2>Genres I usually write in</h2></div></header><div class="sounds">${c.genres.map(g => { const t = genreText[g]; return t ? `<details class="reveal"><summary><span>${esc(g)}</span></summary><p>${esc(t)}</p><a href="/music?genre=${encodeURIComponent(g)}#song-library">See ${esc(g)} songs</a></details>` : ''; }).join('')}</div></section>
<section class="wrap block tight" id="song-library"><header class="head"><div><h2>Check out my originals</h2></div></header>
<div class="filters"><label class="search"><span class="sr">Search songs</span><input type="search" id="q" placeholder="Search by title, mood or lyric"></label>
${chips('genre', 'Genre', c.genres)}
<p class="count"${songs.length ? '' : ' hidden'}><span id="count" role="status">${songs.length} songs</span> <button type="button" class="link" id="clear" hidden>Clear all filters</button></p></div>
<div class="grid" id="library">${songs.map(card).join('')}</div>
<div class="empty" id="none" hidden><h3>Nothing matches that yet.</h3><p>Tell me the voice and the feeling you have in mind and I will see what I have.</p>${contactBtn('Tell me', 'Song Requests')}</div></section>
${listen}
${embeds.length ? `<section class="wrap block"><h2>On Spotify</h2><div class="embeds">${embeds.map(e => `<iframe title="${esc(e.t || 'Spotify')}" src="${e.u}" height="352" loading="lazy" allow="encrypted-media; clipboard-write"></iframe>`).join('')}</div></section>` : ''}
${closing('Open To Collaborate', 'Always open to work on new music projects', contactBtn('Work Together On Something New', 'Music Collaboration', 'btn light') + contactBtn('New Song Request', 'Song Requests', 'btn outline'), 'warm')}`;
};

const faqs = [
  ['Do you write for other artists or for yourself?', 'For other artists. I am a songwriter, not a performer, and the songs are written with other voices in mind.'],
  ['Which genres do you write?', 'I usually write music around modern country, pop, rock, alternative, R&B and EDM but am open to other vibes and genres.'],
  ['What does co-writing look like?', 'It can be done remotely via voice notes, video calls or in-person in a room - whatever works best for all parties.'],
  ['I am a singer. How do I hear what is available?', 'Start on the Music page, then tell me what you are looking for and I will see what fits.'],
  ['How does the song creation process look like?', 'It starts with a chat about what to create, then ideas flow, first drafts take shape, we shortlist the best to refine, and finish with the final track production. See the steps on the left under How it tends to go.']];
pages.collab = () => {
  const ways = [
    ['For singers', 'A song for your voice', 'If something of mine already feels like you, or nearly does, let us talk about it.', 'Song Requests', 'Find your song'],
    ['For songwriters', 'More heads are better than one', 'Bring your half-finished chorus. I will bring verses. One of us will have the bridge.', 'Music Collaboration', 'Let’s co-write'],
    ['For artists', 'Songs that mean something', 'Tell meaningful stories through songs created', 'Music Collaboration', 'Share your story'],
    ['For producers', 'A track looking for words', 'Send me a note about what you are building and the mood you are chasing.', 'Music Collaboration', 'Send a track idea'],
    ['For publishers, labels and A&R', 'An open door', 'I am independent. Introductions, briefs and honest advice are all welcome.', 'Other Enquiries', 'Open a conversation']];
  const steps = [['First discussion on what to create'], ['Let ideas flow'], ['First few drafts'], ['Shortlist drafts to refine'], ['Final track production']];
  return `<section class="hero compact"><div class="wrap"><div class="hero-text">${eyebrow('Collab')}<h1>Bringing Stories To Life. <em>Putting Meaning Into Songs.</em></h1><p class="lead">I write across country, pop, rock, alternative and R&amp;B, and I enjoy it most when someone else is in the room, even if the room is a video call.</p><div class="actions">${contactBtn('Let’s write together', 'Music Collaboration')}</div></div>
<figure class="hero-img">${img(c.images.collaborate, c.name + ' in a room full of pianos', true)}</figure></div></section>
<section class="wrap block"><ul class="ways">${ways.map(w => `<li class="reveal">${eyebrow(w[0])}<h3>${w[1]}</h3><p>${w[2]}</p>${contactBtn(w[4], w[3], 'link')}</li>`).join('')}</ul></section>
<section class="wrap block duo"><div><h2>How it tends to go</h2><ol class="steps">${steps.map(s => `<li class="reveal"><h3>${s[0]}</h3>${s[1] ? `<p>${s[1]}</p>` : ''}</li>`).join('')}</ol></div>
<div>${eyebrow('Good to know')}<h2>Questions people ask</h2><div class="faq">${faqs.map(f => `<details class="reveal"><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</div></div></section>
${closing('Got half an idea? That is plenty.', 'A line, a feeling, a voice you can hear it in. Send it over and we will see where it goes.', contactBtn('Share your idea', 'Music Collaboration', 'btn light') + '<a class="btn outline" href="/music">Hear the music</a>')}`;
};

pages.news = () => {
  const host = substackHost();
  const li = (c.linkedinPosts || []).map(u => String(u).trim()).filter(u => /^https:\/\/www\.linkedin\.com\/embed\/feed\/update\/[\w:%-]+/.test(u));
  const liLink = safeUrl(c.socials?.linkedin), ytLink = safeUrl(c.socials?.youtube);
  const social = `<section class="wrap block tight" id="social-latest"><header class="head"><div>${eyebrow('Elsewhere')}<h2>Latest posts from my socials</h2></div></header>
<div class="feeds latest">
${c.youtube?.channel ? `<article class="feed youtube-latest"><h2>${icon('youtube')} Latest on YouTube</h2><div class="ytgrid small" id="ytlatest" data-count="4">${Array.from({ length: 4 }, () => '<div class="ytcard ph" aria-hidden="true"><i></i></div>').join('')}</div>${ytLink ? `<p><a class="read" href="${esc(ytLink)}" target="_blank" rel="noopener">More on YouTube</a></p>` : ''}</article>` : ''}
${feed('instagram', 'Latest on Instagram', 'More on Instagram')}
${li.length ? `<article class="feed linkedin"><h2>${icon('linkedin')} Latest on LinkedIn</h2>${li.slice(0, 2).map(u => `<iframe title="LinkedIn post" src="${esc(u)}" loading="lazy" allowfullscreen></iframe>`).join('')}</article>` : liLink ? `<article class="feed linkedin soon"><h2>${icon('linkedin')} LinkedIn</h2><div class="soon-card"><span class="sp" aria-hidden="true">${icon('linkedin')}</span><strong>Updates and news</strong><p>Music news and behind-the-scenes updates are shared on my LinkedIn page.</p><a class="read" href="${esc(liLink)}" target="_blank" rel="noopener">Open LinkedIn</a></div></article>` : ''}
</div></section>`;
  return `${title('News', 'Notes from <em>the piano stool.</em>', 'Check out my latest thoughts, ideas, happenings on my songwriting journey.')}
<section class="wrap block tight"><p class="profile3"><span>I’m a London-based songwriter crafting catchy melodies</span> <span>and honest, emotionally driven songs across pop, country,</span> <span>rock, and alternative. Writing songs to connect with the world.</span></p></section>
<section class="wrap block tight"><h2 class="sr">Latest articles</h2><div class="posts grid3" data-news="6"><p class="muted">Fetching the latest…</p></div>
${substack() ? `<p class="center"><a class="btn" href="${esc(substack())}" target="_blank" rel="noopener">Visit my Substack</a></p>` : ''}</section>
${social}
${host ? `<section class="paper block"><div class="wrap split"><div>${eyebrow('By email')}<h2>Have the next one sent to you</h2><p>Subscribe through Substack and new notes land in your inbox.</p></div><iframe class="subscribe" title="Subscribe on Substack" src="${esc(host)}/embed" loading="lazy"></iframe></div></section>` : ''}`;
};

pages.elsewhere = () => `${title('Elsewhere', 'Clips and <em>day to day.</em>', 'The bits in between the songs.')}
<section class="wrap block tight"><div class="feeds">${[feed('tiktok'), feed('instagram'), feed('facebook')].join('')}</div></section>`;

pages.contact = () => `${title('Contact', 'Say hello. <em>I read every one.</em>', 'A song, a co-write or just a friendly note. It comes straight to me.')}
<section class="wrap contact"><div class="contact-side">${shot(c.images.contact, '')}<p>Email me at<br><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p></div><div class="panel">${form('page')}</div></section>`;

pages.privacy = () => `<section class="wrap narrow legal"><h1>Privacy policy</h1>
<p>This website is run by ${esc(c.name)}, an independent songwriter based in the United Kingdom, who is the data controller. Contact: <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>.</p>
<h2>What is collected</h2><p>When you use the contact form: your name, email address, subject, message and any optional details you add (company, role, country). Our hosting provider, Cloudflare, also processes technical data such as IP addresses to deliver and protect the site.</p>
<h2>Why, and the legal basis</h2><p>To read and reply to your enquiry, based on your consent and on our legitimate interest in responding to professional enquiries. Your details are not sold, not shared for advertising and not added to a mailing list.</p>
<h2>Who processes it</h2><p>Cloudflare (hosting and spam protection), an email delivery service (Resend or FormSubmit) and Google (the Gmail inbox). Some of these process data outside the UK, including in the United States, under their own safeguards.</p>
<h2>Embedded players and social feeds</h2><p>The Music and News pages show content from YouTube, Spotify, TikTok, Instagram, Facebook and Substack. Opening those pages connects your browser to those companies, which may set cookies under their own policies. Article images and video thumbnails elsewhere on the site may be loaded from Substack and YouTube.</p>
<h2>Analytics</h2><p>${c.analyticsId ? 'Google Analytics runs only if you accept it in the cookie banner.' : 'No analytics cookies are used.'}</p>
<h2>How long it is kept</h2><p>Enquiries are kept for up to 24 months after the last contact, unless a working relationship or agreement requires longer.</p>
<h2>Your rights</h2><p>Under UK GDPR you can ask to access, correct, delete or restrict your data, object to its use, withdraw consent, or complain to the Information Commissioner's Office (ico.org.uk). Residents of California and other US states may ask to know, correct or delete their personal information; we do not sell or share it for targeted advertising. Email the address above to make a request.</p></section>`;

pages.terms = () => `<section class="wrap narrow legal"><h1>Terms and conditions</h1>
<h2>Ownership of the music</h2><p>All songs, lyrics, recordings, artwork and text on this site belong to ${esc(c.name)} or the credited owners and are protected by copyright.</p>
<h2>No licence without agreement</h2><p>You may listen for personal use and professional consideration. You may not record, copy, perform, release, adapt, sample, use for training AI systems or otherwise exploit any material without prior written permission. Listing a song as available does not guarantee it is still available or grant any rights.</p>
<h2>Unsolicited material</h2><p>Please do not send lyrics, recordings or other creative work through this site unless we have agreed to it first.</p>
<h2>Liability</h2><p>The site is provided as is. Third-party services and links are governed by their own terms.</p>
<h2>Law</h2><p>These terms are governed by the law of England and Wales.</p></section>`;

// Private song pages. The page itself is only ever served by the worker, after the secret link is checked.
pages.private = () => '<!--PRIVATE-->';
const privateSongs = (c.privateSongs || []).filter(s => s.title && /^[a-z0-9-]+$/.test(s.slug || '') && s.active !== false);
const privateBody = s => {
  const yt = ytId(s.media), sp = spotify(s.media);
  const player = s.audio ? '<audio class="pplayer" controls controlsList="nodownload noplaybackrate" preload="metadata" src="__ASRC__">Your browser cannot play this audio.</audio>'
    : yt ? `<iframe title="${esc(s.title)}" src="https://www.youtube-nocookie.com/embed/${yt}?rel=0&playsinline=1" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="origin"></iframe>`
    : sp ? `<iframe title="${esc(s.title)}" class="sp" src="${sp}" height="352" allow="encrypted-media"></iframe>`
    : '<p class="muted">The recording for this song is being added.</p>';
  const tags = [s.genre, ...(s.mood || []), s.style, s.tempo].filter(Boolean);
  return `<section class="wrap narrow private"><p class="pill">Private listening link</p><h1>${esc(s.title)}</h1>
<p class="lead">Written by ${esc(c.name)}${tags.length ? '' : '.'}</p>${tags.length ? `<ul class="tags">${tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
<div class="pwrap${yt ? ' video' : ''}">${player}</div>
${s.description ? `<div class="ptext">${paras(s.description)}</div>` : ''}
${s.lyrics ? `<details class="plyrics"><summary>Lyrics</summary>${paras(s.lyrics)}</details>` : ''}
${s.note ? `<div class="pnote"><h2>A note from me</h2>${paras(s.note)}</div>` : ''}
<div class="pcta"><a class="btn" href="/contact" data-contact="Other Enquiries" data-subject="About: ${esc(s.title)}">Get in touch about this song</a></div>
<p class="pfine">This page was shared with you privately and is not listed anywhere. Please do not forward the link, and please do not record, copy, perform or release the song without written permission. Thank you for listening.</p></section>`;
};

pages['404'] = () => `<section class="wrap narrow center legal"><h1>That page is off key.</h1><p><a class="btn" href="/">Back to the home page</a></p></section>`;

const nav = [['/', 'Home', 'home'], ['/music', 'Music', 'music'], ['/story', 'Story', 'story'], ['/collab', 'Collab', 'collab'], ['/news', 'News', 'news'], ['/contact', 'Contact', 'contact']];
const legalSeo = { private: 'Private listening link', privacy: 'Privacy policy', terms: 'Terms and conditions', '404': 'Page not found' };

const heroPreload = () => {
  const f = c.hero.image, s = sizes[f], small = f.replace(/\.webp$/, '-sm.webp'), sm = fs.existsSync(`${SRC}/${small}`) ? sizes[small] : null;
  return `<link rel="preload" as="image" href="/${esc(f)}"${s && sm ? ` imagesrcset="/${esc(small)} ${sm[0]}w, /${esc(f)} ${s[0]}w" imagesizes="(max-width: 860px) 100vw, 46vw"` : ''} fetchpriority="high">`;
};
function page(key) {
  const path = key === 'home' ? '/' : '/' + key;
  const seo = c.seo[key] || { title: `${legalSeo[key]} | ${c.name}`, description: `${legalSeo[key]} for ${c.name}, songwriter.` };
  const social = key === 'home' ? { t: `${c.name} | Original Songs & Songwriting Collaborations`, d: seo.description } : { t: seo.title, d: seo.description };
  const person = { '@type': 'Person', '@id': url + '/#person', name: c.name, jobTitle: 'Songwriter', url: url + '/', image: url + '/' + c.hero.image, description: c.about.intro, brand: { '@type': 'Brand', name: 'JC Music', logo: url + '/logo.png' }, email: 'mailto:' + c.email, knowsAbout: c.genres, sameAs: Object.values(c.socials || {}).filter(safeUrl) };
  const graph = [person, ...(key === 'collab' ? [{ '@type': 'FAQPage', mainEntity: faqs.map(f => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) }] : []), { '@type': 'WebSite', '@id': url + '/#site', name: c.name, url: url + '/', publisher: { '@id': person['@id'] } }];
  if (key !== 'home') graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: url + '/' }, { '@type': 'ListItem', position: 2, name: seo.title.split('|')[0].trim(), item: url + path }] });
  if (key === 'music') songs.forEach(s => graph.push({ '@type': 'MusicComposition', name: s.title, genre: s.genre, composer: { '@id': person['@id'] } }));
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(seo.title)}</title><meta name="description" content="${esc(seo.description)}">
${key === '404' || key === 'private' ? '<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="origin">' : `<link rel="canonical" href="${url}${path}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(c.name)}"><meta property="og:title" content="${esc(social.t)}"><meta property="og:description" content="${esc(social.d)}"><meta property="og:url" content="${url}${path}"><meta property="og:image" content="${url}/og-image.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(social.t)}"><meta name="twitter:description" content="${esc(social.d)}"><meta name="twitter:image" content="${url}/og-image.jpg">
<meta name="theme-color" content="#ffffff">${c.searchConsole ? `<meta name="google-site-verification" content="${esc(c.searchConsole)}">` : ''}
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/icon-192.png" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/font-body.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/font-head.woff2" as="font" type="font/woff2" crossorigin>${key === 'home' ? '<link rel="preload" href="/font-serif.woff2" as="font" type="font/woff2" crossorigin>' + heroPreload() : ''}${['home', 'music', 'news'].includes(key) ? '<link rel="preconnect" href="https://i.ytimg.com">' : ''}<link rel="alternate" type="application/rss+xml" title="Julian Chua on Substack" href="${esc(substackHost())}/feed">
<link rel="stylesheet" href="/${CSS}">
<script type="application/ld+json">${ld}</script>
<script>document.documentElement.className='js'</script><script src="/${JS}" defer></script></head>
<body data-ga="${esc(c.analyticsId)}">
<a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="logo" href="/"><img src="/logo-mark.png" alt="JC Music logo" width="133" height="132"><span>${esc(c.name)}</span></a>
<button class="menu" aria-expanded="false" aria-controls="nav"><span class="sr">Menu</span><i></i></button>
<nav id="nav" aria-label="Main">${nav.map(n => `<a href="${n[0]}"${n[2] === ({ 'way-back': 'story', elsewhere: 'news' }[key] || key) ? ' aria-current="page"' : ''}>${n[1]}</a>`).join('')}</nav></header>
<main id="main" tabindex="-1">${pages[key]()}</main>
<footer><div class="wrap foot">
<div class="bio"><a href="/" aria-label="JC Music, home"><img src="/logo.png" alt="JC Music" width="293" height="360" loading="lazy"></a><p>${esc(c.footerBio)}</p></div>
<nav aria-label="Footer"><h2>Explore</h2>${nav.map(n => `<a href="${n[0]}">${n[1]}</a>`).join('')}</nav>
<div><h2>Find me</h2><p class="socials">${socials()}</p><a class="mail" href="mailto:${esc(c.email)}">${esc(c.email)}</a></div></div>
<p class="wrap legalline">© ${new Date().getFullYear()} ${esc(c.name)} · JC Music. All rights reserved. <a href="/privacy">Privacy policy</a> <a href="/terms">Terms and conditions</a></p></footer>
<button type="button" class="fab" data-contact="General Enquiry">Say hello</button>
<dialog id="contact" aria-labelledby="dlg-title"><button class="close" aria-label="Close">×</button><h2 id="dlg-title">Say hello</h2>${form('modal')}</dialog>
<aside id="dock" hidden aria-label="Music player"><div class="bar"><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><p><small id="pstate">Ready</small><strong id="ptitle"></strong></p><button id="pclose" aria-label="Close player">×</button></div><div id="pbody"></div></aside>
</body></html>`;
}

for (const key of Object.keys(pages)) fs.writeFileSync(`${out}/${key === 'home' ? 'index' : key}.html`, page(key));
fs.renameSync(`${out}/private.html`, `${out}/_private.html`); // template, never public

// Static files: only pictures, videos and fonts that a page actually uses are published.
const manifest = JSON.stringify({ name: `${c.name}, Songwriter`, short_name: c.name, start_url: '/', display: 'browser', background_color: '#ffffff', theme_color: '#ffffff', icons: [192, 512].map(n => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) });
const blob = fs.readdirSync(out).filter(f => f.endsWith('.html')).map(f => fs.readFileSync(`${out}/${f}`, 'utf8')).join('\n') + cssText + jsText + manifest + fs.readFileSync(`${SRC}/admin.html`, 'utf8');
for (const f of fs.readdirSync(SRC)) {
  if (/\.(woff2|png|ico|svg|jpe?g|webp|mp3|mp4|m4a)$/i.test(f) && blob.includes(f)) fs.copyFileSync(`${SRC}/${f}`, `${out}/${f}`);
}
fs.copyFileSync(`${SRC}/admin.html`, `${out}/admin.html`);
fs.writeFileSync(`${out}/${CSS}`, cssText);
fs.writeFileSync(`${out}/${JS}`, jsText);
fs.writeFileSync(`${out}/site.webmanifest`, manifest);
fs.writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/music', '/story', '/way-back', '/collab', '/news', '/elsewhere', '/contact', '/privacy', '/terms'].map(p => `<url><loc>${url}${p}</loc></url>`).join('')}</urlset>`);
fs.writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /private/\nSitemap: ${url}/sitemap.xml\n`);
// Public settings the server needs
fs.writeFileSync(`${out}/_config.json`, JSON.stringify({ email: c.email, youtube: c.youtube, substack: substackHost() }));
// Private links: only a fingerprint (hash) of each secret link is stored. Audio goes to a folder the worker guards.
fs.mkdirSync(`${out}/_private`, { recursive: true });
for (const s of privateSongs) if (s.audio && fs.existsSync(`${SRC}/${s.audio}`)) fs.copyFileSync(`${SRC}/${s.audio}`, `${out}/_private/${s.audio}`);
fs.writeFileSync(`${out}/_private.json`, JSON.stringify(privateSongs.map(s => ({
  slug: s.slug, expires: s.expires || '', audio: s.audio || '', html: privateBody(s),
  links: (s.links || []).filter(l => l.hash && !l.off).map(l => ({ hash: l.hash, expires: l.expires || '' })) }))));
console.log(`Built ${Object.keys(pages).length} pages, ${songs.length} published songs.`);
