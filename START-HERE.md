# Omni — Diary-style Wrapped update

This is the complete original-style Omni source package, not a redesign and not a replacement database.

## Install in VS Code
1. Back up your currently working repository (commit or duplicate it).
2. Extract this archive and copy its contents into your existing Omni repository root. Keep your existing .env, config.js and runtime-config.js if you customized them. Do not reset your Supabase database or clear site storage.
3. Open the existing repository folder (the folder containing index.html) in VS Code. Use the same site origin/port you already use so local data remains accessible.
4. Run the Live Server extension on index.html, or run `python3 -m http.server 5500` in that folder and open http://127.0.0.1:5500/index.html.
5. For the Vite production build: `npm install`, `npm test`, `npm run build`. The existing GitHub Actions workflow deploys dist/.

If your previous Live Server URL included /omni/, keep that path and port. Your browser storage is origin-specific, and your synced data remains in Supabase. When changing versions, close all Omni windows, then reopen. If a stale service worker interferes, unregister only the old worker, not all site data.

## This revision
- Wrapped uses a quieter, navy-and-paper design with a ruled year-in-review journal, existing diary stickers, saved cover artwork, and understated labels.
- Tap any monthly chart point or number in the optional monthly table to open all the dated titles behind the count. Exact overlaps list all matching content types; title rows expand to show dates, episode numbers, visits, completions and reading days.
- Taste has separate film, TV and book genres, original screen releases by decade and language, restaurant categories, music artists and repeat choices when those fields or logs exist. Every breakdown opens its contributing titles. Missing metadata is reported, not guessed.
- Any existing annual archive works with the new display; the archive schema, date gating, quiz and sync behavior are unchanged. 
- If you already installed the previous Annual Recap Update, only app.js, wrapped-core.js, wrapped-ui.js, wrapped.css and sw.js are required for the new functionality. The full ZIP also contains updated automated tests and documentation. No changes to the actual diary, navigation, data configuration or Supabase are required.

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
