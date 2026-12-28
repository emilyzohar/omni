# Repair the Live Server startup

This package is the **original-design functional update**, with a compatibility repair. It is not the earlier Streamlined redesign.

## Why the two console errors happened

The earlier Streamlined app's exact line 383 refers to `sheet.addEventListener('close', ...)`. That app expects a dialog ID of `sheet`. The original-design HTML instead uses `itemModal`. Combining those versions, or loading a stale JavaScript file from a service-worker cache, causes the null error. Optional chaining the listener would not repair the incompatible app.

The old original-style HTML's manifest link also used an absolute `/omni/manifest.webmanifest` path. If Live Server serves the project at the root of port 5500, that path returns 404. This package uses relative paths in all pages, both manifests, and the build helpers. It also keeps the old diary bookmark working and disables automatic service-worker caching and release push registration on loopback development URLs only. Hosted release notifications remain unchanged.

## Use a clean, matching set of files

1. Stop VS Code Live Server.
2. Save a backup or Git commit of the project and preserve your existing `.git`, `.env` files and `runtime-config.js`.
3. Extract this entire ZIP. Copy the contents of the extracted `omni-original-fixed` folder into your existing project, choosing replace for matching app files. **Do not copy only index.html or only app.js.** Alternatively, open the extracted directory in VS Code directly and copy your existing environment/runtime configuration to it before previewing. The original visual design is unchanged.
4. In Chrome DevTools on the old local Omni tab, open **Application → Service Workers**. Unregister the Omni service worker for the local preview, then close the old tab. You can also choose **Bypass for network** while testing. Do not select Clear site data, clear Local Storage, or delete IndexedDB: those may contain your logs.
5. Restart Live Server and open `http://127.0.0.1:5500/index.html` (adjust for the actual port/folder shown by Live Server). The diary is at `calendar.html`. Reload the page. The old `index.html#diary` URL redirects to the correct calendar page.
6. Sign in to your original account if prompted. Local-only data is origin-specific; changing the port or hostname may change which local data you see. No database reset is required.

An optional installer is included. From this extracted folder use:

```sh
node install-original-fix.mjs "/full/path/to/omni"
```

This is a dry run. Add `--apply` to perform the copy. Files it replaces are backed up, and the existing runtime config, environment files and Git history are left alone.

## Checks

- Actual HTTP requests against a local test server returned 200 for the five page markup files, manifest, launch URL and icon from both a root-mounted and /omni/-mounted project.
- The existing cloud state and Wrapped tests, the daily-picks tests and preview compatibility tests pass. Syntax checks pass.
- Original style.css, app-shell.css, ui.css, wrapped.css, and original diary calendar markup are byte-identical.
- Live authenticated UI/API calls and a full Vite production build were not verified in this environment. The local preview intentionally does not automatically subscribe to hosted release push.
