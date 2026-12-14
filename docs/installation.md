# Installation

[Home](../README.md) · [Usage](usage.md) · [Troubleshooting](troubleshooting.md)

Use a writable local folder, a current desktop browser, Node.js 22.15 or later and npm. Node 24 is the recommended baseline. No global npm module is required for manual editing. Installing dependencies needs registry access unless they are already cached.

## Windows

Extract the release archive first. Double-click **start.cmd** to install missing dependencies and open your browser. **stop.cmd** stops the editor in this folder. **export.cmd** explicitly reads the signed-in Codex account and writes a batch of PNGs.

Alternatively, open a terminal in the extracted folder and run `npm ci`, then `npm start`. On PowerShell systems where the npm script is blocked, use `npm.cmd`. Do not change the system execution policy. Paths with spaces and Unicode characters are supported.

Open the exact address printed by the launcher. It tries port 48760, then the next 64 ports on 127.0.0.1. Repeated starts reuse the running editor. Closing the tab leaves the background process running. Run `npm run stop` to close it.

## macOS and Linux

Use the same npm commands in a terminal. The CI matrix covers the local service, mocked CLI integration and PNG tests. Windows is the primary desktop target. Interactive usage with a real Codex sign-in on other platforms is unverified. A desktop font covering your script must be installed. Linux users may need a system package such as Noto Sans CJK.

## Optional account integration

Install and sign in to [Codex](https://developers.openai.com/codex/cli/) using a ChatGPT account that supports usage reads. Verify the installation independently before enabling account access.

1. To choose a particular trusted binary, set `CODEX_BIN` to its absolute path before starting the editor. An invalid override fails closed. Stop and restart after changes.
2. Otherwise the editor searches absolute directories on PATH. Use a trusted PATH. On Windows it looks for a native executable or the official npm package next to a Codex shim. It calls the package entry through Node without evaluating the shim as a command.
3. Windows can also discover a publisher-signed desktop installation. macOS checks the application bundle as a fallback. The service launches only the app-server argument without a shell.

An existing account session is optional. With no Codex installed, choose **Manual entry** or **Import JSON**.

## Update

Stop the editor. In a clean Git checkout, use `git pull --ff-only` and then `npm ci`. Review the release notes first. Keep local data private when backing up this folder. Never overlay a public checkout with files from a different editor installation.
