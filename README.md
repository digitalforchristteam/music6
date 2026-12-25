# Julian Chua – songwriter website

## What is in this download
One folder, with every file directly inside it. There are no folders inside the folder.

| File | What it is |
|---|---|
| `content.json` | Your words and settings. |
| `styles.css`, `app.js` | The look and the behaviour. |
| `admin.html` | The `/admin` page for everyday changes. |
| photos (`photo-*.webp`), clips (`clip-*.mp4`), fonts (`font-*.woff2`), logos and icons | Pictures, videos and fonts. |
| `build.js` | Turns these files into the finished website. Cloudflare runs it for you. |
| `worker.js` | The small server part: contact form, live YouTube and Substack feeds, private song links, speed and security settings. |
| `wrangler.jsonc`, `package.json` | Tell Cloudflare the project name (`music1`) and how to build. |

You never have to open these. Use the `/admin` page for everyday changes.

## Speed, built in
- Every picture comes in two sizes. Phones get the smaller one automatically, and pictures below the top of the page load only when you scroll to them.
- Pictures, videos and fonts are kept in the visitor's browser (a week to a year), so repeat visits are almost instant. The style and script files carry a fingerprint in their names, so updates still arrive straight away.
- Only pictures, videos and fonts that a page uses are published.
- Videos start loading only when they come into view and pause when they leave.
- Latest YouTube and Substack posts are refreshed from the source every 15 minutes for all visitors.
- Instagram, TikTok and Facebook boxes are live widgets from those sites, so they always show their newest posts.

## 1. Put it on GitHub (5 minutes)
1. Unzip the download on your computer.
2. On github.com press **+ → New repository**. Name it `julian-chua-website`, choose **Private**, press **Create repository**.
   Private matters: hidden songs and unfinished lyrics are stored in this repository.
3. Click **uploading an existing file**, open the unzipped folder, select **every file inside it**, drag them all in and press **Commit changes**. Drag the files, not the unzipped folder itself, so that `wrangler.jsonc` sits at the very top of your repository.

## 2. Publish with Cloudflare
1. Sign in at dash.cloudflare.com → **Workers & Pages → Create application** → import / connect a **GitHub** repository.
2. Allow access to `julian-chua-website` and select it.
3. Project name: `music1` (it must match the `name` in wrangler.jsonc exactly). Leave **Build command** empty. Deploy command: `npx wrangler deploy`. (The build step is already set up inside `wrangler.jsonc`.)
4. Press **Save and Deploy**. After a minute or two you get an address ending `workers.dev`.

## 3. Switch on the contact form (do this straight away)
1. On your live site, send yourself a test message from the Say hello page. The first one shows an error. That is expected.
2. FormSubmit (a free service) emails **julian.chua.music@gmail.com** an activation link. Check spam. Click it.
3. Send another test and confirm it arrives. Activation is per website address, so repeat this after adding your own domain.

### Optional upgrade: Resend and Turnstile (more reliable, with CAPTCHA)
1. Sign up at resend.com **using julian.chua.music@gmail.com** and create an API key.
2. Cloudflare → your project → **Settings → Variables and Secrets** → add a **Secret** named `RESEND_API_KEY`.
3. Once you own a domain and verify it in Resend, add `FROM_EMAIL`, for example `Website <hello@yourdomain.com>`.
4. For CAPTCHA: Cloudflare → **Turnstile** → add your site. Add the secret as `TURNSTILE_SECRET_KEY`, and paste the site key into Admin → SEO & settings. Do both together.

## 4. Admin access (adding songs, no code)
Open `yoursite/admin` and sign in with your **ID and password**. They live in your Cloudflare D1 database (already linked in `wrangler.jsonc`), and the database sets itself up the first time you sign in. Change your password under **Admin → Account** straight away.

The first time only, the admin asks you to connect your website files so it can save changes:
1. github.com → your photo → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Repository access: **Only select repositories** → your website repository. Permissions → **Contents: Read and write**.
3. Choose an expiry date, generate, copy the token, and paste it into the admin together with `yourname/repository-name`.

After that you only need your ID and password, on any device. Every message sent through the website is also saved in **Admin → Messages** as a backup copy (attachments only go to your email).

