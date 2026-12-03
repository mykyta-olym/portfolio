# Mykyta Olym, portfolio

Personal portfolio of Mykyta Olym, a software developer in Košice. It presents six public
projects with case studies, written from their repositories: what each one does, how it was
built and what its tests and measurements show.

Live: https://mykyta-olym.github.io/portfolio/

## Stack

- [Astro 7](https://astro.build) with static output: every route is a real HTML file, so
  nested pages work on reload and without JavaScript.
- TypeScript in strict mode for all page scripts and data.
- [GSAP 3](https://gsap.com) with ScrollTrigger, SplitText, ScrambleText, Draggable, Inertia and ScrollToPlugin for the motion system.
- [Swiper](https://swiperjs.com) for the project carousels and continuous tool-logo strip.
- [Typed.js](https://github.com/mattboldt/typed.js/tree/v2.1.0) for navigation typing and its persistent cursor.
- [Three.js](https://threejs.org) for the photographic About field, adapting the reference's camera and curved-plane motion.
- Plain CSS with design tokens in `src/styles/tokens.css`; component styles are scoped.
- Self-hosted Inter, Inter Tight, Figtree and IBM Plex Mono from Fontsource (SIL OFL).
- Vitest for unit tests, Playwright and axe-core for end-to-end and accessibility tests.

About loads WebGL on demand and pauses its renderer when idle, offscreen or in a background tab.
Other reference animations ship as video and animated WebP; the laptop banner is a still image.
Sources and the laptop edit prompt are in [ASSETS.md](ASSETS.md).

## What is on the site

- Home: the reference's synchronized four-beat loader, the monochrome hero loop, a scroll-linked line reveal,
  a two-sided orbit of process photographs and short explanations, disciplines with matching examples, a laptop showcase, selected
  projects with Swiper image strips, contact and FAQ, and a footer that reveals itself
  under the page with a pixel wordmark that reacts to the pointer.
- Work: all six projects.
- Case studies: ready-made photographic backgrounds with restrained scroll motion, a sticky panel with stack, key numbers and tabbed sections next to a column
  of real visuals: screenshots, verbatim code, diagrams and charts drawn from each repository.
  One next-project link follows each case, without repeating three complete project galleries.
- About: a draggable field of eight licensed photographs of code, planning and computing equipment, a short prologue and working principles.
- Contact: the reference's animated cubic background and paper cards, with Mykyta's links and email copy control; a 404 page.

Page changes use four rising white bands over the live document. Visible foreground content
fades and rises briefly from its current state using native Web Animations; additive movement
preserves an entrance or drag already in progress. The outgoing video's playback and background
motion continue during the cover, before normal navigation. History restoration cancels the exit effects. With
`prefers-reduced-motion` all of this becomes static, and the content is complete without
JavaScript. Internal returns to home use the page transition without replaying the first-load
sequence. Navigation, social links and calls to action have contextual hover labels; portrait
buttons reveal the actual photo in colour. Back to top uses an interruptible eased scroll and
only moves keyboard focus after arrival.

Text lines and section layouts are prepared while the cover is still present. Entrances start
140 ms after the bands begin to leave (330 ms into the loader's exit on the first visit), so the
page rises as it is uncovered instead of opening empty. Everything on the first screen enters
with the page, including content near its bottom edge; further down, GSAP line and fade reveals
share one viewport threshold. Completed headings stay visible after reflow, and navigation typing
reserves its width while the cursor moves. The footer rows rise into place, tied to the scroll,
while the page slides off them; the 404 page and the next-project link have the same entrances.
Related elements enter with a short stagger and finish together after 440 ms.
Scroll-linked text and the picture frame follow the native scroll position directly.
Hover labels and their arrows share a 220 ms CSS transition that reverses from its current
position, and process cards finish their return flip before the orbit resumes.

Touch layouts play line entrances when paragraphs enter the viewport. Text stays readable
after scrolling back. The six process cards use a faster entrance with smaller flips.
Phone project strips show one centered image, native horizontal scrolling,
44 px previous/next buttons, a slide count and a swipe hint. The Selected Work introduction
follows scrolling on desktop. Project names, descriptions and previews enter as rows, and
the number and text of each About principle finish their entrance together.
On wide desktops with a fine pointer, What I Do changes examples as you scroll and the
showcase opens full-bleed before shrinking into a frame. The caption appears over the image
and follows the top of the frame. Smaller and touch screens present the examples and framed
artwork in normal document flow. Reduced-motion mode shows the same content without the scroll
effects. The contact backdrop uses a still image on touch screens and
with reduced motion. About keeps
its original free-moving photographic field. The title and photographs enter together when the
textures are ready. Slow loading lets the title appear early. During a drag, the title follows
the field's momentum within its bounds and clears its slight blur as it settles.
Dragging becomes available when the photographs finish entering. Slow textures (2.5 s)
or GPU context loss switch to decoded HTML photographs with the same gentle entrance, without
a late swap back to another layout.
Astro's built-in hover prefetch warms internal pages. The navigation pill expands into one
opaque black menu panel. A moving clip reveals the panel at its final size while its links enter.
The menu video starts after the entrance on desktops, and touch screens use its poster.
The background stays in place and becomes inert until closing finishes. Overlay scroll locks
also cancel an active return-to-top or card-centering scroll. Project strips retain each image's native proportions.

## Existing solutions and application code

| Interaction                               | Implementation                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| Typing, erasing and cursor                | Typed.js 2.1.0                                                                             |
| Responsive text lines and decoding labels | GSAP SplitText and ScrambleTextPlugin                                                      |
| About pointer input and momentum          | GSAP Draggable and InertiaPlugin; Three.js renders the reference's curved image field      |
| Pointer label                             | GSAP quickTo; no separate animation loop                                                   |
| Return to top                             | GSAP ScrollToPlugin                                                                        |
| Image strips and continuous logos         | Swiper, A11y, Mousewheel and Autoplay                                                      |
| FAQ                                       | Native details/summary, CSS details-content and interpolate-size; no JavaScript controller |
| Tab panel height                          | CSS Grid keeps all panels in one cell; no measuring or ResizeObserver                      |
| Full-size images                          | Native dialog, CSS entry/exit, decoded image swaps, captions and keyboard controls         |
| Navigation                                | CSS transforms on four DOM bands, then normal document navigation                          |

The remaining application code supplies content, accessible controls, cleanup, reference timing
and composition. The personalised pixel mark, canvas wordmark and Three.js scene still need
their own drawing code. Unsupported CSS features retain the native content and controls;
FAQ opens immediately if size interpolation is unavailable.

## Running it

Node 24 (22.23 or later) and npm.

```sh
npm ci
npm run dev        # http://localhost:4321/portfolio/
npm run build      # static site in dist/, then checks links, assets and copy
npm run preview
```

Checks:

```sh
npm run check         # astro check (TypeScript)
npm run lint          # ESLint
npm run format:check  # Prettier
npm test              # Vitest unit tests
npm run test:e2e      # Playwright, desktop and mobile projects, against the built site
npm run verify        # all of the above in order
```

Both local and CI end-to-end tests use Google Chrome, including its
[media codec support](https://playwright.dev/docs/browsers#media-codecs),
for the H.264 playback and transition checks. Those checks run with one worker to measure active
video playback consistently. The remaining end-to-end checks run in parallel.

## Media

Production media is committed; the build does not fetch media from other sites or run a renderer.
See [ASSETS.md](ASSETS.md) for reference assets, stock footage, reduced-motion stills and credits.
The scripts below preserve the original local media-generation workflow; the new hero, menu,
contact background and laptop image use the sources documented there.

| Script                      | Produces                                                                        | Needs                                           |
| --------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------- |
| `render/render.mjs`         | Frames of the three.js scenes in `render/scenes`, rendered in Chrome on the GPU | Chrome                                          |
| `encode-video.mjs`          | H.264 and VP9 loops and a poster from rendered frames                           | ffmpeg                                          |
| `cards/render-cards.mjs`    | Project presentation plates, real screenshots and source-derived diagrams       | Chrome, sibling repositories and local captures |
| `capture/record-garden.mjs` | An optional Garden gameplay capture                                             | Chrome, ffmpeg, the game repository             |
| `social/render-social.mjs`  | Favicons and the social preview image                                           | Chrome                                          |

Example, the hero loop:

```sh
node scripts/media/render/render.mjs --scene blocks --variant landscape --w 1920 --h 1080 --frames 300
node scripts/media/encode-video.mjs .media-cache/blocks-landscape public/media/hero/hero-1080
```

The renderer averages sub-pixel jittered frames for anti-aliasing and blurs with a gather
depth-of-field pass, so each 1080p frame takes about 1.6 s on an Intel UHD 630. Every wave
in the scene completes whole cycles per loop, so the video repeats without a seam.

The current project plates use `cards/presentations.mjs`. Run
`node scripts/media/cards/render-cards.mjs [projectPrefix]` to render them at 2400 x 1500.
GitPulse and Garden require the actual screenshots listed in that manifest under
`.media-cache/project-captures/`. These are presentation assets, not fabricated app screens.
The full-resolution plates open in the case study image viewer; Garden also has a
user-controlled gameplay recording. See ASSETS.md for provenance and result sources.

## Performance measurement

Run `node scripts/qa/measure.mjs <url> --width 2560 --height 1440` against a production preview.
The script records LCP, CLS, frame intervals while scrolling, and video frame drops on the
machine's real GPU. `--throttle` adds 4x CPU slowdown and a 1.6 Mbps, 150 ms network.

The loader follows the reference's 3 s choreography: 00, 36, 78, then 99 percent, synchronized
with the mark. It can hold the last beat while assets settle, up to 4 s. Slow or data-saving
connections do not wait for video buffering. The About field measured 16.7 ms median and
16.8 ms p95 frame intervals at 2560×1440 on an Intel UHD 630, with no idle draws before or
after interaction. These are lab measurements on one machine, not field data.

## Project structure

```text
src/
  pages/            routes: home, work, work/[slug], about, contact, 404
  layouts/          BaseLayout: head, navigation, menu, footer, page cover
  components/       sections, case study, about, navigation, loader, ui
  data/             profile, projects, FAQ, principles, navigation (typed content)
  scripts/          app entry, core (GSAP setup, stage, motion), loader, text, modules
  styles/           tokens, base, utilities
  assets/           images processed at build time (project visuals, renders, avatar)
public/media/       videos and posters
scripts/
  media/            offline rendering, cards, gameplay capture, social images
  qa/               performance measurement
  validation/       post-build checks for links, assets, headings and punctuation
tests/
  unit/             Vitest
  e2e/              Playwright and axe-core
```

Each section that needs behaviour declares it with `data-module`, and `src/scripts/app.ts`
loads that module on demand. Modules return a cleanup function.

## Deployment

`.github/workflows/deploy.yml` runs the checks, unit tests, build and end-to-end tests on
every push and pull request, and deploys `dist/` to GitHub Pages from `main`. The site is
served under `/portfolio/`; set `SITE_BASE=/` to build it for a domain root.

## Credits

Media sources, original ownership and the laptop image edit are documented in [ASSETS.md](ASSETS.md).
Screenshots of Garden of Lost Paths show third-party art credited in that repository: the
city game tileset by Withering Systems and Comigo UI elements (CC BY 4.0), and CC0 assets.
Fonts are under the SIL Open Font License. GSAP is used under its standard no-charge
license.

## License

The code is MIT licensed, see `LICENSE`. Project screenshots and the avatar are not covered
by that license.
