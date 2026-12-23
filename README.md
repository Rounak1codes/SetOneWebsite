# SetOne Website

**Meals, tasks and study. One timeline.** This is the landing page for **SetOne**, an offline-first Android planner (early access) that fits flexible tasks around your classes, logs meals from photos and tells you what to review next.

![Landing page hero: a 3D day dial with a phone showing the SetOne app](screenshots/hero.jpg)

## Screenshots

| Plan around class | Log lunch |
|---|---|
| ![Schedule chapter with the day dial at 09:00](screenshots/plan.jpg) | ![Nutrition chapter with a sample meal](screenshots/meal.jpg) |
| **Time your next review** | **Take a look inside** |
| ![Study and focus chapter with a review date](screenshots/study.jpg) | ![Stack of six app screens](screenshots/inside.jpg) |

**Meal Snap demo** — try logging a sample lunch right in the browser.

![Meal Snap demo](screenshots/demo.jpg)

**On phones**

<p>
  <img src="screenshots/phone-hero.jpg" width="260" alt="Landing page on a phone">
  <img src="screenshots/phone-plan.jpg" width="260" alt="A chapter on a phone with its control panel">
</p>

*All app screens show made-up demo data.*

## About

A static site in semantic HTML and CSS, with three.js for the 3D scenes, Framer Motion's DOM API for scroll reveals and transitions, local fonts, and esbuild for the build.

## What's Inside

- **AI Coach preview:** Select one of four prompts and press the yellow arrow to see a sample response. The questions and answers are local examples in `index.html`. The preview makes no AI requests. The 3D phone uses the same prompt labels and icons.
- **Meal Snap demo:** Scan the sample photo, adjust the serving, and confirm to see Today's calories, macros and progress bar update. The demo runs in the browser. Links to it (the header's **Meal Snap demo** button and **Try Meal Snap**) open with a short circle transition; with reduced motion they jump straight there.
- **Take a look inside:** Scroll, or choose a name, to bring Today, Schedule, Nutrition, Activities, Water, or Coach to the front of the 3D stack.
- **Interactive field guide:** Extend a fixed class to watch flexible tasks reflow around a pinned block, toggle a sample meal between planned and logged totals, and compare four spaced-review intervals (*Again*, *Hard*, *Good*, *Easy*).
- **Progressive enhancement & accessibility:** Field guide chapter links and interactive radio controls work without JavaScript in browsers supporting CSS `:has()`; the Meal Snap demo then shows the Today screen. Respects `prefers-reduced-motion`, switching phone screens immediately.
- **Static output:** Local `Newsreader` and `Public Sans` WOFF2 fonts, WebP imagery, the Android APK, a matching `404.html`, and security headers.
- **3D scenes:** `scene.js` loads `world.js` (three.js) for the day dial and the six-screen stack; `world.css` lays them out. Without WebGL 2, or if the scene fails, the page shows still images (`assets/day-dial.webp`, `assets/inside-app.webp`) instead. The stack hands over to the demo with `assets/demo-meal-snap.webp`, a picture of the demo phone's first screen; retake it if that screen changes.

## Run Locally

The Android APK is not stored in this repository. The build stops without it, so first put a release file named `SetOne-v<number>.apk` in `downloads/` (`npm test` expects the exact current release).

Install dependencies and start the loopback preview server:

```sh
npm ci
npm run dev
```

Visit `http://127.0.0.1:4173/` (pass an optional port argument to change it, and stop with `Ctrl+C`). The preview binds only to this computer and serves strictly its public file list.

## Release Checks

Run local link, asset, header, and HTTP checks:

```sh
npm test
```

Run launch-readiness checks before announcing app availability:

```sh
node check.mjs --launch
```

The checks verify the download link, attachment headers and APK checksum. The launch check also verifies that the privacy contact placeholder has been replaced.

## Notes & Publishing

- **Vercel:** `vercel.json` runs `npm run build` to create the website and APK output in `public/`.
- **Analytics:** The Vercel production build enables page views on the landing and privacy pages through `@vercel/analytics`. Local previews skip analytics. Query strings and fragments are removed from the reported page URL.
- **APK updates:** Replace the file in `downloads/` and update its link and build details in `index.html`, its filename in `preview.mjs` and `vercel.json`, and its filename and SHA-256 in `check.mjs`. Run `node check.mjs --launch` before pushing.
- **Android update alerts:** The build creates `/downloads/latest.json` from the version code in the APK filename. Deploy the APK and its manifest together. SetOne uses the manifest to show available updates on the phone.
- **Keep out of the public root:** Development scripts, repository metadata, `originals/` (source TTF fonts and JPEG photo behind the optimized WOFF2/WebP assets), and `screenshots/` (README previews only).
- **Security headers:** `_headers` contains the HTTP response policies used by the preview server. Include it in the published root on hosts that support it, or replicate those headers in host configuration. Verify them on the live HTTPS domain (including privacy and 404 responses), along with the certificate, HTTP-to-HTTPS redirect, mobile layout, real-device assistive technology, and store availability before launch.
- **Link preview:** The Vercel build adds the canonical link and `assets/link-preview.jpg` tags using `VERCEL_PROJECT_PRODUCTION_URL`. Local builds leave them out.
- **Demo data & privacy copy:** The phone screens use fictional entries (`sample-lunch.webp` is a generated sample photo). The `assets/app-*-demo.webp` files are Android screenshots edited to show a busy day, except `app-study-demo.webp`, which is drawn to match the app's *Study & Focus* component. `app-today-live-demo.webp` has its nutrition numbers removed so the demo can write its own; `phone.css` positions them. Replace these with fresh captures when the app's design changes. `privacy/index.html` reproduces `site/privacy/index.md` from the app project — keep it in sync (including the `your-choices-and-rights` anchor) and replace the `[CONTACT EMAIL]` placeholders in the source before publishing.
- **Licenses:** Public Sans and Newsreader license files accompany the font files inside `assets/`.
