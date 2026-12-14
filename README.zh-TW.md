<h1 align="center">Codex Profile Card Editor</h1>
<p align="center"><strong>在自己的電腦上，將 Codex 活動繪成分享卡。</strong></p>
<p align="center"><a href="README.md">English</a> · 繁體中文 &nbsp; / &nbsp; <a href="#快速開始">快速開始</a> · <a href="docs/usage.md">使用指南</a> · <a href="docs/privacy.md">隱私說明</a></p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-447bd1"></a>
  <a href="docs/installation.md"><img alt="Node.js 22.15 or newer" src="https://img.shields.io/badge/Node.js-%E2%89%A522.15-31846c"></a>
  <a href="docs/installation.md"><img alt="Windows desktop" src="https://img.shields.io/badge/desktop-Windows-346edb"></a>
  <a href="https://github.com/1nfin1t-sa/codex-profile-card-editor/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/1nfin1t-sa/codex-profile-card-editor/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/1nfin1t-sa/codex-profile-card-editor/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/1nfin1t-sa/codex-profile-card-editor"></a>
</p>

![虛構個人資料、像素機器人和藍色活動格組成的 Codex 分享卡](docs/images/hero.png)

從帳號摘要或幾個手動輸入的數字開始，選擇版型、加上頭像與夥伴，在本機瀏覽器檢查預覽後即可匯出 PNG。安裝完成後，手動模式可離線使用。

**所有展示圖片均使用合成範例資料。** 幾何頭像和像素機器人是原創圖案。首次開啟時，個人資料和統計均為空白。本工具是獨立於 OpenAI 的非官方社群專案。

## 快速開始

