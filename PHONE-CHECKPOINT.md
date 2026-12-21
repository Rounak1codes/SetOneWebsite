# Interactive phone demo checkpoint

Base: main at eda3f3b. This is an unfinished local checkpoint in SetOne-Showcase.

## Saved
- Replaced the old hero planner markup in index.html with a phone containing Meal Snap, Today, and Study & Focus screens.
- Added a locally bundled, generated rice-and-dal sample photo in assets/sample-lunch.jpg. The local preview allows that asset, its JPEG MIME type, and the planned phone.css file.
- Added links and controls for a sample snap, portion selection, confirmation, Today totals, study ratings, and feature navigation. These are markup only at this checkpoint.

## Resume here
1. Create phone.css for the dimensional handset, usable screen layouts, and a horizontally scrollable snap track. Keep ordinary vertical page scrolling, reduced motion, and mobile touch targets.
2. Replace scene.js. It still targets the removed layered planner and will error on this checkpoint. Wire photo → estimate → servings → confirm → Today; keep the walkthrough in memory and prevent duplicate logging. Connect the rating, reset, swipe, and keyboard-accessible screen selectors.
3. Update no-script.css and README.md for the phone experience. Preserve the static walkthrough when JavaScript is disabled. Remove obsolete hero-only styles after checking shared selectors.
4. Run node check.mjs and verify Chrome desktop/mobile, keyboard/touch, horizontal switching, reduced motion, no JavaScript, local assets under CSP, and privacy/deletion links. Check the phone visually at 320 and 390 px. The new stylesheet and behavior have not been implemented or tested yet.
5. Keep the app repository, release status, privacy placeholders, and remote unchanged unless requested. Remove this temporary checkpoint note when the feature is complete.

Preview a completed version with node preview.mjs from the showcase folder. The stable previous version remains on main.
