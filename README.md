<h1 align="center">Codex Profile Card Editor</h1>
<p align="center"><strong>Your Codex activity, drawn locally.</strong></p>
<p align="center">English · <a href="README.zh-TW.md">繁體中文</a> &nbsp; / &nbsp; <a href="#quick-start">Quick start</a> · <a href="docs/usage.md">Guide</a> · <a href="docs/privacy.md">Privacy</a></p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-447bd1"></a>
  <a href="docs/installation.md"><img alt="Node.js 22.15 or newer" src="https://img.shields.io/badge/Node.js-%E2%89%A522.15-31846c"></a>
  <a href="docs/installation.md"><img alt="Windows desktop" src="https://img.shields.io/badge/desktop-Windows-346edb"></a>
  <a href="https://github.com/1nfin1t-sa/codex-profile-card-editor/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/1nfin1t-sa/codex-profile-card-editor/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/1nfin1t-sa/codex-profile-card-editor/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/1nfin1t-sa/codex-profile-card-editor"></a>
</p>

![Codex Profile Card Editor with a fictional profile, pixel robot and blue activity grid](docs/images/hero.png)

Turn an account summary or a handful of numbers into a PNG you can share. Pick a layout, add a portrait and a companion, then review the exact card in a local browser. Manual mode works offline after installation.

**Every preview uses synthetic example data.** The geometric avatar and pixel robot are original drawings. The editor starts empty. This is an unofficial community project, independent of OpenAI.

## Quick start

**Windows** · Install [Node.js](https://nodejs.org/) 22.15 or newer with npm. [Download the release](https://github.com/1nfin1t-sa/codex-profile-card-editor/releases/latest), extract the source ZIP to a writable folder and double-click **start.cmd**. It installs missing dependencies on first use and opens the editor. **stop.cmd** stops this copy.

**With Git** · Run the following in a terminal, then open the printed loopback URL.

```sh
git clone https://github.com/1nfin1t-sa/codex-profile-card-editor.git
cd codex-profile-card-editor
npm ci
npm start
```

1. Try **Import JSON** with [synthetic.json](examples/synthetic.json), choose **Manual entry**, or explicitly **Read account usage** with a signed-in Codex installation.
2. Enter any profile fields you want to show. Select **Avatar** or **Companion** for a transparent PNG or WebP.
3. Pick a theme, layout, 26 or 52 weeks and 1× or 2×. Check **Usage details** and choose **Download PNG**.

Run `npm run stop` when finished. See [installation and requirements](docs/installation.md) for CLI detection and platform notes. No GitHub login, separate API key or hosted database is required.

## Inside the editor

[![Dark editor showing a live preview and profile controls](docs/images/editor-dark.png)](docs/images/editor-dark.png)

<details>
<summary>Open the light editor and card</summary>

![Light editor](docs/images/editor-light.png)
![Light classic card](docs/images/card-classic-light.png)

</details>

## Choose a layout

| Classic 4 | Classic 5 | Detailed 5 |
|:---:|:---:|:---:|
| [![Classic 4](docs/images/card-classic-dark.png)](docs/images/card-classic-dark.png) | [![Classic 5](docs/images/card-five-stats.png)](docs/images/card-five-stats.png) | [![Detailed 5](docs/images/card-detailed.png)](docs/images/card-detailed.png) |
| Lifetime and peak tokens, current and longest streaks | Adds the longest task | Adds raw integers, dates and a legend |

[View a 52-week card](docs/images/heatmap-52-weeks.png) · [Compare the light theme](docs/images/card-classic-light.png) · [Understand the numbers](docs/usage.md)

- **Customize** optional name, handle and plan text with Unicode support. A circular crop fits a portrait. Companions keep their aspect ratio.
- **Read the grid** from Sunday to Saturday down each column. Blue intensity follows usage. Missing days, recorded zeroes and future days stay distinct. A dash means the value is unknown.
- **Recover** the last successful snapshot if a refresh fails. The card flags stale data. Manual and account snapshots stay separate.
- **Export** a 998 × 612 classic card at 26 weeks or redraw it at 1996 × 1224. Detailed cards and long names use more height. The 52-week grid shortens the card.

## Privacy and security

The editor binds to `127.0.0.1`. It starts without contacting Codex. **Read account usage**, **Refresh & export account PNGs**, `export.cmd` and `npm run export` ask Codex to contact its official service. The editor sends no images or statistics to maintainers. It has no analytics, remote fonts or tracking scripts.

**Review what you share.** Settings, images and snapshots in `private/` and generated PNGs in `exports/` are ordinary local files. Reset clears the editor's saved data. It leaves exported files and browser downloads intact. [Privacy boundaries](docs/privacy.md) · [Report a vulnerability](SECURITY.md)

## How it works

The [Codex app-server](https://learn.chatgpt.com/docs/app-server) handles sign-in and `account/usage/read`. The editor keeps five summary fields and dates with daily counts. Manual input follows a separate validation path. Both feed the same local PNG renderer. No session logs are read.

| Area | Responsibility |
| --- | --- |
| [public](public/) + [lib](lib/) | English interface, loopback service, snapshots and rendering |
| [examples](examples/) + [docs](docs/) | Blank template, synthetic JSON and guides |
| [scripts](scripts/) + [test](test/) | Reproducible artwork, browser checks and automated tests |

## FAQ and troubleshooting

<details>
<summary>Can I work from a screenshot?</summary>

Yes. Transcribe only visible values in **Manual entry**. Keep abbreviations like `1.2B` and leave unknown fields blank. Use [the template](examples/blank.json) to include dates or activity levels. There is no OCR or screenshot upload service.

</details>

<details>
<summary>Why is a snapshot marked out of date?</summary>

A refresh failed or the account snapshot is over 24 hours old. Check the Codex sign-in and connection before refreshing. An empty first read leaves the editor available for manual use.

</details>

<details>
<summary>How do I export several sizes?</summary>

Run `npm run export` or double-click `export.cmd` to request account usage and write nine PNGs under `exports/`. A failed read with a cached snapshot writes marked copies and returns a nonzero status. Use **Download PNG** for a manual card.

</details>

[Startup, permissions, fonts and image issues](docs/troubleshooting.md) · [Full usage guide](docs/usage.md)

## Contributing and license

Run `npm test` and `npm run build`. Please use fictional data for reports and pull requests. See [Contributing](CONTRIBUTING.md), [Changelog](CHANGELOG.md) and [third-party notices](THIRD_PARTY_NOTICES.md).

Thanks to [codex-usage-profile](https://github.com/postmelee/codex-usage-profile), [codex-usage-analyzer](https://github.com/postmelee/codex-usage-analyzer), [Canvas](https://github.com/Brooooooklyn/canvas) and [Playwright](https://github.com/microsoft/playwright).

[MIT License](LICENSE) · Codex Profile Card Editor Contributors. OpenAI does not publish, maintain or endorse this tool. Product names belong to their respective owners.