**Windows** · 安裝包含 npm 的 [Node.js](https://nodejs.org/) 22.15 或更新版本。[前往發行頁](https://github.com/1nfin1t-sa/codex-profile-card-editor/releases/latest)下載原始碼 ZIP，解壓縮至可寫入的資料夾，雙擊 **start.cmd**。首次執行會安裝缺少的套件並開啟編輯器。雙擊 **stop.cmd** 即可停止這份副本。

**使用 Git** · 在終端機執行以下指令，再開啟畫面上顯示的本機網址。

```sh
git clone https://github.com/1nfin1t-sa/codex-profile-card-editor.git
cd codex-profile-card-editor
npm ci
npm start
```

1. 選 **Import JSON** 載入[合成範例](examples/synthetic.json)，或選 **Manual entry** 手動填寫。已登入 Codex 的使用者可主動按 **Read account usage**。
2. 填寫想公開的資料。按 **Avatar** 或 **Companion** 匯入支援透明背景的 PNG 或 WebP。
3. 選擇主題、版型、26 或 52 週及 1× 或 2×。按 **Usage details** 核對數字，再按 **Download PNG**。

結束後執行 `npm run stop`。CLI 偵測與平台限制請參閱[安裝與系統需求](docs/installation.md)。無須登入 GitHub、額外購買 API 或架設資料庫。

## 編輯器畫面

[![深色編輯器的即時預覽與個人資料設定](docs/images/editor-dark.png)](docs/images/editor-dark.png)

<details>
<summary>展開淺色編輯器與分享卡</summary>

![淺色編輯器](docs/images/editor-light.png)
![淺色經典卡](docs/images/card-classic-light.png)

</details>

## 選擇版型

| Classic 4 | Classic 5 | Detailed 5 |
|:---:|:---:|:---:|
| [![Classic 4](docs/images/card-classic-dark.png)](docs/images/card-classic-dark.png) | [![Classic 5](docs/images/card-five-stats.png)](docs/images/card-five-stats.png) | [![Detailed 5](docs/images/card-detailed.png)](docs/images/card-detailed.png) |
| 累積與單日最高用量、目前與最長連續天數 | 增加最長任務時間 | 另列原始整數、日期與圖例 |

[查看 52 週卡片](docs/images/heatmap-52-weeks.png) · [比較淺色主題](docs/images/card-classic-light.png) · [了解數字來源](docs/usage.md)

- **自訂外觀**　名稱、使用者名稱和方案皆可留白，支援 Unicode。頭像置中裁成圓形，夥伴圖片保留原始比例。
- **閱讀熱力圖**　每一欄從週日排至週六。藍色深淺代表用量。缺少紀錄、確定為零和未來日期分別顯示。破折號表示數字未知。
- **復原快照**　重新讀取失敗時會保留最後一次成功快照並標註過期。手動與帳號資料分開保存。
- **匯出圖片**　26 週經典版為 998 × 612，可重新繪製成 1996 × 1224。詳細版與長名稱會增加高度，52 週版則會縮短。

## 隱私與安全

編輯器只監聽 `127.0.0.1`，啟動時不會連線至 Codex。按 **Read account usage**、**Refresh & export account PNGs**，或使用 `export.cmd`、`npm run export` 才會讓 Codex 連線至官方服務。編輯器不會將統計或圖片傳給維護者，沒有分析、遠端字型或追蹤腳本。

**分享前請核對內容。** `private/` 儲存設定、圖片與快照，`exports/` 儲存輸出 PNG，均為一般本機檔案。重設會清空編輯器的儲存資料，已匯出的檔案及瀏覽器下載會保留。[隱私界線](docs/privacy.md) · [回報安全問題](SECURITY.md)

## 運作方式

[Codex app-server](https://learn.chatgpt.com/docs/app-server) 負責登入驗證及 `account/usage/read`。編輯器只擷取五項摘要與各日期的每日用量。手動輸入另行驗證，兩種來源共用本機 PNG 渲染器。程式不讀取對話或工作階段紀錄。

| 目錄 | 內容 |
| --- | --- |
| [public](public/) 與 [lib](lib/) | 英文介面、本機服務、快照和繪圖 |
| [examples](examples/) 與 [docs](docs/) | 空白範本、合成 JSON 與指南 |
| [scripts](scripts/) 與 [test](test/) | 可重現的示範素材、瀏覽器檢查與自動測試 |

## 常見問題與排解

<details>
<summary>可以從截圖建立卡片嗎？</summary>

可以。在 **Manual entry** 只轉錄看得到的數字，保留 `1.2B` 等縮寫，未知值留白。透過[範本](examples/blank.json)可加入日期和活動色階。工具沒有 OCR 或截圖上傳服務。

</details>

<details>
<summary>為什麼顯示 Out of date？</summary>

可能是讀取失敗，或帳號快照已超過 24 小時。請檢查 Codex 登入和網路後再重新讀取。首次讀取如果沒有資料，仍可手動輸入。

</details>

<details>
<summary>如何一次匯出多種尺寸？</summary>

執行 `npm run export` 或雙擊 `export.cmd`，即可讀取帳號用量並在 `exports/` 寫入九張 PNG。若讀取失敗但有快照，圖片會標註過期，程式回傳非零狀態。手動卡請按 **Download PNG**。

</details>

[啟動、權限、字型和圖片問題](docs/troubleshooting.md) · [完整使用指南](docs/usage.md)

## 貢獻與授權

請執行 `npm test` 與 `npm run build`，並只使用虛構資料回報問題與提交變更。參閱[貢獻指南](CONTRIBUTING.md)、[更新紀錄](CHANGELOG.md)與[第三方授權](THIRD_PARTY_NOTICES.md)。

感謝 [codex-usage-profile](https://github.com/postmelee/codex-usage-profile)、[codex-usage-analyzer](https://github.com/postmelee/codex-usage-analyzer)、[Canvas](https://github.com/Brooooooklyn/canvas) 與 [Playwright](https://github.com/microsoft/playwright)。

[MIT 授權](LICENSE) · Codex Profile Card Editor Contributors。本工具並非由 OpenAI 發布、維護或背書，產品名稱歸各權利人所有。
