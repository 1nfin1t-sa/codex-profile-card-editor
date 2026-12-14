# Third-party notices

The project license covers original contributions. Retained source and installed packages keep their own licenses. No upstream website, sample artwork or fonts are distributed.

| Component and revision | License and original copyright | Use |
| --- | --- | --- |
| [postmelee/codex-usage-profile](https://github.com/postmelee/codex-usage-profile/tree/6d3e600d2d33bb7a50147075d013ddd9b945d0b1) · `6d3e600d2d33bb7a50147075d013ddd9b945d0b1` | [MIT](licenses/codex-usage-profile.MIT.txt) · Copyright (c) 2026 postmelee | Trimmed account contract in lib/contract.js and adapted Sunday-first grid and level thresholds in lib/model.js. |
| [postmelee/codex-usage-analyzer](https://github.com/postmelee/codex-usage-analyzer/tree/ee428526b363119b3d46ca31398c71c4fd9cbd45) · 0.4.1 · `ee428526b363119b3d46ca31398c71c4fd9cbd45` | [MIT](licenses/codex-usage-analyzer.MIT.txt) · Copyright (c) 2026 postmelee | Adapted minimal stdio request sequence and projection in lib/codex.js. No experimental profile modules or analyzer runtime package. |
| [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas) and optional platform bindings · 1.2.1 | [MIT](licenses/napi-rs-canvas.MIT.txt) · Copyright (c) 2020 lynweklm@gmail.com | Installed by npm for text, drawing, image decoding and PNG encoding. Platform-specific packages are listed in package-lock.json. |
| [Chromium](https://chromium.googlesource.com/chromium/src/) broken-image icon in Canvas 1.2.1 | [Chromium BSD-style terms](licenses/napi-rs-canvas.MIT.txt) · Copyright 2015 The Chromium Authors | Internal fallback in the dependency's SVG implementation. The editor accepts PNG and WebP only. This icon is never used in the card design. |
| [playwright-core](https://github.com/microsoft/playwright) · 1.63.0 | [Apache-2.0](licenses/playwright-core.Apache-2.0.txt) · Copyright (c) Microsoft Corporation · [NOTICE](licenses/playwright-core.NOTICE.txt) | Development only, for isolated browser tests and documentation captures. Its installed package includes ThirdPartyNotices.txt and notices for bundled code, including Puppeteer-derived code. |

The application uses fonts already installed by the user. It does not redistribute font files or a browser. The tile symbol, geometric landscape, pixel companion and UI line icons are original drawings. Codex and OpenAI are used descriptively. Their marks are not licensed by this project.

The Codex CLI, Node.js, Chrome and GitHub Actions runners are external tools. The [CI workflow](.github/workflows/ci.yml) references [actions/checkout](https://github.com/actions/checkout) and [actions/setup-node](https://github.com/actions/setup-node) at pinned revisions. Both are MIT-licensed by GitHub and run separately from the editor.
