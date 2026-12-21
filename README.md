# SetOne Showcase

Open index.html directly or run `node preview.mjs` in this folder and visit http://127.0.0.1:4173/. The preview binds only to this computer. An optional port argument changes the address. Stop with Ctrl+C.

The page uses semantic HTML, CSS perspective and local JavaScript. No package install, build step, CDN or app checkout is needed. Try the sample photo, choose the servings eaten and confirm to add the meal to Today. On Study & Focus, a recall rating changes the next review date. Swipe the phone, drag it with a mouse, or choose Meal Snap, Today or Study & Focus below it. The illustrated meal uses a generated sample photo and predetermined estimates. Demo data stays in memory, and Reset demo clears it. Without JavaScript, the three phone screens still switch, and the snap, servings and rating controls are hidden. Scroll the field guide to compare a class extension, a planned or logged meal and the review dates for four study ratings. Its chapter links and radio controls work without JavaScript in browsers supporting CSS :has(). Reduced motion switches phone screens immediately.

The three illustrative screens use fictional planner entries and labels from the app’s Today, Nutrition and Study & Focus components. The privacy page reproduces site/privacy/index.md from the app project. Keep it in sync with the source, including the your-choices-and-rights anchor. Replace the existing [CONTACT EMAIL] placeholders in the source and refresh this copy before publication. Public Sans and Newsreader license files accompany the fonts in assets. The originals folder keeps the source TTF fonts and JPEG photo behind the smaller WOFF2 and WebP versions the site uses. Do not publish it.

## Release checks

Run `node check.mjs` to check the local site. Run `node check.mjs --launch` before announcing app availability. The release check also checks for the privacy contact and the exact Google Play listing URL. It does not contact Google. After the listing is publicly accessible, confirm the app and developer in Play Console and replace the pre-release text and action in the Android release section with the verified listing link.

The public site consists of index.html, 404.html, privacy/index.html, style.css, phone.css, no-script.css, scene.js and assets/. 404.html uses links from the site root so it works at any missing address. Host the site at the root of its domain. The preview server listens on loopback and serves only its public file list. Keep development scripts and repository metadata outside the public document root.

_headers contains the HTTP response policies used by the preview. On a host that supports this file, include it in the published root. Otherwise set its headers using the host's configuration. Verify the headers on the actual HTTPS domain, including privacy and error responses. Check the certificate, HTTP-to-HTTPS redirect, mobile layout, real-device assistive technology, and store availability before announcing release.
