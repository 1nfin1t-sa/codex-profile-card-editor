# Contributing

Use a separate, clean checkout for development. Never copy an entire existing installation into a checkout. Prefer small changes with tests and English controls.

1. Run `npm ci`, `npm test` and `npm run build`.
2. Run `npm run test:browser` with Chrome installed. It uses a temporary profile, temporary data directory, isolated port and simulated account reader.
3. To reproduce the images, use `npm run demo` and `npm run test:browser -- --capture`. Review all images at full size. Font metrics and browser rasterization may differ between systems.
4. Stage only named, reviewed files. Update the explicit path list in [scripts/audit.js](scripts/audit.js) if a file is intentionally added or removed. Run `git diff --cached --check`, review the staged diff and run `npm run audit:tree` before committing. This audit reads the Git index and requires Git. It complements manual review.
5. Document dependency changes and keep both README files aligned. Never attach real card data, screenshots, logs, credentials or device paths.

For a release, inspect the final commit contents and verify a new checkout using only committed files. Run the tests without a real Codex account. Confirm CI before tagging. This project is distributed as GitHub source only.
