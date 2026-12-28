# Omni functional update — original design preserved

**This is based on the original Omni project with the December Wrapped update, not on the redesigned Streamlined package.** Use it instead of that package.

## What is unchanged

- Original typography, colours, styling, card layouts, icons, diary grid, calendar sticker shapes/settings, calendar themes, mobile and desktop layouts.
- Original Up Next/TBR/Upcoming release calendar, item editor, Library, collections, provider configuration, import/sync tools, Supabase account and storage.
- Existing tracking data and archived Wrapped years. Previously supported categories are omitted from the active views, not deleted from the stored data. Social publishing is disabled; old social bookmarks lead to Profile.

## What changed

- Primary navigation: Up Next, Diary, Add, Daily picks, Profile. Upcoming remains in its original tab under Up Next. Diary opens the original calendar page.
- Profile uses the existing Library page and adds the annual Wrapped button. Wrapped has fewer headline stats, monthly filtered activity, five top genres and this-or-that rankings.
- The Add type picker has direct choices for the requested categories. Personal recipes/manual workouts can be entered without a catalogue. Videos and playlists have distinct add choices.
- Daily recommendations use the existing cards and catalogue providers. Select a category to see up to five real results. Votes and TBR saves contribute to future rankings, with the day's set cached. Recipes come from your personal library.
- New & upcoming uses the existing release feed, on a separate tab from Daily picks. It relies on available source metadata and configured catalogue API keys.

## Install into your existing project

1. Back up the existing source and data. In VS Code, commit your original project before the update.
2. Extract this archive in a separate folder; copy its contents over your existing Omni folder, including hidden .github files. Preserve your existing .git, local .env files, and runtime-config.js (your own config). Keep the earlier app backup.
3. In the original repo run `npm ci`, `npm test`, then `npm run dev`.
4. Sign into the same account, verify your original calendar looks as expected, and check saved titles, date logs, Wrapped and the new recommendations. Then run `npm run build` to check production deployment.
5. Commit and push only after completing that check. GitHub's previous account-level billing lock cannot be resolved with app code.

The original source includes compatibility routines for historical data even though the retired features are not offered in the active interface. No data migration or database reset is required, and no live account has been changed.

## Verification
The original four main style files and both original diary-calendar markup blocks were checked byte-for-byte. Original cloud merge and Wrapped unit/controller tests passed, as did the new functional tests. JavaScript syntax checks passed. A production build and a live authenticated browser/API check were not possible here: the dependency cache lacks Vite and a local browser isn't available. Check those locally before deploying.
