# DEKA · Our little universe

A Next.js diary for two. The cover opens a shared encrypted diary with the existing personal keys or aliases. The separate device diary has its own passphrase. The first day remains 25 June 2026.

## Reading and writing

- Choose Reader mode to resume the most recent page on this browser. Turn with the arrows, keyboard, drag or swipe. Use the search or calendar to jump by date, month, bookmark, favourite, text or caption. Mobile stacks the writing and keepsakes on one scrollable page. Wide screens show the two leaves side by side.
- Creative workspace opens Our diary. Use New page to create a draft. Finish page includes it in the reader. Changes to completed pages save directly. Move to drafts to hide a page while revising it. The history control restores up to 15 previous writing snapshots, leaving media untouched.
- Set an opening date on a draft and choose Seal letter. The reading view, search and gallery hide the contents until the selected day in India. This is a shared surprise, not a separate security boundary. Both key holders have the same decryption authority, including over backups. Drafts are shared.
- Use Settings for themes, the annual countdown, import, encrypted download and printing. Readable JSON contains everything in plain text. Keep it private. Printing includes finished, open pages. To move a device diary into the shared book, protect it in the original browser and then select Bring in device pages while signed in to the shared diary.
- Device passphrases and encrypted backup passphrases are case-sensitive and cannot be reset. On first use an older unencrypted copy is checked and wrapped in the same browser. A second, different legacy copy is preserved for manual review. Back up before clearing site data.

## Development and tests

Use Node 24 and npm ci. Start with npm run dev. For a production check run npm run lint, npm run build and npm run start. A local device diary does not need cloud credentials. Shared storage requires private Vercel Blob and the existing server configuration. Never commit secrets.

After building, run npm run test:sync and npm run test:browser. Browser tests use Python Playwright with Chromium, optionally specified by the CHROME environment variable. They create disposable test keys and profiles, start the production server on loopback, and use an in-memory Blob double inside the test process. SCREENSHOTS can point to a directory for synthetic test captures. No permanent credentials are written. The optional npm run test:preview runs solely in a Vercel preview build, using the private store under a unique checks/ prefix. It cleans up only those fixture objects. It does not use either diary.

## Privacy and data compatibility

DEKA_KEYS and DEKA_ALIASES hold the deployment’s access records. DEKA_NAMES supplies display names. DEKA_STARTER supplies original defaults to authenticated readers only when no shared book exists. BLOB_READ_WRITE_TOKEN stays on the server. Keep the paired keys and wrapped shared secret. Generating replacement keys for an existing encrypted book can make it unreadable.

The client normalizes shared keys before exchanging proofs. Login proofs are sent only at sign-in. A signed, same-site HttpOnly cookie is bound to a separate random value in tab memory. Cookies use Secure and the host prefix on Vercel. Lock clears the binding, requests cookie removal and drops the unlocked UI. The session expires in eight hours and the client attempts to lock after twenty idle minutes. Eight failed attempts per ten minutes are limited per login route, source address and running instance. This is not a distributed firewall. A full reload requires sign-in again.

The shared book still uses the original AES-GCM labels and private encrypted media chunks. Production uses pair/ and preview uses staging/. New captions, history, drafts and settings live in the encrypted manifest. The first update of an existing book pins its original manifest and media IDs as before-folio-v1.json before committing. The snapshot remains private. ETag conflicts offer a merge or explicit discard. Check for changes manually or wait for window focus or a 30-second foreground refresh. Already unlocked shared books can be edited offline. Pending copies are encrypted in IndexedDB and retried online or recovered after login. Keep a single editing tab per browser and reader. Offline reopening is available for a previously loaded device diary if the app assets are cached. The worker never caches the diary API.

The manifest has a 4 MB ciphertext ceiling. Large books also depend on browser memory, IndexedDB quota and the storage plan. New large still photos are resized to a maximum 1920-pixel edge when WebP output is smaller. Existing media are preserved. Uploads use a 16 MB per-file limit. Images render lazily, but the shared book still downloads all encrypted attachments on first unlock.

## Recovery

Export a current encrypted backup before any release rollback. Keep the latest deployment available to open newer backups. Use Vercel Instant Rollback to the known pre-upgrade production deployment for a code rollback. A rollback does not reverse Blob or browser storage. The old app cannot open sealed device copies and an old save can strip new fields. Avoid writes from old builds. Prefer a forward fix for the data reader. If needed, recover in a separate isolated copy using the pinned manifest and its referenced media, verify decryption with the existing key and compare with the latest export before any restore. Do not overwrite the live manifest during diagnosis.
