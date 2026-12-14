# Make a card

[Home](../README.md) · [Privacy](privacy.md) · [Examples](../examples/)

## Choose a source

Use **Manual entry** to transcribe a screenshot. Enter the capture date and only the fields you can see. Blank means unknown. Exact counts accept whole numbers and thousands separators. A compact value such as `1.2B` stays approximate. For durations, enter seconds or a visible string such as `28h 10m`. Existing daily rows are preserved when editing the active manual card. The editor does not accept screenshots for OCR.

For JSON, choose **Import JSON**, paste a document or select a file up to 1 MB, then review the result before sharing. Start with [a blank template](../examples/blank.json) or [a fictional example](../examples/synthetic.json). Fill in a valid capture date plus at least one metric or daily record. Imports always have manual provenance, even if the input claims to be from an account.

- `capturedAt` accepts YYYY-MM-DD or an ISO timestamp ending in Z.
- `summary` contains the fields below. Leave unknown values as `null`.
- `dailyUsageBuckets` accepts unique dates with exact token counts, such as `{"startDate":"2025-05-12","tokens":1200}`.
- Use `dailyLevels` instead for visually transcribed heatmaps, such as `{"startDate":"2025-05-12","level":3}`. Levels run from 0 to 4. Omit unclear dates. Never populate both arrays at once.

**Read account usage** calls the official [app-server](https://learn.chatgpt.com/docs/app-server) with the current Codex sign-in. A successful read selects the account snapshot. Use the source switch to return to an existing manual entry. **Refresh & export account PNGs** keeps the active source while exporting account variants.

## Check the numbers

| Card field | Summary field | Interpretation |
| --- | --- | --- |
| Lifetime tokens | `lifetimeTokens` | Lifetime total, independent of visible dates |
| Peak tokens | `peakDailyTokens` | Highest daily total reported by the source |
| Longest task | `longestRunningTurnSec` | Duration in seconds, displayed with cumulative hours |
| Longest streak | `longestStreakDays` | Longest run in days |
| Current streak | `currentStreakDays` | Current run in days |

**Usage details** exposes the original summary values, source, capture time and date coverage. Classic 4 omits task duration from the PNG. Both five-stat layouts include it. Detailed 5 also shows raw integers and a legend.

Each column spans Sunday through Saturday. Source dates keep their original calendar day. Exact positive counts are grouped at 20%, 45% and 75% of the maximum daily count across the entire snapshot. A neutral cell indicates missing data, a second gray indicates recorded zero and future dates are empty. Without daily records the grid remains neutral. Summary fields are never inferred from the grid.

## Personalize and save

Names wrap at grapheme boundaries using installed fonts. The optional plan and username are plain text. Upload a single-frame PNG or WebP, up to 6 MiB and 4096 pixels per side. The editor re-encodes it as PNG up to 512 pixels on the long side. Select the small remove control to clear an image.

Classic cards are 998 × 612 at 26 weeks and 998 × 497 at 52 weeks. Detailed adds 100 pixels. Wrapped headers may add more. The 2× option draws on a double-size canvas. The preview reports the actual export size.

**Download PNG** saves a browser download and a local copy under `exports/`. Account files start with `Codex-Profile` and manual files with `Screenshot-Manual`. Each batch includes the selected account card, both themes at both week counts, Classic 4 at two scales, Classic 5 and Detailed 5. Batch exports replace matching files. Save copies elsewhere to keep earlier versions.

**Reset to defaults** clears the profile, images, read-failure marker and both snapshots. Browser downloads and exported PNGs remain.
