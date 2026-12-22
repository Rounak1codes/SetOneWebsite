# SetOne Website

**Your day, well set.** The showcase site and interactive field guide for **SetOne**, an offline-first meal, schedule, and study planner available as an early-access Android APK.

Website source originally published in [Rounak1codes/SetOneWebsite](https://github.com/Rounak1codes/SetOneWebsite).

## About

This repository hosts the public landing page for SetOne. It uses semantic HTML, 3D CSS, local fonts and Framer Motion's DOM API for scroll reveals and transitions. The build bundles JavaScript locally with esbuild.

Visitors can explore real Android screens with labeled demo data, then try the interactive scheduling, nutrition, and study field guide.

## What's Inside

- **Meal Snap demo:** Scan the sample photo, adjust the serving, and confirm to see the result in Today and Nutrition. The demo runs in the browser and has an Android screenshot view.
- **Android screenshot gallery:** Swipe or choose a screen to browse Today, Schedule, Nutrition, Activities, Water, and Coach with example timeline entries and totals.
- **Interactive field guide:** Extend a fixed class to watch flexible tasks reflow around a pinned block, toggle a sample meal between planned and logged totals, and compare four spaced-review intervals (*Again*, *Hard*, *Good*, *Easy*).
- **Progressive enhancement & accessibility:** Core screen switching, field guide chapter links, and interactive radio controls work without JavaScript in browsers supporting CSS `:has()`. Respects `prefers-reduced-motion`, switching phone screens immediately.
- **Static output:** Local `Newsreader` and `Public Sans` WOFF2 fonts, WebP imagery, the Android APK, a matching `404.html`, and security headers.

## Run Locally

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
- **Demo data & privacy copy:** The three phone screens use fictional planner entries and predetermined estimates (`sample-lunch.webp` is a generated sample photo), matching labels from the app's *Today*, *Nutrition*, and *Study & Focus* components. `privacy/index.html` reproduces `site/privacy/index.md` from the app project — keep it in sync (including the `your-choices-and-rights` anchor) and replace the `[CONTACT EMAIL]` placeholders in the source before publishing.
- **Licenses:** Public Sans and Newsreader license files accompany the font files inside `assets/`.
