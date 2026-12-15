# 鋼魂戰線 Steel Soul — 戰術 RPG（原始碼）

> **線上試玩**：https://hl2dm.github.io/steel-soul-grok-play/
> **接手開發請先讀**：[HANDOFF.md](HANDOFF.md)（執行/建置/發布、架構、硬性規則、已知問題）
> **素材量產工單（Build大師）**：[docs/ASSET_BRIEF_BUILD.md](docs/ASSET_BRIEF_BUILD.md)（新我方 6 名、新敵方 27 個設計含怪物，圖片／動畫規格、提示詞、配音表、批次與進度表）
> **後續關卡規劃**：[docs/STAGES_ROADMAP.md](docs/STAGES_ROADMAP.md)（第 2 關平衡＋第 3～8 關完整設計、地圖、素材提示詞、配音表、施工順序）
> **QA 腳本**：[tools/qa/](tools/qa/README.md)（cut-in 時序驗證、語音正規化、截圖驗證）

目前內容：10×6 斜角戰棋盤＋SRW 風格 cut-in 戰鬥演出，已完成第 1 關（黑曜）與第 2 關（紅蓮・火山），四名我方機體、預警技頭目、語音與 BGM ducking。

~~~
npm ci
npm run dev      # http://127.0.0.1:5175   （加 ?debug=1 開除錯掛勾）
npm run build    # tsc && vite build → dist/
~~~

---


# 鋼魂戰線 — 戰術 RPG 戰鬥演出 Demo

一段 52 秒、可拖曳時間軸的回合制戰術 RPG「戰鬥演出」畫面：上方雙血條 HUD、下方頭像＋台詞框、中間是二頭身機體對戰與必殺技動畫。
機體、駕駛員、招式、台詞皆為原創設定（斷嶽 VS 赫鴉・改，「破城太刀・天裂」）。

- 程式：Vite 5 + TypeScript，單一 `<canvas>` 2D 繪製，無遊戲引擎、無框架
- 畫面素材：全部用即夢（Dreamina）生成 — 關鍵幀用 GPT Image 2 圖生圖，動畫用 Seedance 2.5 首尾幀
- 聲音：動畫片段自帶的 Seedance 音軌 ＋ Seed Audio 1.0 生成的日文台詞語音

**製作方法（給人或給其他 AI 照著做）：[docs/HOW_IT_WAS_MADE.md](docs/HOW_IT_WAS_MADE.md)**

## 執行

```bash
npm install
npm run dev        # http://127.0.0.1:5175
```

- 瀏覽器規定要先點擊才能出聲，按一下「重頭播放」即可
- `Space` 暫停／繼續，`←` `→` 前後跳 2 秒，下方按鈕可跳到各分鏡
- `http://127.0.0.1:5175/?t=22.5` 會暫停在指定秒數（除錯用）

## 目錄

| 路徑 | 內容 |
| --- | --- |
| `src/director/BattleDirector.ts` | 導演：時間軸、分鏡、影片同步、台詞腳本、語音提示點 |
| `src/engine/HudRenderer.ts` | 上方雙 HUD、下方台詞框、頭像切換與表情特效、傷害數字 |
| `src/audio/BattleAudio.ts` | 語音播放；舊的合成音效與 BGM 僅作為無素材時的後備 |
| `src/sprites/FallbackArt.ts` | 素材缺失時的程序繪製後備圖 |
| `public/dreamina_assets/` | 即夢生成的圖片、動畫與 `manifest.json` |
| `public/voice/` | 日文台詞語音（mp3） |
| `prompts/` | 每一張圖、每一段動畫、每一句語音實際使用的提示詞 |
| `tools/` | 呼叫即夢 CLI 的批次腳本、逐秒截圖驗證腳本 |
| `games/` | 同系列的兩款戰棋遊戲原型（像素版、HD 2.5D 版），見 [games/README.md](games/README.md) |

## 已知限制

- 沒有背景音樂：當時可用的即夢 CLI 沒有音樂生成模型。
- `vid_05_colossal_cleave`（巨刃斬裂）是較早期生成的片段，刀的造型與後來的「骨架＋分片刃板」大刀不一致。
- 聲音部分只做過程式驗證（語音辨識核對台詞、確認有在正確時間播放），沒有經過人耳調整音量平衡。
