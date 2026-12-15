# DEKA · Our little universe

A two-person notebook built with the Next.js App Router, TipTap and a private Vercel Blob store. The cover opens a choice between the shared book and a separate browser diary.

## Reading and writing

- A fresh diary starts on 25 June 2026 and includes the birthday page for 9 September 2026. New pages default to the next date after the latest entry. All entry dates are editable.
- Use the page arrows, swipe, Space, or the keyboard arrow keys to turn pages. E opens the Writing desk on the current page, Escape leaves it, H opens the love note, and Ctrl or Command + S saves. Use the page counter to jump to any page.
- Add a photo to the letter or a dated memory. Dated pages can also hold one audio attachment. Choose files your browser can decode, up to 16 MB each. The gallery opens complete photos. The illustrated cover and calendar prints are decoration and are excluded from backups.
- An older device diary is read from deka-notebook-v2 on the same origin. The first successful migration places a copy in IndexedDB and leaves the original intact. It never converts dates silently. The first dated page offers a one-page correction in the editor if it has an older date.
- Use Settings → Export backup before replacing the diary. JSON exports are readable and include media. Use Settings → Bring in device pages in the shared book to add older pages from that browser. Importing a backup through Restore replaces the book after confirmation.
- The shared book refreshes every 30 seconds while visible, on returning to the tab and on manual refresh. Select the save indicator to check for changes. An outdated save is blocked. Export before reconciling. Keeping both versions adds different rows, including any locally retained copies of a deleted page.

## Development

Use Node 24 and run `npm ci` then `npm run dev`. Device mode needs no environment settings. For the shared book, connect a private Vercel Blob store to set BLOB_READ_WRITE_TOKEN. Use separate preview and production values for DEKA_KEYS. Set DEKA_NAMES to a JSON object mapping D and B to the display names. Deployments use separate pair and staging paths. Use a dedicated development store when testing with cloud storage.

For a **brand-new empty store** run `node scripts/make-keys.mjs /absolute/private/directory` using an existing private directory outside the repository. It writes two user key files and a keys.json file. Set DEKA_KEYS to the contents of keys.json in the appropriate server environment. Never commit these files. Keep the keys in a password manager. Replacing the keys with a newly generated pair cannot unlock an existing book. Export the book first, provision a fresh store and import the export if changing the pair.

## Storage and privacy

The browser derives separate login and wrapping keys from each randomly generated 128-bit code. The server compares a digest of the login proof, then returns a wrapped shared AES key for the matched reader. Text and attachments are encrypted in the browser with AES-GCM and fresh IVs. Login proofs are bearer credentials and must be protected with HTTPS. The raw key is never placed in a URL. The shared book locks on a full reload or when Lock is selected. The device-only diary has no lock.

Each save commits an encrypted manifest using an ETag check. New media are uploaded in encrypted chunks first. Old media are removed after commit. Failed transfers or simultaneous edits can leave unreferenced encrypted chunks. Large books are limited by browser memory, IndexedDB capacity and the hosting plan. The encrypted text manifest must fit within a 4 MB request. There is no programmed page-count limit. All attachments are read during the first shared load. A failed save is flagged and can be retried or exported. Shared pending drafts use encrypted browser storage where available. Avoid editing the same book in multiple tabs of one browser.

## Checks

Run `npm run lint` for TypeScript, then `npm run build` and `npm run start -- -H 127.0.0.1 -p 3050`. With Python Playwright and Chromium, WebKit and Firefox installed, run `python tests/diary.py`. This exercises isolated local browser profiles, including migration, keyboard and touch input, rich text, media, backups and page deletion. The test does not access a real shared diary.
