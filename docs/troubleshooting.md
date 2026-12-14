# Troubleshooting

[Home](../README.md) · [Installation](installation.md) · [Usage](usage.md)

| Symptom | What to check |
| --- | --- |
| The start window closes | Run `node --version` and `npm.cmd ci` in a writable extracted folder. Use Node.js 22.15 or later. |
| The browser cannot connect | Run `npm start` again and open the exact printed URL. A port conflict may have changed it. Avoid replacing 127.0.0.1 with another hostname. |
| Native canvas fails to load | Stop the service and reinstall with `npm ci` on the target machine. Allow npm optional platform packages. Do not reuse node_modules across systems. |
| No usage yet | Choose Manual entry or import the synthetic JSON. Downloads require at least one valid summary value or daily row. |
| Account read failed | Verify the CLI installation, supported ChatGPT sign-in, network access and app-server version. Configure CODEX_BIN before startup if needed. Never paste credentials into the editor. |
| Out of date | Check the capture timestamp and retry the read. Batch export returns a failing status if it had to use a cached snapshot. |
| Another session changed the card | Reload, recheck all fields and export again. |
| Missing glyphs | Install a system font for that language and restart the local service. |
| Missing heatmap days | Check the capture day, activity range and date format. Counts and levels must be in separate imports. |
| Upload rejected | Export a single-frame PNG or WebP with each side at most 4096 pixels and file size up to 6 MiB. |

If a problem persists, reproduce it in a fresh copy with only fictional inputs. Avoid sharing paths, logs or real card data.