## Everyday tasks (all in /admin)
| To do this | Go to |
|---|---|
| Add a song | Songs → + Add song → fill in → untick **Hide from website** → Publish changes |
| Feature or reorder | Songs → tick **Feature**, or **Move up / Move down** |
| Change biography or photos | Home & About tabs |
| Swap the photos on each page | Photos tab; chapter photos are in Home & About → Story chapters |
| Add a release or collaboration | Credits → + Add credit (the section appears once there is one) |
| Social links, email, YouTube, Spotify | Links & contact |
| Genres, moods, styles | Categories (after renaming one, re-select it on affected songs) |
| Page titles, descriptions, domain | SEO & settings |

Always press **Publish changes**, then wait 1–2 minutes and refresh.
For the persistent music bar across pages, upload an MP3/M4A (under 20 MB). YouTube and Spotify links work too.
Never re-upload the original `content.json` to GitHub: it would replace your edits.

Your two video clips (`clip-*.mp4`) play silently on the home and Story pages.

## YouTube (optional automatic feed)
1. At console.cloud.google.com create a project → **APIs & Services → Library** → enable **YouTube Data API v3** → **Credentials → Create API key**. Restrict it to that API.
2. Cloudflare → project → Settings → Variables and Secrets → add secret `YOUTUBE_API_KEY`.
3. Admin → Links & contact: paste your channel link, tick **Show Latest from YouTube**, publish.

New videos appear within about an hour in a separate "Latest from YouTube" list (24 newest public uploads). They are never added to your song catalogue unless you use **Import videos from YouTube** and unhide them.

## Spotify
Spotify has no automatic sync here. In Spotify choose **Share → Copy link** and paste it into a song, or into Links & contact → Spotify players. Visitors may only hear previews unless signed in to Spotify.

## Your own domain
Buy one (Cloudflare → Domain Registration is simplest) → project → **Settings → Domains & Routes → Add → Custom domain**. Then put it in Admin → SEO & settings → Your domain.
Then add it at search.google.com/search-console, submit `/sitemap.xml`, and paste the verification code into Admin.
Google Analytics: paste your `G-` ID into Admin; visitors are asked for consent first.

## Costs
GitHub, Cloudflare, FormSubmit, Resend and the YouTube API all have free tiers that should cover a portfolio site (check current limits). A domain is a yearly fee.

## Maintenance and backups
GitHub keeps every past version (open `content.json` → **History**). Every few months: play each song, send a test message, check links, renew the GitHub token when it expires.

## After launch, check
- [ ] Contact form arrives in Gmail
- [ ] Every song plays on your phone
- [ ] Share the link to yourself on WhatsApp: the preview image shows
- [ ] pagespeed.web.dev scores (not yet measured)

## Before pitching
- Register your songs (for example with PRS for Music in the UK) and keep dated copies before publishing lyrics.
- Lead with your three strongest songs and tick them as Featured.
- In outreach emails, link straight to a genre: `yoursite/songs?genre=Country`.
- Have the privacy policy and terms checked by a professional; they are a starting template.


## Private song links (for A&R people, artists and producers)

Each song can have its own hidden page that only people with a secret link can open.
It is not in the menu, not on the Music page and not searchable on Google.

1. Open `/admin` and sign in. Choose the **Private links** tab.
2. Press **+ Add a private song**. Fill in the title, add an MP3/M4A file (best for privacy) or an unlisted YouTube / Spotify link, and a short description.
3. Under **Secret links for this song**, type who it is for (for example "Sam at Sony A&R") and press **Make a new secret link**.
4. Copy the link that appears. It is shown only once, for safety.
5. Press **Publish changes**, wait 1 to 2 minutes, then send the link.

The link looks like `https://yourdomain.com/private/song-name/secret-code`.
You can turn any link off, delete it, or set the whole song to switch off on a date. Each person can have their own link, so you can cancel one without affecting the others.
Only a fingerprint of each secret is stored, so even if your repository were seen, the links could not be read from it. A private (not public) GitHub repository is still the safest choice.
Anyone who has a live link can open the page, so send it only to the person it is meant for.

## Music page: "Melodies in the moment"

The Music page shows up to 8 videos (4 across, 2 rows) from your YouTube channel whose title contains **Melodies in the moment**. No other videos appear there.
Change the wording in the admin under **Links & contact**. Without a YouTube API key it shows your 15 newest videos that match; add the key (see "YouTube") to search your whole channel.

## Spotify

Until your music is released, the Music page shows a "Coming soon to Spotify" card. When you are ready, paste your Spotify artist or playlist link in the admin under **Links & contact** and the real player replaces it.
