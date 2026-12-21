# SetOne Website

**Your day, well set.** The showcase site and interactive field guide for **SetOne** — an offline-first meal, schedule, and study planner coming to Android on Google Play.

![SetOne website hero featuring the 3D interactive phone demo](screenshots/hero.webp)

## About

This repository hosts the public landing page for SetOne. Built with semantic HTML, 3D CSS perspective, local fonts, and lightweight vanilla JavaScript, it requires no package install, build step, CDN, or app checkout.

Visitors can explore how SetOne brings meals, tasks, and spaced study reviews together on one timeline — directly inside a swipeable phone demo and an interactive field guide.

## What's Inside

- **Interactive 3D phone demo:** Try the *Meal Snap* sample photo flow (choose servings and confirm to log into *Today*), swipe or drag across *Meal Snap*, *Today*, and *Study & Focus*, or reset the in-memory sample data.
- **Interactive field guide:** Extend a fixed class to watch flexible tasks reflow around a pinned block, toggle a sample meal between planned and logged totals, and compare four spaced-review intervals (*Again*, *Hard*, *Good*, *Easy*).
- **Progressive enhancement & accessibility:** Core screen switching, field guide chapter links, and interactive radio controls work without JavaScript in browsers supporting CSS `:has()`. Respects `prefers-reduced-motion`, switching phone screens immediately.
- **Zero-dependency static build:** Fast local `Newsreader` and `Public Sans` WOFF2 fonts, WebP imagery, a matching `404.html`, strict `_headers` security policies, and an Android release FAQ and privacy policy page.

<details>
<summary>Full-page preview</summary>

![Full-page view of the SetOne website](screenshots/full-page.webp)

</details>

## Run Locally

Open `index.html` directly, or start the loopback preview server:

```sh
node preview.mjs
```

Visit `http://127.0.0.1:4173/` (pass an optional port argument to change it, and stop with `Ctrl+C`). The preview binds only to this computer and serves strictly its public file list.

## Release Checks

Run local link, asset, header, and HTTP checks:

```sh
node check.mjs
```

Run launch-readiness checks before announcing app availability:

```sh
node check.mjs --launch
```

The launch check also verifies that the privacy contact placeholder (`[CONTACT EMAIL]`) has been replaced and that the exact Google Play listing URL is present (without contacting Google). After the listing is publicly accessible, confirm the app and developer in Play Console and replace the pre-release text and action in the Android release section with the verified listing link.

## Notes & Publishing

- **Public site root:** `index.html`, `404.html`, `privacy/index.html`, `style.css`, `phone.css`, `no-script.css`, `scene.js`, and `assets/`. `404.html` uses root-relative links so it works at any missing address; host the site at the root of its domain.
- **Keep out of the public root:** Development scripts, repository metadata, `originals/` (source TTF fonts and JPEG photo behind the optimized WOFF2/WebP assets), and `screenshots/` (README previews only).
- **Security headers:** `_headers` contains the HTTP response policies used by the preview server. Include it in the published root on hosts that support it, or replicate those headers in host configuration. Verify them on the live HTTPS domain (including privacy and 404 responses), along with the certificate, HTTP-to-HTTPS redirect, mobile layout, real-device assistive technology, and store availability before launch.
- **Demo data & privacy copy:** The three phone screens use fictional planner entries and predetermined estimates (`sample-lunch.webp` is a generated sample photo), matching labels from the app's *Today*, *Nutrition*, and *Study & Focus* components. `privacy/index.html` reproduces `site/privacy/index.md` from the app project — keep it in sync (including the `your-choices-and-rights` anchor) and replace the `[CONTACT EMAIL]` placeholders in the source before publishing.
- **Licenses:** Public Sans and Newsreader license files accompany the font files inside `assets/`.
