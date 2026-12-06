# kodachi.dev: how the site is laid out and how it works

Last brought up to date on 2026-11-17, at the end of a session that put the projects back on the earlier lensed sky and gave it the horizon and the movement of the owner's reference video. This is the one document that describes the site; read it before changing anything. The code's own comments go further into each file.

## The top of the page, rebuilt on 2026-11-28 (read this first)

The owner gave two pictures (`uiref.png`, `characterref.png` in the repo root) and asked for the whole purple top of the site to be remade after them, with the lines round the character running down the page on scroll (as the ribbons do in `reference.mp4`) and a way of their own into the tan part. What was built, all uncommitted in the working tree of `main` and seen by the owner only if they have looked at the dev server:

- **The purple field is no longer shown.** The page is black from the top, with a fixed scatter of stars (`Background.tsx`) that hands over to the page's own stars as the nav turns cream. `src/background/`'s scene, `public/bg/` and `dev/background.*` are still in the repo, unused. Everything said about the purple field further down this document is history.
- **The hero** is `sections/Hero.tsx` (it replaced `HeroCentered.tsx`): the words on the left as in `uiref.png` ("A different kind of gravity."), the figure of `characterref.png` on the right. The pyramid and the three glass cards are gone from the hero. The figure breathes (`.hero-breath`, a slow swell of under two percent; the rings swell with it in the shader).
- **The figure is grains the pointer can push** (`src/strands/figure.ts`, asked for after a clip of igloo.inc): every lit pixel of the figure's picture is a point with a home; the pointer shoves and drags the ones near it and springs bring them back, and when the page opens they gather into the figure from a scatter. About 260,000 grains on a desktop, a quarter of that on touch screens, moved in JavaScript only while something is out of place. They are drawn into a texture the size of the picture and that is laid on the page (drawing points straight to the screen showed a grid). The `<img>` stays in the page as the fallback and is hidden while the grains draw (`data-live`).
- **The headline melts as the hero scrolls away** (`Melt` in `Hero.tsx`, after a picture the owner chose): an SVG filter whose strengths follow the scroll; off at the top of the page and under reduced motion.
- **The strands' canvas must ask for the same graphics card as the other canvases** (`powerPreference: 'high-performance'`). It first asked for the low-power one; on the owner's two-card laptop that is the likeliest reason the strands once vanished for them. The strands also rebuild themselves after a lost context now.
- **Measure and take stills in the installed Chrome** (`REAL=chrome node scripts/frame-times.mjs`, `scripts/hero-play.mjs`). Playwright's own headless Chromium stops producing frames for ten seconds or more on this page and proves nothing. In real Chrome on this laptop (which uses the Intel card there) the hero runs at about 25 ms a frame, a little better than the site before this work.
- **The statement card and the "full stack" panel are gone, and nothing is in their place** (2026-11-29). "What I build" now runs straight into the empty run-in before "about me". A lake scene was built for that spot three times from the owner's mock-ups `spacelake.png` and `portalwithrock.png` (a flat scene, a three.js world, then the mock-up's own band taken into layers and animated) and the owner disliked each; the last word was "remove the whole section". Its code, pictures and scripts are deleted and were never committed. What was generated for it is kept, out of git, in `assets-src/raw/lake/` (the band enlarged to 4K, the landscape with its sky cleared, a rock mesh), and the calls are in `assets-src/ASSET_LOG.md`: 15 of the owner's 19.5 credits went on it, 4.5 are left. `Statement.tsx` and `content/statement.ts` are in git history if the old section is wanted back. The owner had asked for ideas for this stretch (the strands warping into a shape or an interactive object); nothing was chosen.
- **One large sentence now stands in that stretch** (2026-11-30, `sections/Statement.tsx`; the owner asked for "a one sentence big" after the hero with a clean animation that goes with it). "The best website is the one nobody has to think about." (the line of the old statement card, chosen without the owner), in the hero's type, left-aligned on the hero's margin, about three lines on a desktop and four on a phone. The screen is pinned for it and the scroll brings it in a word at a time, each word gathering out of a blur, the reverse of the headline's melt; the strands run down behind it. Under reduced motion it is simply there. Stills: `scripts/statement-shots.mjs` into `screenshots/statement/`. Judged from stills at 1440 and 390 wide; the owner has not seen it.
- **A tear in space, and a white "about me" page on the other side of it** (2026-11-30, `src/tear/`, `sections/Rift.tsx`). Asked for by the owner in three rounds the same day; this is where it stands:
  - **The strands stop under the figure.** They are cut off along a line the owner drew on a screenshot (from the figure's lower left, down to the right), and so are the streaks that trail from the figure itself. The line is in the figure's box, in three places that must agree: `strands/shaders.ts` (the strands), `strands/figure.ts` (the grains) and `.hero-figure img` in the CSS (the picture that stands in for them). Nothing runs down the page any more.
  - **The tear** (`tear/TearStage.tsx`): one pinned screen, 3 screens of scroll long. A point lights in the middle; a crack runs to both edges and opens, pouring tan and gold light; scrolling on, the camera goes in and the light burns out to plain white. The owner wants the tear kept ("I didnt want you to remove the tear, i just wanted the tear to come into that white screen"). **The white page slides up underneath the stage while the tear is on** (the stage is in front, with a black backing of its own; the page has a negative top margin, `SECTION_AT` in `tear/timeline.ts`), so when the screen is all white the stage is simply hidden and the white is the page's: there is no bare white to scroll through. The pacing is `tear/timeline.ts` (pure, tested), the outline is baked once by `tear/shape.ts`, one shader draws it (`tear/shaders.ts`). Alone it costs about 3 ms a frame at 1440 by 900 on this laptop's Intel card (`node scripts/tear-bench.mjs`).
  - **The first screen of the white page is a sky of nothing but drawing** (`--sky` in the CSS, `field: 'sky'` in `content/doodles.ts`): 58 pieces (some of the mock-up's own again, shapes from the sheet, a few clusters of specks) that pop up all over the white as the tear clears. The owner asked for it: the white above the words was bare. `#about` is a marker at the foot of the sky, so the About links land on the words.
  - **The white page is "about me"** (`sections/Rift.tsx`, `#about`), after the owner's mock-up `whitepageref.png` (repo root, untracked): black ink on white, the words a third of the way across, set lowercase and letter-spaced as the mock-up's are. The words are the bio that used to be in the dark section (`ABOUT.title`, `intro`, `body`), with a "View my work" button to `#work`.
  - **Its drawing is the mock-up's own**, lifted out in pieces by `assets-src/scripts/doodles.py` into `public/about/` (30 planets, comets, stars and sparkles, 17 clusters of specks, and the cat on the moon as one piece), **with 29 shapes from a sheet of marker doodles the owner gave afterwards** (`doodlesheet.jpg`, repo root, untracked) set down where the mock-up was empty, the space above the words most of all. Which shapes, and where they go, is worked out in the script with a fixed seed; all of it is listed in `content/doodles.ts` (generated: run the script, do not edit). Each piece pops up on a spring the first time it scrolls into view and then floats up and down at a pace of its own (`.doodle`, `.doodle-float` in the CSS). The moon stands on the foot of the section and does not float. The few pieces that lay where the longer words now run are left out (`WORDS` in `Rift.tsx`); on a phone only those above and below the words are shown, larger.
  - **The pieces can be picked up and thrown, and nothing has any weight** (asked for by the owner: "playable and able to be thrown across the screen with mouse, they all basically have no gravity"). `motion/zeroG.ts` is the physics (pure, tested: a thrown piece goes straight, slows a little, bounces off the section's edges and the moon's disc, only nudges what it hits, and stays where it stops; `KNOCK_SPEED` caps how fast a struck piece can leave, after the owner said of a livelier first version "they're going crazy whenever hit"); `motion/play.ts` is the page's side (pointer in, a transform on each piece out; nothing runs until a piece is picked up). All but the specks and the moon are playable. Mouse and pen only: under a finger the gesture is the page scrolling. `node scripts/play-check.mjs` picks the ringed planet up with a real mouse, throws it and reports where things went.
  - **The headline wobbles**: Aceternity UI's Squiggly Text, brought over as `components/effects/SquigglyText.tsx`. Its own displacement (6 to 8px) broke letters of this size up, so it is 3 to 4.2px here. A ring was drawn round the headline after the mock-up's; the owner had it taken out ("those AI looking lines").
  - **The moon fades into a little bare white, and the white ends in a straight edge** (`--foot`, and a mask on `.about-moon`): the owner first asked for the gradient out of the white to go, then for the moon not to be "cut off sharp right there". After it the page is black space again. What follows is the old dark section, now `sections/Numbers.tsx`: "A few, numbers" where it said "A bit, about me", with the three numbers and, beside them, a sentence that says them in words (`ABOUT.numbers`, written without the owner).
  - **The navigation is black over white** (`motion/light.ts`): whatever puts white under the bar says so, `<html>` carries `data-light` while any does, and elements marked `data-light-ink` (the bar, the scroll rail) take black inks; the cursor circle and the touch ripple too.
  - **Reduced motion, `?nogl`, or the scene failing**: no tear; black runs down into the white page instead. Under reduced motion the doodles neither pop nor float and the headline stands still.
  - Stills: `node scripts/tear-shots.mjs [width] [height] [s,s,...]` into `screenshots/tear/`, where `s` is screens past the pin (3 is where the tear clears onto the sky, 3.95 the words at the top of the screen).
  - Decided without the owner, theirs to overturn: the lowercase setting of their words; the new words of the dark section; that the About link glides through the tear on its way; the gentler wobble.
  - **Not known**: how any of it moves. It was judged from stills at 1440 by 900 and 390 by 844 in the installed Chrome, scrolled in steps. Safari, Firefox and a real phone are untried.
- **The hero's two buttons are magnetic** (2026-11-30, `components/ui/MagneticLink.tsx`), after a screen recording the owner made of their own Kyvora site. It is Kyvora's `Button.tsx` brought over (the source is on this machine at `Desktop/Kyvora`): a pointer within 64px of a button pulls it up to 13px and swells it 3% on the same spring (Kyvora's own figures are 48px and 8px; the owner asked for a little more), a band of light crosses it as the pointer arrives, the arrow swaps, and it gives a little on a press. Mouse or trackpad only, off under reduced motion. Kyvora's ripple on a press was not brought over. `scripts/hero-buttons.mjs` drives a mouse over them and prints the pull. The headline is in Unbounded (the owner's pick from `screenshots/hero-fonts/`), on its own token `--font-headline`; every other heading is still Outfit.
- **The nav is the reference's too** (asked for the same day): a bar across the top with "KODACHI" spaced wide on the left, Work / About / Contact on the right, the sound switch, an accent dot and a hairline under it; clear at the top of the page, a dark blurred backing once scrolled. The notch-shaped pill, the monogram, the "What I build" link and "Get in touch" are gone. What this document says about the nav further down ("a floating pill") is history.
- **The figure** is `public/hero/figure.webp` (and `-1x`), cut from `characterref.png` by `assets-src/scripts/hero-figure.py`: brightness became opacity, so it is light on transparency. It is the reference enlarged 1.5 times, so it is a little soft on large or dense screens; a proper upscale (Higgsfield, costs credits) was not done.
- **The strands** (`src/strands/`) are the live lines: about thirty hairlines on a transparent WebGL2 canvas of their own, fixed above the background and under the page. Every vertex is placed in the vertex shader (`shaders.ts`). They leave the figure's heart, ring the figure (passing behind its body by a hand-traced mask, `public/hero/body.png`, from `hero-mask.py`), then run down the page in page coordinates behind "What I build" and the statement card. `Strands.tsx` is the driver: it draws them in when the preloader lifts, keeps the drawn end a little ahead of the scroll, spins and widens the rings as the hero leaves, and speeds the light in the fibres with the scroll.
- **Into the tan part:** this was the strands turning gold through an empty run-in and ending at the first letter of "about me". The strands now stop under the figure, and what lies between the sentence and the dark part is the tear and the white page (below).
- Reduced motion or `?nogl`: no strands; the figure's picture, which has strands painted in, stands alone.
- Checked from stills only (`screenshots/hero/`, taken with `scripts/hero-shots.mjs`, which scrolls in steps), at 1440 and 390 wide on one GPU. Nobody has watched it move. `npm test`, `tsc` and the build pass.
- **The pointer draws on "about me"** (`Ink` in `AboutSpace.tsx`): where the mouse passes, the letters go black in a stroke that heals in half a second. The live site did this by accident (a trail left by the cursor's circle, only in the owner's real browser); the rebuild lost it and the owner asked for it back, so it is now built on purpose: a black copy of the letters, clipped to the outline of a tail the pointer drags (a chain of points, each following the one ahead; thick at the pointer, tapering to nothing, gone when the pointer stops). A first version used circles along the path, which showed as separate dots; the owner asked for the tail. `scripts/about-mouse.mjs` takes a still of it mid-stroke.
- Decided without the owner, theirs to overturn: the headline is the reference's, with "Secure, modern, and engaging web applications." under it (the owner's wording, 2026-11-30); "Explore work" goes to `#work`, "About me" to `#about`.

## State

- **`main` is what is live** (kodachi.dev, deployed by Vercel from `main`). On 2026-11-17 the owner had everything committed and pushed to `main`: the work of 2026-11-13 from the branch `true-lens` (the alien's black sweatshirt, the chair's tan straps, the first half of a better moon surface) and the projects section as described below.
- **The owner did not like the true lens** (2026-11-13). The projects went back to the earlier lensed sky, edited to match a reference video of theirs (see "The lensed sky"). The true lens is in the history (`530b749`) and its design and plan are in `docs/superpowers/`.
- They have seen the projects section on the dev server and said it looked good so far; the cards, the glow on every project and the new ending went in after that and were pushed at their word without their having watched them.
- `npm test` (103 tests), `npm run typecheck` and `npm run build` pass on the working tree.
- Dev server: `npm run dev`, port 5173.

## Where the last session stopped (2026-11-17)

Read this first if you are picking the work up.

**Finished, waiting for the owner's eye**

- **The projects, after the owner's reference video.** The video (a ten second clip on their laptop, `Downloads/hf_20261117_044254_….mp4`, not in the repo) shows the earlier lensed sky with a soft glowing horizon in lavender, streaks running under it, and one continuous move from each project to the next. They asked for exactly that look with the lavender replaced by the tan and gold of the navigation, and for the movement to be as smooth as the video's. Stills of the result, beside the old one, are in `screenshots/work-horizon/`. Decided without them, and theirs to overturn:
  - **Scroll no longer scrubs the move between projects.** Scrolling past a point in a project's stretch sends the sky on to the next, and the move then plays out in time, about a second, the same every time. It was the only way to get the video's one unbroken move from a wheel that turns in notches.
  - A project's stretch of scroll is one screen, down from 1.3.
  - The waiting project is dark until the sky brings it round, so there is no ring across the screen while a project is being read.
  - The picture is a little smaller and the horizon a little higher than on `main`, as in the video.
- **Four further things the owner asked for the same day**, each built by an agent and checked from stills and scripted input only (stills in `screenshots/glow/`, `screenshots/ending/`, `screenshots/cards/`):
  - **The horizon glows on every project.** The flare that used to show only as the scene opens is now the band's look whenever a project is settled; it dims during a move and swells again on arrival. Settled strength is `RIM_SETTLED` (0.6, about four fifths of the opening flare); at full strength the small labels in the shadow washed out.
  - **Kyvora's sky is darker.** The galaxy's core was moved up and left of the picture (`GALAXY_RISE`, `GALAXY_SIDE`, `GALAXY_TILT` in `renderer.ts`) and its dust put through a contrast curve (`GALAXY_*` in the shader), so the picture stands on near-black sky.
  - **A ring of cards for each project.** Further views of each site (`more` in `content/projects.ts`, pictures `public/work/<slug>-2..4.webp`) curve away to the right of the hero; drag, fling, click, sideways wheel, touch swipe and keyboard turn the ring. Kyvora and Dewly now link to their live sites. See "The ring of cards" below.
  - **The ending drops into the dark.** From `fall` 0.46 the camera tips down and the glowing arc leaves through the top; the sky no longer closes into a ring. The next section's stars fade in over the black.
  - Known and left as they are, with the owner's agreement: Dewly's hero picture shows an older headline than the live site; one Kyvora card carries the site's line "No client work to show yet".
- **The alien's sweatshirt is black** (`src/alien/skin.ts`, in the shader). Stills: `screenshots/hoodie/`.
- **The chair's coloured straps are the theme's tan as seen on screen** (`TAN` in `src/alien/textures.ts`).

**Not finished**

- **The moon's surface.** The owner asked for a better-looking moon made with Higgsfield: the same size and place on screen, better shading, more detail. What is in: three generated pictures behind the close-up ground, a new tiling crater layer and the grain; fresh craters with pale aprons. At the settled view it still reads much as it did. What is not in, and is the part that would show: shadows cast by the generated relief under the low sun, and more tonal range. The heights the shadows need are already in the tiles' alpha channel. The plan for the shader, step by step, is in `assets-src/README-moon.md` and in the known issue below. `uAlbedo` in `ground.ts` was not retuned after the last rebuild and the ground is a little darker than before (median 95 against 99). The limb was measured after the first rebuild (under 0.15 px of shift) and not after the second, though nothing that moves it changed.
- **Nobody has watched any of this move.** Everything was judged from stills on one laptop GPU. Safari, Firefox, real phones and slower GPUs are untested.

**For a session without this machine**

- No GPU: `scripts/bh-shots.mjs --software` renders with SwiftShader. It is slow and its frame rates mean nothing, but the pictures are right.
- `assets-src/raw/` and `assets-src/tools/` are not in git. Without them `assets-src/scripts/moon.py` cannot rebuild `site-*`, `moon-craters-*` or `moon-detail`: the three Higgsfield pictures it starts from are in `assets-src/raw/moon/hf/` on the owner's laptop, as is the KTX encoder. The shader work on the moon needs none of that; rebuilding textures does.
- `screenshots/` is not in git either. The stills named in this document are on the owner's laptop.
- Higgsfield: the moon work spent 10.25 credits and left the balance at 59.5. The balance read 69.75 when that work began, though this document had recorded 109.75 after the alien; nothing in this session's log accounts for the difference. The owner set no budget beyond "use Higgsfield for the moon"; the last session capped itself at 40.

## Phones (2026-11-17)

The owner asked for the phone version to be the desktop site, moving, and fitted to a phone rather than squeezed onto one, with the desktop left exactly as it was. What was done, all of it decided without them:

- **Phones run the live scenes.** `pickTier` (`blackhole/quality.ts`) used to return null for a phone with four cores or fewer, or 3 GB or less, which is every iPhone (Safari reports "Apple GPU" and at most four cores): the whole site fell back to the still purple image, the black hole's JPEG, the flat project list and the flat moon picture. A phone with a real GPU now always gets a tier. There is a fifth tier, `lite`, for phones only (`PHONE_ORDER`): the weakest start on it, and the governor takes any phone down to it if the frame rate cannot hold. Desktops never reach it (`TIER_ORDER` is unchanged). The stills remain only as the first paint, under reduced motion, and where there is no WebGL2 or only software rendering.
- **A finger is the pointer** (`motion/touch.ts`, `followTouch`). The camera's lean in every scene, the pyramid's tilt, the purple field's drift and the bio's re-scrambling follow the finger while it is down, scrolling included (touch events, since a touch's pointer events are cancelled when it becomes a scroll).
- **`TouchRipple`** (`components/effects/`) is the cursor circle's counterpart: a ring opens under each touch, periwinkle on the lit page and cream in the dark.
- **Hover has a counterpart**: a bento cell is lit (`data-lit`, set in `BentoCell` where `(hover: none)`) while it crosses the middle of the screen, which tints it and lifts its drawing as the mouse does; raised glass cards light on press.
- **The scroll rail's counterpart is in the bar** (`Nav`, `useCurrentSection` in `ScrollRail.tsx`): below 768px, once the page has left its top, the site's name gives way to the section's number and name, and a line along the top of the bar fills with the scroll.
- **The canvas is one `lvh` tall** (`Background.tsx`), not the height of the window at that moment, so the browser's bars sliding away mid-scroll neither resize it nor put it out of step with the pinned stages. `--bar-gap` (`100lvh - 100dvh`, zero on a desktop) lifts whatever sits along the bottom of a pinned stage clear of the bars while they show.
- **Layout below 640px**: the hero's three cards are one row that is swiped, so the hero is a single screen; each cell of "What I build" is its drawing beside its number and title with the words under (the section is 1,980px, down from 2,810); the black hole's caption stays inside the screen; the footer over the moon is three short rows (10.5rem, down from 13) with the way back to the top as an arrow beside the name, and the pin in front of the alien stands a little higher, so the footer no longer overlaps it; the arrows and dots under a project's picture take a 44px touch.
- **Checked**: `npm test` (101), type check and build pass. Desktop was compared before and after on the production build at 1440, 1024 and 768 wide with the scenes off: every element in the same place, pictures identical. The phone was checked from stills in emulation (360, 390 and 430 wide, a tablet, a phone on its side) with software rendering and the tier forced. **Nothing has run on a real phone**: frame rates on `low` and `lite`, memory on an older iPhone, and how the finger-following feels are all untested.

### After the owner tried it on their phone (2026-11-18)

They reported four things from the live site. What was done, and how sure it is:

- **"Scrolling is too sensitive on the work page."** A flick threw the page through two or three projects. Under a finger the projects are now paged, one to a swipe however hard (`homeAt`, `swipeBase`, `swipeTarget` in `lens/timeline.ts`, tested; the touch side is in `lens/driver.ts`). While a swipe and its momentum last, the scene is told the page is resting on a project, one on from where the swipe began once the page has moved `SWIPE_STEP` (0.16 of a screen); a throw that coasts more than a screen past that is brought back (`LEASH`); and when the page has been still for a third of a second it is put where the scene says it is, which nobody sees because the stage is pinned. The way in and the fall still follow the finger. A wheel, a trackpad and the keyboard are untouched: none of it runs without a touch event. Checked with emulated swipes (one project each way, every time); **real momentum could not be emulated**, so the leash and the at-rest check are untested against a real throw.
- **"Sometimes won't register while swiping through the works."** The band that takes a sideways swipe only covered the picture. Under a coarse pointer it now runs to the bottom of the screen, so a swipe that starts on the horizon or over the words turns the ring too.
- **"The text needs to be a little more below the horizon."** On screens taller than they are wide the whole composition stands about 40px higher (`tall` in `composition`; no effect from an aspect of 0.68 up), and below 640px the words are tighter (the year dropped from the first line, a smaller name and summary, less padding under them), so they start about 130px under the bright band where they started 45px under it.
- **"The alien section doesn't show up."** Found, from the owner's screenshot of `?debug` on an iPhone (iOS 18.7, Safari 26.6): `the texture transcoder's worker failed: NetworkError: Load failed`. Safari would not let the KTX2 worker import the loader's blob, so none of the moon's textures ever arrived. The worker is now one ordinary file that imports nothing and compiles no text (see "KTX2 and the Content-Security-Policy"); the looser policy that `worker.js` was served with is gone from `vercel.json`. Checked on the production build served with the deployment's headers, phone and desktop sizes: the moon and the alien load with no errors. **Not yet seen on the iPhone itself.** Kept from the first attempt, when the cause was not known: a dead worker fails the load at once (`broken` in `stage/ktx2.ts`), a load that gets no nearer to ready for 40 seconds is given up on (`STALLED` in `moon/world.ts`), and either way the section becomes the flat picture with the contact details, not black; the loading line shows a percentage; on phones the black hole's canvas is taken down once it is three screens behind the visitor (`WorkIntro.tsx`) and the moon's shadow map is 1024. `?debug` on the URL puts a readout on the page (GPU, tier, each scene's state, anything noted by `stage/trouble.ts`), which is how this was found.

## What the owner has decided

These stand until the owner says otherwise. Where a pasted brief or an older note disagrees, these win.

- **The black hole is finished and theirs.** Its look, renderer and pacing (`src/blackhole/`) are not to be changed unless they ask for exactly that. A rewrite was started once from a pasted brief and they had it reverted.
- **The moon scene and the alien model are approved as they are**: the framing, the ground, the light, his colours, the chair, the model. Changes since approval were all asked for one at a time: a beer bottle in place of a mug, the footer up for the whole moon section, icon badges over the pins, a matte black sweatshirt, the chair's green straps in the theme's gold-tan, and a better-shaded, more detailed moon surface in the same place on screen.
- **The projects are shown as in their reference video of 2026-11-17**: the earlier lensed sky (words in the shadow under the picture), a glowing streaked horizon in the theme's tan and gold where the video has lavender, and a smooth move from one project to the next. They saw the true lens (2026-11-13, approved on paper) and did not like it; do not bring it back unless they ask.
- **The moon is never a floating globe.** It is a dome across the lower half of the screen, with its edge on a line the owner drew (`OUTLINE` in `src/moon/timeline.ts`).
- **The page goes dark and stays dark.** The purple of the first three sections fades to black before "about me", and everything after is cream on black.
- **Palette of the dark part**: Creamy Candle Flame `#FFEDC1` for highlights and hot parts, Muted Biscuit `#BCA68E` for bodies and secondary text, on true black. Tokens are `--color-bh-*`.
- **Text arrives word by word, rising through a mask** (`RevealText`). Cards and panels still come into focus out of a blur (`Reveal`, `blurIn`).
- **Sound is off until the visitor turns it on.**
- **They want decisions made, not asked.** Pick, say what was picked in a line, carry on. They steer by reacting to what is on the dev server, often with a screenshot drawn over.

## Stack and commands

Vite 8, React 19, TypeScript 7 (strict, no unused locals or parameters), Tailwind 4, `motion` for DOM animation, `lenis` and `gsap` (ScrollTrigger only) for scrolling, `three` for the moon. The black hole, the lensed sky and the purple background are hand-written WebGL2 with no library. `@/` is `src/`.

| Command | What it does |
| --- | --- |
| `npm run dev` | The site on port 5173, and the harness pages under `/dev/`. |
| `npm test` | Node's test runner over `tests/*.test.mjs`. The tests import `.ts` files directly, so anything a test imports must be plain TypeScript with no `@/` imports. |
| `npx tsc --noEmit` | Type check (`src/` only; `dev/` is not checked). |
| `npx vite build`, `npx vite preview` | Production build and a server for it on port 4173. Measure performance here, not on the dev server. |

## Where things are

```
index.html              the page shell, and the preloader's markup and CSS (inline, so it paints first)
src/
  main.tsx, App.tsx     entry; App lays the page out and starts scrolling and the preloader
  sections/             one file per section of the page, in page order (see the table below)
  content/              all the words and data: site.ts, build.ts, statement.ts, about.ts, projects.ts, contact.ts
  components/
    layout/             Nav, ScrollRail, Footer
    effects/            RevealText, ScrambleText, NoiseBackground, CursorCircle
    glass/              GlassSurface, LiquidGlass (the glass panels of the purple sections)
    ui/                 Section, Bento, Reveal, PyramidGlyph
    hero/, build/       PyramidMark (the particle pyramid), IsoArt (the line drawings in What I build)
    orbit/              ToolOrbit (the ring the tools ride in How I work), glyphs (their marks)
  stage/                the one shared canvas every 3D scene but the black hole draws on
  motion/               timing tokens, smooth scrolling, the preloader's logic
  background/           the purple field behind the first sections (a stage scene)
  blackhole/            the black hole and the fall into it (its own canvas)
  lens/                 the lensed sky that shows the projects (a stage scene)
  moon/                 the moon, its pins and their labels (a stage scene, three.js)
  alien/                the alien, his chair, beer, cooler: everything at his spot on the moon
  sound/                the ambient sound and its switch
  styles/index.css      design tokens, the glass recipe, and the CSS of the scroll-driven parts
public/                 what is served as is: bg/, work/, sky/, moon/, models/, basis/, contact/
assets-src/             how the generated and downloaded assets were made (scripts, logs, readmes)
dev/                    harness pages: one scene on its own, with a slider
scripts/                screenshot and measuring tools (Playwright)
tests/                  unit tests of the pure modules
```

## The page, top to bottom

`App.tsx` renders, in order: `Background` (fixed, behind everything), `Nav`, `ScrollRail`, `CursorCircle`, then `<main>` with the sections, then `Footer`.

| # | Section | File | What it is |
| --- | --- | --- | --- |
| 1 | Hero | `sections/HeroCentered.tsx` | `#top`. The particle pyramid, "Hey, I'm Noah.", two buttons, three small glass cards. Purple. |
| 2 | What I build | `sections/Build.tsx` | `#build`. A bento panel of three items with line drawings. |
| 3 | Statement | `sections/Statement.tsx` | `#stack`. Pinned. A periwinkle card opens, shows one sentence word by word, folds into the pyramid mark and docks into a small "full stack" diagram. |
| 4 | Run-in | in `sections/WorkIntro.tsx` | 150lvh of empty page in which the purple fades to black and the first stars drift in. |
| 5 | About | `sections/AboutSpace.tsx` | `#about`. Huge glowing "about me", three numbers, the bio decoding itself out of scrambled letters. |
| 6 | Black hole | `sections/WorkIntro.tsx` + `src/blackhole/` | `#work`. Pinned for 600lvh. A caption and "See more" while it idles, then the fall, ending in exact black. |
| 7 | Projects | `sections/LensedWork.tsx` + `src/lens/` | `#work-projects`. Pinned for about 695lvh. The lensed sky: a picture above a glowing tan horizon, its words in the shadow below; the next comes up over the horizon and unrolls into place. |
| 8 | How I work | `sections/About.tsx` | `#approach`. The tools ride a ring of light toward a glint at its right-hand end (`components/orbit/ToolOrbit.tsx`, after `orbitref.gif`): it drifts, is geared to the page's scroll, can be dragged, and the buttons under it bring one kind of tool to the front. The four traits follow as plain columns under hairlines. Cream and tan throughout, by the `on-dark` class. |
| 9 | Contact | `sections/Contact.tsx` + `src/moon/` + `src/alien/` | `#contact`. Pinned for 380lvh. The moon, the alien, and a pin for each way of getting in touch. |
| 10 | Footer | `components/layout/Footer.tsx` | Site name, credit, links. Sticks to the bottom of the screen for the whole of the moon section. |

`sections/Work.tsx` is just the black hole followed by the projects.

**Chrome that stays on screen.** `Nav` is a floating pill at the top that shrinks once the page scrolls; on phones it opens a full-screen menu. It holds the sound switch and "Get in touch". `ScrollRail` (wide screens only) is a thin progress line on the right with the current section's number and name; its list of sections is at the top of the file. `CursorCircle` replaces the cursor on devices with a mouse. All three turn from periwinkle to cream as the page goes dark, and fade out during the fall.

## How it runs

### The stage: one canvas for the 3D scenes

`src/stage/` owns one `<canvas>` and one WebGL2 context, fixed behind the page inside `Background`. A scene is anything that implements `StageScene` (`types.ts`): it is handed the context, never owns or resizes the canvas, assumes nothing about GL state when its turn comes, never blocks on a shader compile, and draws a full opaque frame.

- `stage.define(id, factory, { priority })` registers a scene. The factory runs the first time the scene is wanted, so a scene's code can be a separate chunk.
- `stage.preload(id)` loads and compiles it without showing it. `stage.show(id)` asks for it to be on screen and returns a function that withdraws the request; `useShowScene(id, on)` does that from a component. When more than one is asked for, the highest priority that is ready is drawn. When none is, the canvas is black and the loop stops.
- A scene that becomes ready while another is showing gets one `warm()` call, to pay its first-frame costs off screen.
- A scene nothing has asked for in a while is disposed and made again when next wanted.
- The stage picks a quality tier from the GPU's name (`blackhole/quality.ts`: ultra, high, medium, low, and lite on phones only), steps down if the frame rate cannot hold, and handles a lost context.
- `standalone.ts` runs one scene on a canvas of its own under the same contract. The harness pages use it.

The scenes on the stage, by priority: `field` (0, the purple background), `lens` (2, the projects), `moon` (3). **The black hole is not on the stage**: it has its own canvas inside its pinned section, as it had before the stage existed, because the owner wants it left alone. Once its fall has ended in black, CSS hides that section's contents (`html[data-bh-entered] .bh-stage`) so its canvas does not sit in front of the shared one.

**Anything that draws with the stage's three.js renderer outside its own `render` call must call `renderer.resetState()` before and after.** three.js remembers the GL state it last set, and that memory is wrong once another scene has drawn. This caused a real bug: the alien's eyes were fitted from a texture read that came back black, and came out as goggles.

### Scrolling

`src/motion/scroll.ts`. Lenis smooths the wheel (touch, keyboard and the scrollbar stay native; under reduced motion Lenis is not started). Links to `#ids` glide. `trackProgress(element, start, end, fn)` wraps a ScrollTrigger and reports 0..1 as the page scrolls between two positions of an element; the black hole's driver and the lens's driver use it. ScrollTrigger is refreshed whenever the page changes height. The moon reads scroll through its own small driver (`src/moon/driver.ts`).

Each scroll-driven scene is built the same way: a tall section whose one child sticks to the screen; a **driver** that turns scroll into a progress number and eases it; a pure **timeline** function that turns progress into everything the scene needs (tested, no DOM); and the scene, which reads that every frame.

### Timing

`src/motion/tokens.ts` has the easing curves, durations and `damp`. The same curves and the three UI durations are in CSS as `--ease-*` and `--duration-*`.

### The preloader

Its markup and CSS are inline in `index.html`. `src/motion/intro.ts` fills in real progress (fonts, the still image behind the hero, the purple field's shader and texture), draws the pyramid mark as it goes, then wipes it away. `App` remounts the hero at that moment, so its entrance plays as it is uncovered. If scripts never run, the preloader takes itself away after 12 seconds.

### Text

`RevealText` splits text into words and raises each through a fixed mask the first time it scrolls into view. Gradient text classes go on `wordClassName`, not on the element. `ScrambleText` is the decoding monospace text of the bio. Both render plainly under reduced motion.

### Sound

`src/sound/ambient.ts` builds a drone in the browser (nothing is downloaded) and re-voices it by where the page is: the lit page, the dark, the fall, the lensed sky, the moon. `SoundToggle` in the nav turns it on. Nobody has listened to it.

## The scenes

### The purple field (`src/background/`)

A flowing field made from one tileable image (`public/bg/field.webp`), with a camera that moves through it as the page scrolls. Each section names a look with `data-bg-scene`, and `controller.ts` blends between the looks of whatever is on screen (`scenes.ts`). It fades to black with the page and is withdrawn once the page is fully dark. A still image (`public/bg/still*.webp`) shows before it is ready, without WebGL, and under reduced motion.

### The black hole (`src/blackhole/`)

A ray-marched Schwarzschild black hole with a disk of spiral strands, drawn in its own canvas by `BlackHoleScene.tsx`, loaded lazily a few seconds after the page.

- `driver.ts` follows four stretches of scroll (the run-in's fade, the approach, the pinned stretch, the leaving) and publishes the result through `state.ts`.
- `state.ts` holds `progress`, `theme` (0 purple .. 1 black), `dim` (the UI fading for the fall), `arrive`, `intro`, and `entered` (true while the screen is black). It mirrors them to CSS as `--bh-*`, **only onto elements that ask by name** with `data-bh-vars="theme dim"`: a scroll-driven custom property on a large subtree restyles all of it every frame.
- `timeline.ts` is the pacing: `timeline(p)` gives the camera, exposure, smear, iris and blackout for a progress; `derive` gives the page-level values. After the stage scrolls away the black page is held and the dimmed UI comes back.
- `renderer.ts`, `camera.ts`, `gl.ts`, `shaders/`: the scene, a radial smear, temporal accumulation, bloom, an ACES grade. `quality.ts` has the tiers and the frame-rate governor, which the stage also uses.
- `StarField.tsx` is the thin scatter of 2D-canvas stars used in the dark DOM sections.
- Without WebGL it shows `public/work/blackhole.jpg`, which is the owner's original reference and no longer matches the scene.

### The lensed sky (`src/lens/`)

What follows the fall. The camera hovers just above the hole; the hole's shadow is the dark lower part of the screen and its edge is the horizon. One project's picture is settled in the sky above the horizon, with its words in the shadow below. The look and the movement follow the owner's reference video.

- `geodesic.ts`: the physics. A ray stays in one plane, so the lens is a single table per camera height: angle from straight down to how far round the hole the ray ends up. 384 entries, spaced toward the edge of the shadow. **The lens is eased** (`skyAngle`, `LENS_FLOOR`): true at the edge of the shadow, nearly flat above it, so that a settled picture can be read. It is let go toward the real one during the last fall.
- `timeline.ts`: `lensTimeline(p, count)` gives the phase (which project), the fall, the camera and the fades; `sources` says which projects are lit, where, and how brightly; `composition` frames the screen. Pacing constants are at the top: `INTRO`, `PER_PROJECT`, `OUTRO`, `HOLD`. The camera stays at `R_HOVER` (1.78) until the fall.
- **The move between projects is played in time, not scrubbed.** `lensTimeline` only says where the sky is headed: its phase steps from one project to the next once the page is `HOLD` (0.6) of the way through a project's stretch. `glide` (a critically damped spring, `GLIDE_RATE`) follows that step, so the move starts gently, takes about a second, never overshoots, and is the same however the page was scrolled; scrolling back sends it back the same way. The driver (`driver.ts`) runs the glide and goes on running after the page has stopped, until the sky has too; it hands the glided phase to the section, which gives it to the scene and decides the words by it. The intro (the first picture coming up) and the last fall are still tied to scroll.
- **What a move looks like.** The sky turns by `THETA_STEP` (92 degrees). The settled picture is carried up and out over the top. The next one starts behind the hole, where the lens would make a ring of it right across the screen; it is kept dark there (`LIT_FROM`) and lit as it comes round, so what appears is a bright sliver on the horizon, wider than the picture, which gathers and unrolls upward into it. Only a picture's first image is drawn: the later ones were hairlines against the edge of the shadow.
- **The horizon** is drawn in `shaders/lens.frag.glsl`, not worked out: a band lying just inside the edge of the shadow, with a hot cream core that swells and thins along its length, a tan body under it, a glow that spills up into the sky, and fine streaks running round the hole under it, sliding slowly, thinning into the dark (`BAND_*`, `streaks`). Cream is the palette's `#FFEDC1`, tan its `#BCA68E` pushed a shade toward gold. The band flares as the scene opens, and that glow is its look on every settled project: `horizonGlow(phase)` in `timeline.ts` takes it down to its dim base during a move and back up as the next project arrives (`RIM_FLARE`, `RIM_SETTLED`, `GLOW_GONE`); the renderer multiplies `rim` by it. Just above it the lensed sky, which the lens piles into thin arcs there, is dimmed so the band stands alone.
- **Framing** (`composition`). On a wide screen the horizon is at 63% of the way down, the picture is about 36% of the screen high with its top under the navigation, and the words are in the bottom fifth, under the streaks. Narrow screens keep the framing they had on `main`.
- `renderer.ts`: one table lookup a pixel for the lens, the screenshots as an array texture, and NASA's star map (`public/sky/`) looked up in the direction each ray ends up, with three layers of drawn stars that twinkle and drift, and a shooting star now and then. The star map turns with the projects. For the first project the galaxy's core is up to the left of the picture and its band runs down behind it (`GALAXY_RISE`, `GALAXY_SIDE`, `GALAXY_TILT`); it is gone for the second. The map's stars keep their light; its dust goes through a contrast curve so the sky between is black. `shaders/grade.frag.glsl` grades without a film curve, so screenshots keep their colours.
- `scene.ts` is the stage scene; `LensScene.tsx` is the same scene on its own canvas, for the harness only.
- `sections/LensedWork.tsx` is the pinned section and the words for each project, set in the shadow: number, kind and name on the left, the summary in the middle, what it is built with and the link on the right; stacked on a phone. Every project's words are always in the page; only the settled one's are visible. With reduced motion or no WebGL it renders `Flat`, a plain list.
- While the visitor is paused on a project, this section preloads the moon.
- **The ring of cards** (`ring.ts`, pure and tested; `swipe.ts`, the DOM side). The settled project's further views are cards at the hero's height, each a step further round the vertical axis to the right (about 46 degrees on a wide screen, 34 on a phone), on the same sky sphere, so they curve away like panels inside a sphere. Side cards are a little smaller and dimmer and fade toward the screen's edges; the middle one is always full. They exist only while their project is settled, and a ring goes back to its hero once its project has left. The shader has six card slots (`MAX_CARDS`), each with its own right vector; further views are a second array texture (`uMore`, 1280x800 on desktop, 768x480 on coarse pointers; about 94 MB in all on desktop, 36 on phones), loaded after the heroes and uploaded only when the sky is still, so readiness never waits for them. Dragging turns the ring angle for angle; on release it goes to the card nearest where the fling would carry it and settles with `glide`; it does not wrap and resists past its ends. A click on a side card, a sideways wheel, a touch swipe (`touch-action: pan-y`, so vertical swipes still scroll) and the arrow keys all turn it. The hit band is `[data-lens-swipe]`, placed from `composition()`. The controls (`Views` in `LensedWork.tsx`: previous, a dot per view, next, the view's name) sit under the picture; the hero is called "Home". `Flat` shows the views as a scroll-snapping row. `scripts/work-shots.mjs` re-captures the pictures from the live sites (Solari from `../solari` on the owner's Desktop).
- **The ending** (`closing`, `SINK_*`, `cameraPitch` in `timeline.ts`). The fall is as it was up to `SINK_FROM` (0.46): the radius drops and the horizon curls up into a wide arc. From there the radius coasts to a stop near 1.09 and the camera tips down by `SINK_DIVE`, so the arc and the sky leave through the top and the screen is black by about fall 0.78. `beyond` (0.64 to 0.98) is the opacity of a `StarField` laid in the pinned stage (`data-lens-beyond`, set directly by the driver callback), with the same seed as the next section's, so the stars are already there when the stage scrolls away.

The join with the black hole: the lens section has `margin-top: -100lvh`, so it pins on the frame the black hole's stage lets go, black on black.

### The moon (`src/moon/`)

A three.js scene, fetched as its own chunk. The top of a moon a few metres across fills the lower half of the screen; the alien sits on top; the Earth and the Milky Way are behind.

- `timeline.ts`: scroll to camera. The section opens close on the alien and pulls back to the settled view (`TRAVEL` 1.7 screens of scroll, then `HOLD` 1.1 in which nothing moves but what the visitor moves). The settled camera is solved so the moon's limb lies on `OUTLINE`, the owner's drawn line; a test checks the fit.
- `config.ts`: the fixed facts (where he sits, the sun, the Earth, pin sizes). `geo.ts`: latitude and longitude to positions, and the occlusion test for pins.
- `world.ts` builds and draws it: `ground.ts` (NASA colour and slopes over the whole ball; a close-up of the ground round the chair whose crater field is a generated height map, with its shadows baked for the scene's sun; two tiling squares, clods and small craters 4.6 m across and a grain 1.3 m across, laid on from three sides so they do not pinch at the map's pole, each carrying its heights in the alpha channel, which the shader does not read yet; a lunar reflectance model; the pins' pulse rings), `rocks.ts`, `earth.ts`, `pins3d.ts`, the sun with a shadow map, and `post.ts` (bloom, the sky laid in behind, the film curve). `assets.ts` loads the textures by tier.
- `orbit.ts`: dragging swings the camera a little way round the chair, with inertia and limits, and a slow sway when left alone.
- `state.ts` is the one object the scene and the page share: the page writes scroll progress, the drag and which pin is open; the scene writes back where each pin is on screen.
- `MoonOverlay.tsx` is the DOM over the canvas: for each pin a hit target carrying its floating icon badge, a leader line, and a label card with its link and copy button. The cards are real links and buttons, so the keyboard reaches them; focusing one swings the view to its pin. On phones a tapped pin's card is a sheet at the bottom.
- `sections/Contact.tsx` is the pinned section. Any link to `#contact`, the nav's "Get in touch" included, calls `moonControls.flyTo()`. It marks `<html data-moon-in>` while the moon is the scene, which is what keeps the footer up. With `?nogl`, or if the scene fails, it shows a flat picture (`public/contact/moon.webp`, from the owner's first reference) with the contact details as a plain list.
- Pins are rows in `content/contact.ts`: label, value, link or text to copy, an optional `icon`, and the spot on screen where the pin's foot should stand.

### The alien (`src/alien/`)

Everything at his spot, as one actor the moon scene places (`types.ts` is the agreement between the two: the moon owns the world, lights, camera and ground; the actor owns what sits on the ground there and what he does).

- `rig.ts` loads the model and its manifest (`public/models/alien.glb`, `alien.json`). `measure.ts` reads off the mesh what the actor needs: limb lengths, the eyes, the hands, the antennae.
- **The model's own clips are not played.** `pose.ts` seats him with an IK solver as he sits in the owner's picture (reclined, ankles crossed, one hand hanging, the other holding the bottle), and `clips.ts` bakes that pose into clips at load: idle, sip, look up, shift. An AnimationMixer cross-fades them; `maths/schedule.ts` decides when (a sip every 6 to 10 seconds, blinks, the odd ambient beat).
- `gaze.ts` turns his head and eyes toward the cursor or a hovered pin, within what a neck can do. `antennae.ts` springs the antenna bones from the head's motion. `face.ts` gives each painted eye a glossy shell and a lid for the blink. `hands.ts` bends the finger vertices once, at load, round the bottle (the model has no finger bones). `skin.ts` replaces the one material with one that treats skin and cloth differently. The sweatshirt is dyed black in that shader, not in the model: the texture in `alien.glb` still has it lilac grey, and `DYE` in `skin.ts` is the colour it becomes, with the texture's light and dark kept so the folds show. A pixel is dyed if it has the sweatshirt's hue and lies on or just past the clothed bones (a per-vertex `dyeZone` attribute built in `measureCloth`, which keeps the dye off the eye rims and toes); well inside the sweatshirt everything darker than a drawstring is dyed whatever its hue, because the texture atlas has no margins and skin leaks in along every patch edge. Building `dyeZone` adds about 20 ms to the actor's build.
- `props/`: the lawn chair (bent tube, woven webbing in white and tan; the tan is painted `#8b7252` so that in the moon's sun it shows as the theme's `--color-bh-accent`, about `#c3ad8b` measured on screen), the beer bottle, the cooler and water bottles, all built in code. `textures.ts` paints their textures on canvases. `env.ts` is a small reflection map for the shiny things. `contact.ts` lays contact shadows; `dust.ts` is the puff when he is first revealed.
- `maths/` holds the pure parts (IK, spring, look limits, schedule, shape fitting), with tests.

## Styling

`src/styles/index.css`: the `@theme` block is the design tokens (type, colours, radii, shadows, easing); then the glass recipe (`.glass`, `.glass-blur`, `.glass-tint`, `.glass-dark`); then the CSS of the black hole sequence, the big glowing text, the nav's colour change, the lensed sky's captions, the sound switch; then utilities for the hero's gradient text. `.on-dark` recolours a section for the black page by overriding the theme's colour variables inside it. The moon's CSS is its own file, `src/moon/moon.css`.

Fonts: Outfit for display (`font-hero`), Geist for text, Geist Mono for small labels, Sora in the navigation bar, Montserrat for the footer's site name and the black hole's button, Bricolage Grotesque for the nav's monogram.

## Fallbacks and accessibility

- Every canvas is decoration and hidden from assistive technology. What a visitor needs is real DOM: the caption and button over the black hole, the words for every project, the pins' cards.
- **Reduced motion**: no smooth scrolling, text renders in place, the purple field is the still image, the black hole draws one settled frame, the projects are a plain list, the moon is held on its settled view.
- **No WebGL** (or `?nogl`): the still background, the black hole's still image, the projects as a list, the flat moon picture with the contact details listed.
- Keyboard: focus rings everywhere; a project's link scrolls to that project when focused; a pin's card opens and the view turns to it.

## Assets

| Where | What | Made by |
| --- | --- | --- |
| `public/bg/` | The purple field, its glow map, the hero stills | `dev/background.build-field.py`, from `animatedbg.mp4` in the repo root |
| `public/work/` | Project screenshots; the black hole's still | by hand |
| `public/sky/{512,1024,2048}/` | NASA's Deep Star Map as cube faces | `assets-src/scripts/sky.py`, see `assets-src/README-sky.md` |
| `public/moon/` | Moon colour and slopes, the close-up ground, the tiling craters, the grain, the Earth (KTX2) | `assets-src/scripts/moon.py`, `moon.mjs`, see `README-moon.md` |
| `public/models/` | The alien and his manifest | the pipeline in `assets-src/`, see its `README.md` |
| `public/basis/` | The Basis transcoder's WebAssembly, and `ktx2-worker.js`, the worker three.js's KTX2 loader runs it in | the WebAssembly is copied from `three`; the worker is made by `assets-src/scripts/ktx2-worker.mjs` |

**KTX2 and the Content-Security-Policy.** As it comes, three.js's KTX2 loader starts its worker from a blob URL, and the Basis transcoder in it compiles small functions with `new Function`; the page's policy (`vercel.json`) forbids both. So the worker is a file of the site's own, `public/basis/ktx2-worker.js`: the same code put together ahead of time by `assets-src/scripts/ktx2-worker.mjs`, with the two places that compile text replaced by plain closures. It needs nothing the page's policy does not allow, in any browser, and `createKTX2Loader` (`src/stage/ktx2.ts`) starts it. A plain `new KTX2Loader()` works on the dev server, which sends no policy, and fails on the deployment. After upgrading three, run the script again; a test fails until the file matches. To check before deploying, serve `dist/` with the headers of `vercel.json`. (Until 2026-11-18 the worker was a file with a looser policy of its own that imported the loader's blob. Chrome ran it; Safari on the iPhone refused the import, so the moon and the alien never appeared there.)
| `public/contact/` | The flat moon picture for the fallback | the owner's first reference, re-encoded |

The alien was generated with Higgsfield from the owner's picture; every call and its cost is in `assets-src/ASSET_LOG.md`. The account began that session with 270 credits and ended with 109.75. `assets-src/raw/` and `assets-src/tools/` (downloads, intermediates, the KTX encoder) are not in git; things that were generated but are not used on the site are in `raw/not-shipped/`.

The moon's close-up ground, its tiling craters and its grain were also made from Higgsfield pictures (three text-only images, two of them unlit height maps, 10.25 credits; see "The moon's ground" in `assets-src/ASSET_LOG.md` and `assets-src/README-moon.md`). The account read 59.5 credits afterwards. The pictures are in `assets-src/raw/moon/hf/`, not in git; `moon.py` needs them to rebuild `site-*`, `moon-craters-*` and `moon-detail`.

## Dev tools

Harness pages, each one scene on its own. Most take `?p=0.5` for a fixed scroll progress, `&nohud` to hide the slider and `&bhtier=low` to force a quality tier; the header comment of each page's script lists its switches.

| Page | Scene |
| --- | --- |
| `/dev/background.html` | The purple field |
| `/dev/blackhole.html` | The black hole (`&set=smear:0` overrides a field of the frame) |
| `/dev/lens.html` | The lensed sky. Projects settle at p = 0.134, 0.303, 0.471, 0.639; the sky sets off for the next at 0.235, 0.403, 0.571; the fall starts at 0.807. Dragging the slider across one of those plays the move in time, as on the site. `&set=phase:0.5` holds the sky part way through a move, for a still; `&card=0.5` holds the ring of cards part way between two |
| `/dev/moon.html` | The moon |
| `/dev/alien.html` | The alien on plain ground, with camera presets and buttons for sip, blink, beats |
| `/dev/model-viewer.html` | Any GLB on a turntable |

Scripts (Playwright; screenshots land in `screenshots/`, which is not in git):

| Command | What it does |
| --- | --- |
| `node scripts/screenshots.mjs --gpu --scroll "0,#about,end" --widths 1440,390` | Screenshots of the real page at ids, pixel offsets or `end`. |
| `node scripts/bh-shots.mjs --mode site --p 0.05,0.5` | The real page at pinned-progress positions of a stage. `--stage "[data-lens-stage]"` for the projects; `--mode dev --page lens` for a harness page. |
| `node scripts/lens-swipe.mjs` | Drives the ring of cards on the real page (drag, fling, click, keys, wheel, touch) and checks 26 things; `--bare` for frame times without stills. |
| `node scripts/work-shots.mjs` | Re-captures the further views of each project from the live sites into `public/work/`. |
| `node scripts/lens-motion.mjs --from 1` | The move from one project to the next on the real page: turns the wheel past the hold, takes stills while the sky glides, and reports frame times. |
| `node scripts/bh-scrolltrace.mjs` | Frame times during a real wheel scroll. `FROM="[data-lens-stage]"` to start elsewhere; `URL=` to point at the preview build. |
| `node scripts/bh-perf.mjs` | GPU cost of the black hole per tier, at rest. |
| `node scripts/moon-shots.mjs`, `alien-shots.mjs`, `model-shots.mjs` | Stills of those harness pages. |
| `node scripts/glass-probe.mjs axe --url http://localhost:5173` | Accessibility scan. |

Playwright only uses the real GPU when Chromium is launched with `--use-angle=d3d11 --enable-gpu`; the scripts do this (`screenshots.mjs` with `--gpu`). With default flags it is software rendering and the scenes fall back.

## Working practice that has mattered

- **Measure frame rate while scrolling, not at rest**, and on the production build. The dev server is about twice as slow.
- **Never put a scroll-driven custom property on a large subtree.** Use `data-bh-vars` on the small element that needs it.
- **Animate only opacity and transform on anything large**, and on anything laid over a canvas.
- **Never ask for a shader's compile status before it has finished in the background**; it blocks for the whole compile.
- **Look at what was made.** Screenshot, compare with the reference, fix, repeat. Say plainly when only stills were checked: the owner judges motion themselves.
- In the Bash tool on this machine, a heredoc containing an apostrophe fails; write the script to a file instead.

## Known issues and what has not been done

- **Building the moon stalls the page for about a third of a second.** It is held back until the visitor has stopped scrolling on a project (or reaches the third), which hides it, but the work itself is not split up.
- **Performance is only known on one machine, and not for the projects as they are now.** The lensed sky as it is on `main` was measured scrolling on the production build on an RTX 4060 laptop: 0% and 1% of about 3,780 frames over 20ms, the slow ones where the moon is fetched and built (the third project) and where the lens hands over to the moon. The horizon's band adds three noise lookups a pixel inside the shadow and has not been measured on the production build or on any lower tier; on the dev server a move between projects had no frame over 20ms. The moon has not been measured per tier. Nothing has been measured on a mid-range laptop or a phone.
- **Nothing has been tested in Safari or Firefox**, or on a real phone or tablet.
- **The move between projects has been watched only as a strip of stills** taken a third of a second apart on one GPU (no frame over 20 ms during it on the dev server, RTX 4060). Its feel, the length of the hold before it sets off, and how it reads on a trackpad or a phone, where a flick can cross two projects, are for the owner to judge.
- **The ring of cards, the glow and the new ending have not been watched moving, nor tried on a real trackpad, phone, Safari or Firefox.** Dragging held 60 fps on the dev server (RTX 4060) at desktop and emulated phone sizes; the production build was not measured. Texture memory for the projects went from 34 MB to about 94 MB on desktop.
- **On short wide screens the streaks under the horizon reach the top of the words.** They are faint there; nothing was done about it.
- **The alien's motion has only been judged from stills**, as has the bobbing of the pins' badges.
- **The moon's generated relief is only shaded, not shadowed, outside the baked close-up.** The tiling craters and grain brighten and darken the ground but cast nothing. The heights needed are already in the tiles' alpha; the planned step is a short march toward the sun in `moon.frag.glsl` with step counts per tier (see `assets-src/README-moon.md`). More tonal range (mare against highland) was also asked for and not done.
- **Up close**: the beer bottle's glass reads as glossy and opaque; his fingers go about halfway round it; mid-sip, from the settled camera, the bottle crosses in front of one eye; a few pale flecks remain along the hood seam by the collar, where the texture atlas bleeds and the dye is deliberately cautious next to skin.
- **The sections do not flow into one another as one camera move.** Each scene starts and ends in black.
- **The black hole's still image** (`public/work/blackhole.jpg`) does not match the scene.
- **The flat moon picture** in the fallback is the owner's first reference: a different alien, in a space suit.
- The ambient sound has never been listened to.

## Files in the repo root that are not the site

`uiref.png`, `characterref.png` (the hero's references; `characterref.png` is also the source the figure is cut from), `reference.mp4`, `texteffect.mkv`, `bigtext.png`, `scene.png`, `Blackholeref.mp4`, `Alienchairref.jpg` are the owner's reference media, untracked. Do not delete them; ask whether to commit or ignore them. Two more references are on their Desktop: the alien picture the model was made from and the screenshot with the moon's outline drawn on it. `animatedbg.mp4` is tracked: it is the source of the purple field.
