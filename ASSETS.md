# EXUP v3 — asset manifest

Every third-party asset used by the site, with its source, licence, attribution and processing.
Everything not listed here (geometry of the jet, palms, tarmac, sea, sky, mountains, pool, all shaders, post-processing, sound) is original code written for EXUP.

| Asset | File | Source | Licence | Attribution required | Processing |
|---|---|---|---|---|---|
| Ferrari 288 GTO 3D model | `assets/v3/models/gt.gltf.json` (glTF, embedded buffers) | Sketchfab, author “Randomness” — https://sketchfab.com/3d-models/ferrari-288-gto-e83da098149746b5a3ba6f1661645b09 (supplied by David) | CC BY 4.0 | Yes — credited in the site footer | Badges removed (textures and nose/tail decal geometry), textures to WebP 1024, meshopt compression (5.2 MB → 1.05 MB). Wheels split at runtime so they turn. Trademark note: the model licence does not cover the Ferrari brand; no logo or name is shown, and the footer states EXUP is not affiliated with Ferrari. |
| Venice Sunset HDRI (1k) | `assets/v3/env/venice_sunset_1k.rgbe.png` (RGBE in PNG) | Poly Haven, via the three.js examples repository mirror | CC0 | No (credited anyway) | Used for image-based lighting and reflections only; the visible sky is procedural. |
| X Bot animated figure | `assets/v3/models/figure.gltf.json` | Mixamo (Adobe), via the three.js examples repository | Mixamo terms: royalty-free use inside projects, no standalone redistribution | No | Meshopt compression (2.9 MB → 0.6 MB). Rendered as dark-suited silhouettes for the paparazzi. |
| Presenter film plate “Yanis leaves the GT for the jet” (10 s) | `assets/v3/presenter/arrival.mp4`, `arrival-m.mp4`, `arrival-poster.jpg`, `arrival-end.jpg` | Generated for EXUP with HeyGen Cinematic Avatar (model seedance_2) from Yanis's own digital-twin avatar, prompt by EXUP; video id 1d9ebeacaf1d42c69abaa80ad1dcfd8a | Owned by EXUP (generated on EXUP's HeyGen Enterprise account; HeyGen terms) | No | Audio removed, H.264 CRF 24 (1080p, 3.0 MB) and CRF 26 (960p mobile, 0.6 MB), faststart. Car and jet are generic, no logo or brand (fictional registration on the nacelle). |
| Overhead tarmac miniature and desk images | `assets/v3/presenter/topdown.jpg`, `desk.jpg` | Generated for EXUP with HeyGen create_image (gpt-image-2.6), v3 edits (figurine on the airstair) | Owned by EXUP (HeyGen terms) | No | JPEG q88, 1920×1088. |
| Infinite-zoom images (iris, porthole, pool, phone) | `assets/v3/vortex/*.jpg` | Generated for EXUP with HeyGen, supplied by the EXUP team | Owned by EXUP (HeyGen terms) | No | JPEG q90, 1920×1088. |
| Yanis green-screen plate | `assets/v3/presenter/yanis-gs.mp4` (from `assets/v3/vortex/yanis-greenscreen.mp4`) | HeyGen avatar video of Yanis, supplied by the EXUP team | Owned by EXUP | No | Audio removed, H.264 CRF 23 (0.8 MB); keyed live in the shader. Placeholder for all six languages until the six language videos are supplied. |
| three.js r170 | `assets/v3/vendor/` | https://github.com/mrdoob/three.js | MIT | Licence file kept (`three.LICENSE`) | Unmodified: core, GLTFLoader, RGBELoader, SkeletonUtils, BufferGeometryUtils, meshopt decoder. |
| Fonts (Biffur, Josefin Sans, STIX Two) | `assets/fonts.css` | EXUP brand identity folder | Brand-supplied | — | Base64 in CSS. |
| Brand videos and photos | `assets/video`, `assets/img`, `assets/bg` | EXUP / ANFA Meridian | Owned | — | H.264, CRF 24–25, faststart. |

## Sources that were checked but could not be reached from the build environment

Sketchfab, Poly Haven (direct), ambientCG, Freesound and Quaternius are blocked by the build environment's network allowlist. A higher-fidelity private jet (Sketchfab, CC BY or CC0, downloadable) and real sound recordings (Freesound, CC0) would need to be downloaded by the team and dropped into the project. Nothing was bypassed.
