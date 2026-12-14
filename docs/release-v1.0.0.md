## Overview

Codex Profile Card Editor v1.0.0 is the first public release of an unofficial, local editor for turning Codex usage into PNG cards.

## Key features

- Classic 4, Classic 5 and Detailed 5 with light and dark themes
- 26- or 52-week heatmaps, exact summary values and 1× or 2× rendering
- Optional profile text, transparent PNG or WebP portraits and companion images
- Manual screenshot transcription, JSON import and last successful account recovery

## Installation

Install Node.js 22.15 or newer. Extract the source archive below. On Windows, double-click **start.cmd**. For terminal use, run `npm ci` and `npm start`. Open the address printed by the launcher. Use `npm run stop` when finished.

## Privacy

The editor starts empty on 127.0.0.1. Account reads use the official Codex app-server only on request, including batch export. Images and snapshots remain local. Check exported files before sharing them. All documentation previews use fictional data.

## Usage

Choose **Manual entry**, import `examples/synthetic.json`, or select **Read account usage** with a supported Codex sign-in. Customize the card and choose **Download PNG**. Run `npm run export` to request and export account variants.

## Known limitations

Windows is the primary desktop target. Automated checks use simulated account responses. Actual availability depends on your Codex version and sign-in. Screenshot transcription is manual. System fonts affect glyph coverage. Local files are unencrypted, and reset leaves existing exports intact.

## License

MIT for original project code and drawings. See THIRD_PARTY_NOTICES.md for upstream notices. This project is independent of OpenAI.
