# Omni — Food history visibility and recovery

This is the complete original-style Omni source package, not a redesign and not a replacement database.

## Before installing: protect your data
A previous active-category filter excluded generic older Food rows if their subtype was not exactly Recipe or Restaurant. It did not filter the arrays sent to Supabase, so those records may still be present. This update restores their visibility without fabricating entries or relabelling unknown food as restaurants or recipes.

1. Close Omni tabs. Do not reset your database, clear browser storage or sign out of an older device.
2. Run supabase-food-check.sql in your own Supabase SQL Editor after replacing YOUR_EMAIL. The query is read-only. Export your full current user_state row privately using the separate commented backup query before making any changes.
3. To save local caches before reopening the app, copy ONLY food-recovery-check.html to your current VS Code project root. Open it on the exact same Live Server origin (same URL scheme, host and port) that contains your Omni data. Click Read local records and snapshots, then Download private backup. This page never loads the app or syncs. It includes current browser records plus any earlier profile and sync-recovery snapshots, not attachment bytes. Keep it private. If you used a hosted Omni origin, the local Live Server origin is different; use the cloud check first.
4. After securing backups, install the compatibility update below. The existing Food Library category and diary row represent both restaurants and recipes; records without an explicit subtype remain generic Food. Select Food in Library type filters and check the diary Food visibility if you previously hid it. No old food cards or dates are automatically merged or rewritten during startup.
5. If the missing logs are absent from the current cloud and local cache, do not restore the entire database. Check older snapshots or an unsynced device offline; we can recover just the missing records after comparing the backups. The update cannot reconstruct genuinely deleted dates.

## Install in VS Code
1. Back up your currently working repository (commit or duplicate it).
2. Extract this archive and copy its contents into your existing Omni repository root. Keep your existing .env, config.js and runtime-config.js if you customized them. Do not reset your Supabase database or clear site storage.
3. Open the existing repository folder (the folder containing index.html) in VS Code. Use the same site origin/port you already use so local data remains accessible.
4. Run the Live Server extension on index.html, or run `python3 -m http.server 5500` in that folder and open http://127.0.0.1:5500/index.html.
5. For the Vite production build: `npm install`, `npm test`, `npm run build`. The existing GitHub Actions workflow deploys dist/.

If your previous Live Server URL included /omni/, keep that path and port. Your browser storage is origin-specific, and your synced data remains in Supabase. When changing versions, close all Omni windows, then reopen. If a stale service worker interferes, unregister only the old worker, not all site data.

## Repeat logging and saved recipes
- Open an item to access Log rewatch / Log reread / Cook again / Log visit and its history. Library cards, Up Next and recommendations have no extra repeat shortcuts. Existing poster dimensions, navigation and diary stickers are unchanged.
- Choose the date in the history dialog, or use Add > Log with the same title to save a new dated repeat automatically. For a saved TV show, select individual episodes in Add; a previously watched episode is logged as a rewatch and a new episode as a first watch. There is no whole-show rewatch option. Bulk series completion remains a separate, original-completion action. Existing legacy whole-show logs are preserved.
- Open a TV show, choose a season using its arrow, and press the labelled Rewatch button beside a watched episode. The form is scoped to that episode, with today selected by default. You can also open the episode and use Log rewatch. A checked playlist video retains its repeat icon. These actions open dated history instead of removing watches. Remove log deletes only the selected record. Undo immediately restores a removed record or removes the newly added one. Original completion can still be undone separately where safe.
- Add > Recipe > Manual title: type the recipe name. A unique exact match loads the saved recipe automatically; partial or ambiguous matches offer a list. Existing notes, links, attachments and other details are reused. Choose a new cooking date and click Log recipe. New titles use the usual Add form. No duplicate recipe card is created.
- Repeated logs are stored exactly like existing history, and the current diary and Wrapped reflect them. A same-date duplicate requires confirmation. A closed year's already-finalized Wrapped remains frozen.
- If the previous Episode Rewatch Update is installed, the required app files for this recovery revision are app.js, daily-picks.js, wrapped-core.js, food-compat.js (new) and sw.js. Copy the full package if needed, after backups. No database migration is required.

## Diary Wrapped functionality retained
- Wrapped uses a quieter, navy-and-paper design with a ruled year-in-review journal, existing diary stickers, saved cover artwork, and understated labels.
- Tap any monthly chart point or number in the optional monthly table to open all the dated titles behind the count. Exact overlaps list all matching content types; title rows expand to show dates, episode numbers, visits, completions and reading days.
- Taste has separate film, TV and book genres, original screen releases by decade and language, restaurant categories, music artists and repeat choices when those fields or logs exist. Every breakdown opens its contributing titles. Missing metadata is reported, not guessed.
- Any existing annual archive works with the new display; the archive schema, date gating, quiz and sync behavior are unchanged. 
- The full ZIP includes the complete original-style app, previous Wrapped revisions, tests and documentation.

## What's included from the previous revision
- Unselected tabs and status controls use dark text, including after changing selection.
- Up Next still contains the original diary calendar, with original icons, sticker assets and styling.
- Upcoming opens the existing personal release/appointment timeline in its own page; Daily recommendations continues to have the separate New & upcoming catalogue.
- Profile has a single heading, Yearly Wrapped, the original Stats panel at the bottom and no Collections controls. Existing collection data is retained but hidden.
- Wrapped: one monthly line per logged content type, interactive legend, ranked favourite banners, and data-based editorial highlights. The quiz continues to save each choice.
- Current-year Wrapped unlocks December 18. December 31 is saved automatically and updated with available logs until year-end. The next launch after the year ends finalizes the archive. Older missing recaps are generated from dated logs, while existing historical archives are kept. No manual snapshot button.
- A website cannot run JavaScript while entirely closed. If it is closed at midnight, archiving occurs next time you open the app with your data loaded. Signed-in devices wait for a successful cloud refresh or sync before writing automatic archives.

## Verification
`npm test` covers archive dates, catch-up, frozen snapshots, quiz persistence, monthly legend filtering, route fixes, metadata, and cloud merging. A live authenticated Supabase session and browser visual review are not included in the offline tests.
