# LUEMI — registration refresh, first slice

- Replace the welcome art direction and copy; keep the branded wordmark and Telegram-safe boot/transition machinery.
- Style the actual seven-stage current registration renderer (identity, date/consent, place, preferences, optional bio/interests, photos, preview). Do not alter auth, consent, validation, photo rules, existing drafts, publishing, data, or the approved profile morph.
- Surface a visible step counter, add a browser back control only when Telegram does not own it, and add an optional-stage shortcut without discarding entered data. Explain the three-photo threshold and distinguish preview from publication.
- Verify the source contracts, TypeScript, actual root hero with synthetic Telegram and real registration renderer with synthetic inputs in Chromium. Check at least the existing default Android-sized route and narrow mobile. No real accounts, production config, migration, merge, or deploy in this slice.
- Later slices after review: Discovery/profile, matches/chats, trust and operations. This is not a full app release.
