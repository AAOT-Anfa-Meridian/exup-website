> **This README describes the old v2 site.** For the current site (v3, live on exup.world), read `CLAUDE.md`.

# EXUP website

**Speak to anyone.** Static website for EXUP by ANFA Meridian. English with a French toggle.

## Pages

| File | Page |
|---|---|
| `index.html` | Homepage: Speak to anyone, Outreach is human again, Every channel / Every language, demo, Your network is gold, How do we manage to do this with EXUP?, Book a call, testimonials, FAQ, contact |
| `story.html` | Our story: How EXUP was born, founder bios, The distance between two people |
| `problem.html` | The problem: Nobody answers anymore |
| `trust.html` | Trust: 30× more replies, compliance, certifications and frameworks |

Open `index.html` in a browser to view the site locally. No server or install is needed.

## Editing

The four pages are generated. Do not edit them directly.

1. Edit the sources in `src/`:
   - `index.src.html`: shared styles, scripts, nav, footer, French translations (the `FR` object), the old sections
   - `hero2.html`: the "Speak to anyone" hero
   - `v2.sections.html`: the homepage scroll sections
   - `home.after.html`: testimonials, story and trust cards, FAQ, contact
   - `story.add.html` and `trust.add.html`: the new sections on the Our story and Trust pages
2. Rebuild: `python3 src/build.py`
3. Commit the sources and the rebuilt pages together.

Text that changes with the EN / FR toggle has a `data-i18n` key. Its French version lives in the `FR` object in `src/index.src.html`.

## Settings

- Calendly: `CALENDLY_URL` in `src/index.src.html`
- Demo videos per language: `assets/video/yanis-{en,fr,es,ar,zh,ja}.mp4` (540×960). When you replace them, bump `?v=3` in `src/index.src.html` so browsers drop the cached copies.

- "Your network is gold" section: background loop `assets/video/plane-bg.mp4` (desktop, 16:9) and `plane-bg-m.mp4` (mobile, 9:16), and the full letter film `plane-film.mp4` with sound.

## To do

- Pages for the footer links: Privacy Policy, Terms of Service, Cookie Policy, DPA
- `assets/bg/pool.jpg`: the background of "See it land" on the Our story page
