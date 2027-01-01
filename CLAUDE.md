# EXUP website — guide for Claude Code

Static site for EXUP (ANFA Meridian): founder-led outreach with a personal AI video. English, with a French toggle.
Live at **https://exup.world**. The team speaks French: reply in French unless asked otherwise.

## Branches and deploy

- **`v3-reimagined` is production.** Netlify (project `exup-world`, team "benchekroun's team", Yanis's account) deploys every push to it on exup.world, in about a minute. There is no build step on Netlify: the committed HTML is what ships.
- Never push to `main`. Never touch the other Netlify projects in that team.
- Big or risky changes: work on a separate branch first and show the team before merging into `v3-reimagined`.
- `backup-live-engine-film` keeps the previous home page (the live WebGL film engine).
- Netlify settings (domain, DNS, badge) are changed by the team in the Netlify UI. Never type their credentials.

## How the pages are built

The `.html` files at the repo root are **generated**. Do not edit them.

1. Edit the sources:
   - `v3/pages/<page>.html`: one file per page, starting with meta comments (`TITLE`, `DESC`, `BODY`, `PAGE`, `THEME`, `FROM`, `JS`, `MODULE`).
   - `v3/head.html`, `v3/chrome.html` (header and menu), `v3/foot.html` (footer): shared by every page.
2. Rebuild from the repo root: `python3 v3/build.py`. It also writes `sitemap.xml` and `robots.txt`, injects SEO (meta, Open Graph, JSON-LD), and adds `?v=<hash>` to local JS and CSS so browsers drop stale copies.
3. Commit the sources and the rebuilt pages together.

Pages in the menu, in order: `why.html` (Why EXUP), `how.html` (How it works), `for.html` (For who & for what), `trust.html` (Trust & compliance), `faq.html` (FAQ). Then the orange **Book a call** button, which opens `CALENDLY_URL` in `assets/v3/exup.js` (`https://calendly.com/benchekroun-anfameridian`).
`PUBLIC` in `v3/build.py` lists the pages in the sitemap. The old `home.html`, `story.html` and `problem.html` still build but are 301-redirected in `netlify.toml` (home → how, story/problem → why).

### The quiet pages (Dec 2026)

- The menu pages are short, one or two screens, in the art direction of the LinkedIn posts: `body.da` (warm black, cream Bifur titles, italic lines, no orange rules). Each page adds its own class (`why-da`, `how-da`, `for-da`, `trust-da`, `faq-da`) for its photo layout; photos live in `assets/img/da/` (a wide one for computers, a tall one for phones).
- The full older texts are kept in `blog-sources/` (404 on the site) for the blog.
- Footer: the paper invitation and Yanis' video (`assets/v3/yanis-reveal.mp4`). `FOOT_H` in `v3/build.py` gives a page its own invitation line (How it works: "Let's make you grow."), `FOOT_BARE` drops the block (Trust).
- Effects: `ripple.js` (Why EXUP photo ripples under the mouse), `sun.js` (For who: the mouse is a sun), the How it works swirl of process videos and the FAQ title entrance (in `exup.js` / `exup.css`). Page loader: the EXUP signature writes itself (`.intro .in-logo`).

- For who, second part: "One street. Every door." (`assets/v3/street.js`, real estate). A 3D street built in code (three.js, loaded only when the section comes near), driven by the scroll: the letters fly to the doors, the houses light up, the FOR SALE sign turns to SOLD, and the lights sign EXUP in the sky. The three steps show real video messages (`.st-msg`: `sarah.mp4` with the listing photo `assets/img/listing.jpg` under it, `millers.mp4`, `james.mp4`); `street.js` plays each one, muted, while its text is up, and a click gives the sound. Texts are `st.*` (HTML + `fr.js`); camera stops in `K`, text timings in `STEPS`. Without WebGL the texts stack.

- How it works: the three riders leave the photo when the page scrolls and gallop to the play button of Yanis' video (`assets/v3/riders.js`). The photo without riders (`riders-clean.jpg`, `riders-m-clean.jpg`) comes from `tools/riders/clean.py`; the horse and rider model (`assets/v3/rider.bin`) is sculpted by `tools/riders/model.py` (no outside model): `python3 tools/riders/model.py assets/v3/rider.bin`, then bump `rider.bin?v=` in `riders.js`. If the riders photos change, update `PHOTO` in `riders.js` (where the hooves stand) and remake the clean ones. The route is `road` in `layout()`; it goes down between the three steps, behind their cards (`q` keeps the pace and the ending the same whatever the length of the road).
- How it works, under the photo: three steps (`.wk`, `assets/v3/steps.js`, texts `wk.*`): You pick the names (data enrichment: a name of the list, its card that fills in with role, news and channel, then the message that uses the news, in orange in both places), Your clone says them (one portrait, then three), They press play (letters to LinkedIn, Email, WhatsApp; logos from `assets/v3/presenter/ch/`, never turned or recoloured). The names in the messages are invented.

### Text and translations

- Text that changes with EN / FR has a `data-i18n="key"`. The English is in the HTML; the French is in `assets/v3/fr.js`. Add both for any new text.
- Titles use the display font `assets/fonts/biffur.woff2`. Its French accents were rebuilt by hand (É È Ê Ë À Â Î Ï Ô Ù Û). If you replace the font, check French titles. Bump `?v=` on the font in `v3/head.html` when it changes.

### Styles and scripts

- `assets/v3/exup.css` (site), `assets/v3/chapters.css` (the film page), `assets/v3/exup.js` (site behaviour: menu, language, lazy videos with `data-src` + `data-inview`, Calendly).
- Media under `assets/` is cached for a day by browsers (`netlify.toml`). When you replace a media file, change its URL (`?v=2`, `?v=3` …).

## The home page: the intro film

`index.html` (source `v3/pages/index.html`) plays **one pre-rendered video** with live text on top: `assets/v3/film.js`.

- The booking card at the end (`.pr-sheet`) is an invitation sealed in red wax, like the envelope earlier in the film: "Pick your 15 minutes.", three facts, the Calendly button, Yanis's signature (`assets/img/people/yanis-film.jpg`).
- Videos: `assets/v3/film/film.mp4` (1920×1080, desktop) and `film-m.mp4` (720×1480, portrait phones). Each has a poster `.jpg` and a cue sheet `.json` (when each title appears and leaves, when Yanis speaks, when the booking card slides up).
- The story runs back after Yanis' intro (61.6 s): during "… Let me show you how." the picture crossfades onto the phone in David's hand in the pool (31.9–32.4 s; the line ends over it), that shot played in reverse up the dive to the cabin porthole, sped up in the middle (`VMAX` in `reverse.py`), where Yanis' ending ("Hey you …") is already in the porthole, talking; the porthole opens out to full frame (45.8 s) and the booking card comes up. Once he has finished speaking, he dissolves into the dance (no sound, the music carries it), under a short burst of the code look drawn live by `film.js` (`code.pulse`, keyed on the last voice cue), framed like him at first, then easing back to full figure.
- The digital look (from `/demo/`, in `film.js`): press and hold with the mouse shows a lens of code; a finger leaves a trail of code (the page still scrolls); three quick clicks or taps switch the whole film to code and back, and while switched, pressing shows the real picture. A WebGL canvas over the video, drawn only while something shows.
- On a phone, a tap on the film gives it a boost: 2.6× for about a second, then back to its pace (not near the end card). A swipe still just scrolls.
- The titles are real text (`COPY` / `COPY_X` in `film.js`, EN + FR), animated by `chapters.css`.
- One clock, the video's. The film moves with the scrub line (drag the point) or the wheel; at the end the wheel scrolls the page on. On a phone a swipe up on the film never seeks (seeking on every finger move made Safari stop and jump): it speeds the film up while the page holds still, and only a strong flick or a long drag (300 px) carries the page down past the film; the film plays on by itself, rests while scrolled out of view and goes on when back. A corner of the paper invitation peeks at the bottom (`.pr-peek`, phone and computer, in place of "Skip intro"); a click jumps to the start of Yanis' ending (his last voice cue), then the booking card comes up. The gate: "Click to begin" ("Tap to begin" on a phone) shows at once while the signature writes itself, and without a click the film starts by itself 2.5 s later; if the browser refuses the sound, "Activate the vibe here" pops over the sound button. While a finger drags the scrub line, Safari uses `fastSeek` (keyframes), and the exact frame is set on release.
- Yanis's voice is inside the video. The music (`assets/v3/presenter/music.mp3`) plays through a Web Audio buffer, never a media element: an iPhone lets only one media element make sound, and the video holds it. It dips while Yanis speaks.
- After replacing the films, bump `data-v` on `#pres` in `v3/pages/index.html`.

### Re-baking the intro film

The film is captured from the old live engine (`assets/v3/presenter.js` + the plates in `assets/v3/presenter/`). Tools are in `tools/film/`. They need Playwright with Chromium, ffmpeg, numpy and opencv (`opencv-python-headless`).

Compress once: every step before the last keeps a near-lossless file (CRF 10), only `reverse.py` makes the film that ships (CRF 23 desktop, 26 phone: about 35 MB / 21 MB). Each lossy pass in between costs detail that does not come back.

Better plates (Dec 2026): five plates were rebuilt from the generator's original exports (arrival, crane, dive, yanis-gs, yanis-end; the 1280×720 ones upscaled to 1920×1080, lanczos). They are kept out of git, on David's Mac in `~/Projects/exup-film-sources/plates/`. Before capturing, copy each over both `assets/v3/presenter/<name>.mp4` and `<name>-m.mp4`; after, `git checkout -- assets/v3/presenter/`. The descent plate in git is already better than its original (re-framed and slowed), so it stays.

1. Bring back the engine page for the capture only (do not commit it):
   `git fetch origin backup-live-engine-film:backup-live-engine-film; git show backup-live-engine-film:v3/pages/index.html > v3/pages/engine.html && python3 v3/build.py`
2. Serve the repo with Range support: `python3 tools/film/serve.py . 8777`
3. Capture (about 0.4 s per frame on David's Mac, the two in parallel take about 20 min). The phone film is rendered at 1.5× (1080×2220) with the same page layout:
   `python3 tools/film/record.py 1920 1080 30 150 /tmp/bake_d`
   `DSF=1.5 python3 tools/film/record.py 720 1480 30 150 /tmp/bake_m m`
4. The dive from the cabin porthole to the pool (39.6–47.6 s, original timeline): the picture ripples and the three channel icons swirl. Re-shoot that stretch without the icons, then composite:
   `FROM=1180 TO=1440 HIDE_EXTRA='.pr-chan .ch' python3 tools/film/record.py 1920 1080 30 50 /tmp/re_d` (and `DSF=1.5 … 720 1480 … /tmp/re_m m`)
   `python3 tools/film/swirl.py /tmp/bake_d /tmp/re_d /tmp/sw_d` (and the `_m` set)
5. Cut the 3.4 s where the overhead plane holds still before the dive: `python3 tools/film/cut.py /tmp/sw_d /tmp/cut_d 450 552 10` (and `_m`)
6. Encode (near-lossless, an intermediate): `python3 tools/film/bake.py /tmp/cut_d /tmp/hq/film 10` and `python3 tools/film/bake.py /tmp/cut_m /tmp/hq/film-m 10`. Its `.json` must match the forward cue sheet at c6d688b. The hand timings of the opening lines live in `bake.py`.
7. Clouds (11.9–16.4 s): they build up slowly from the start of the climb, cover the whole frame from about 14.2 s, hide the jump where the still overhead plane cuts to the porthole dive (15.13 s), and open onto the porthole before the seal (16.4 s). Serve the repo on :8766, then `python3 tools/film/clouds.py /tmp/hq/film.mp4 /tmp/film.mp4 11.9 16.4 14.4 15.3 15.13 10` (start, end, fully covered, starts clearing, cut to hide, CRF; same for `film-m`). The cloud bank is `tools/film/clouds.html` (three.js, transparent background, coverage curve set in its URL). Run it on films without clouds only, never twice on the same file. Length and cues do not change.
   The dance after his ending lives in his closing plate: `python3 tools/film/dance.py <yanis-end.mp4> <dance.mp4> <out.mp4>` keys the dance onto the ending's key green and dissolves into it once he has spoken; the result (`yanis-end-dance.mp4` in the plates folder) is what goes over `yanis-end(-m).mp4` before capturing.
8. Re-cut so the story runs back, and encode the film that ships: `python3 tools/film/reverse.py /tmp/film.mp4 /tmp/film-r 23` and `… /tmp/film-m.mp4 /tmp/film-r-m 26` (needs numpy, and the forward film's own `.json` next to it: copy `film.json` to `/tmp/film.json` and `film-m.json` too). It redraws the engine's card move (full frame → porthole) with Yanis' ending inside, using the card geometry from `presenter.js`, timed on the film itself. Copy the `.mp4`, `.json` and `.jpg` back. Run it on the forward film only, never on a film already re-cut; the forward v4 film is in git at c6d688b.
   Hair holes in the dance (Dec 2026): the key left small see-through spots at Yanis' temple. They were closed on the shipped films only: PNG frames from 49.5 s to the end through `tools/film/hairfix.py`, that ending re-encoded with the same x264 settings and CRF (so the headers match), and joined to the untouched first 49.5 s by stream copy. Run it again after any re-bake.
9. Delete `v3/pages/engine.html` and `engine.html`, bump `data-v`, rebuild, check, commit.

## Rules the team set

- Only legally sourced, commercially permitted assets. Do not bypass sign-ins or download restrictions. No paid purchase without the team's approval.
- Record every asset in `ASSETS.md`: source, licence, attribution, optimisation.
- Exception the team chose knowingly: the music track has no licence (noted in `ASSETS.md`).
- Ask before major changes. Keep changes on target and business-focused.

## Checking your work

- Serve locally (`python3 tools/film/serve.py . 8766`, any port) and open the pages, desktop and phone width (390×844).
- The film: it starts after the gate, the titles appear, dragging and the wheel move it, and the booking card and Replay appear at the end.
- No console errors. French: switch FR and check the titles show their accents.

## To do (decided, not built yet)

- **Client journey on the site.** Four steps to show (where and in what order still to decide):
  1. Audit of the client's niche for a successful outreach, plus the regulation of their sector.
  2. The cloning session.
  3. Validation of the avatar and of the client's connections project.
  4. Analysis of the niche: which videos work there.
  Open questions: replace the four steps on How it works, add a section, or make a new page; and whether the niche video analysis belongs at the start, with the audit.
- **The Journal (blog, for SEO), real estate first.** 12 articles agreed with Yanis on 23 Dec 2026; the full decisions are in the claude.ai project doc `claude/exup-journal.md`. Rules for anything written for it:
  - Authors and order: 1 strong + 2 short articles a week. Week 1: 01 *HeyGen for real estate agents* (David), 05 *Real estate follow-up scripts, rewritten for video* (David), 07 *Home anniversary messages from a realtor, on video* (Yanis). Week 2: 02, 06, 10. Week 3: 03, 08, 11. Week 4: 04, 09, 12. Waiting for David to confirm the order.
  - Titles stay as in the plan. Use *ai avatar for realtors*, *personalized video real estate*, *video prospecting real estate*, *video email real estate* in the text, never as titles.
  - Marc de Longeville may be named: broker at Sotheby's International Realty, Los Angeles. No figures about him. He is the only client named for now.
  - The 30×: our result against cold written outreach, always with one clear sentence on the method (which channels, compared with which written campaigns). The How it works note does not say this yet.
  - Show the result and the journey (5 steps: scan the person, one message per prospect, videos generated in series, sent on LinkedIn and email, followed on a dashboard), a sped-up batch-generation clip, 3 videos side by side for 3 prospects, a dashboard screenshot with blurred or fictional data. Never show prompts, technical settings, client data or costs.
  - Cover the 5 questions agents ask: is it safe, do people realize it's AI, does it help me scale, is it fully personalized, is it being adopted.
- Pages for the footer's legal links (privacy, terms, cookies, DPA) if not yet done.
- Content check: one place says a 2-minute recording, the FAQ says a 30-minute session. Pick one.
