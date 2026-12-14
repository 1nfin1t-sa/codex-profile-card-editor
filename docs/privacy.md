# Data and trust boundaries

[Home](../README.md) · [Security reporting](../SECURITY.md)

| Action | What happens |
| --- | --- |
| Start, edit, preview or import | Your browser talks to the editor on 127.0.0.1. A fresh installation has no profile or account data. |
| Read or refresh account usage | A local Codex app-server handles authentication and network access to the official service. The editor requests the usage summary and daily buckets. |
| Download or batch export | The editor writes PNGs to disk. Batch export also initiates an account read. |
| Reset | The editor removes saved profile data, manual entries, account snapshots and imported images. Exports remain. |

There is no maintainer upload service, analytics, tracking script or remote font. The editor does not parse authentication files, browser cookies or session logs. It never calls a separate private profile endpoint. Installing npm packages, browsing GitHub and running Codex are separate activities with their own network behavior.

## Local storage

- `private/` holds local settings, normalized images, manual data, the most recent successful account snapshot, a generic error marker and local service state.
- `exports/` holds images with the exact fields you chose to display. Browser downloads may create additional copies.
- Files are ordinary local files without application-level encryption. Use an individual OS login and a private folder outside shared drives, cloud sync and public web roots. The editor cannot revoke shared copies or erase backups.

A failed refresh never replaces the last good account snapshot. After a failure or 24 hours the account card carries an **Out of date** label. If a different person will use the machine, reset the editor, remove exported copies as needed and stop the service first. Switching Codex accounts does not clear earlier editor data.

## Threat model

The service restricts the host and origin, checks browser fetch metadata and custom request headers, rejects stale editor revisions and serves a fixed set of assets. It does not listen on a LAN address. Local programs and other users with access to your machine may still reach the service or read your files. Do not expose the port through tunnels, proxies or port forwarding. Use trusted software, browser extensions, PATH entries and input images.

Check the rendered card and any visible handle, dates, artwork and statistics before sharing. Never attach a real snapshot, configuration directory or uncensored screenshot to a public report.
