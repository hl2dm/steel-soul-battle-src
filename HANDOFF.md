# 鋼魂戰線 — 交接文件（給 Build大師 / 接手的 coding agent）

> 線上版：https://hl2dm.github.io/steel-soul-grok-play/ （`?mode=battle` 棋盤實戰、`?mode=modular` 攻守混搭、`?mode=ult` 52 秒大招）
> 後續關卡企劃：[docs/STAGES_ROADMAP.md](docs/STAGES_ROADMAP.md)（第 3～8 關，含地圖、數值、素材提示詞、配音表、驗收測試）
> 素材量產工單（圖片／動畫大量製作）：[docs/ASSET_BRIEF_BUILD.md](docs/ASSET_BRIEF_BUILD.md)
> 第 2 關原始設計（GPT 6.3 astra）：[docs/gpt63_stage2_design.md](docs/gpt63_stage2_design.md)

---

## 1. 專案概要

機戰（SRW α3 / 30）風格的**戰棋＋戰鬥演出** demo，單一 `<canvas>`（1280×720）2D 繪製，Vite 5 + TypeScript，無引擎、無框架。

- **棋盤實戰**：10×6 斜角宙域棋盤、我方/敵方回合、指令選單、武器表、戰前預覽、精神指令、地形、頭目階段。
- **戰鬥演出**：「N×M 攻守解耦」——每個攻擊招式一支「攻方固定片」，每個機體一支「守方固定片」（受擊/格擋/閃避三個時間窗），任意攻擊 × 任意守方在命中幀硬切接起來，再疊 Canvas VFX、HUD、頭像台詞、語音、SFX。
- **52 秒大招**：斷嶽的「破城太刀・天裂」全長演出（Seedance 版 / Grok Imagine 版可切換）。

目前內容：

| 關卡 | 我方 | 敵方 | 特色 |
|---|---|---|---|
| 第 1 關 衛星軌域迎擊戰 | 斷嶽、蒼穹零式、鐵壁・金剛 | 頭目 暗影魔導機・黑曜 ＋ 赫鴉・改×3 | 小行星帶（防+15%/迴+15%）、補給浮標（HP+10% EN+25），殲滅勝利 |
| 第 2 關 赤紅熔岩要塞決戰 | ＋疾風・影刃 | 頭目 獄炎霸王・紅蓮（15,000）＋ 隊長機、赫鴉×2、砲擊型赫鴉 | 岩脊/熔岩/噴口、8 回合內擊墜頭目、精神指令、被動、拉打撤退、頭目二階段十字預警砲、S/A/B 評價 |

## 2. 執行 / 建置 / 發佈

```bash
npm install          # 或 npm ci
npm run dev          # http://127.0.0.1:5175/?mode=battle
npm run build        # tsc && vite build → dist/
npx tsc --noEmit     # 型別檢查（每次改完必跑）
```

- 除錯：`?mode=battle&debug=1` 會開 `window.__BOARD__.debug`（`setHp(id,hp)`、`place(id,x,y)`、`setTurn(n)`、`setActed(id,bool)`、`win()`）。
- 測試用全域：`__BOARD__.state()/tileClient(x,y)/inCutin()`、`__BATTLE_DIRECTOR__.timing()/setCombo(a,d,tgt,foe)/pause()/seek(t)/play()`、`__VOICE_LOG__`、`__SFX_LOG__`、`__AUDIO__.bgmState()`。
- 模組直連：`?mode=modular&unit=shadow&atk=dualslash&def=hit&foe=inferno`、敵方出招 `?mode=modular&unit=inferno&atk=cannon&def=guard&tgt=shadow`。

**發佈到 `hl2dm/steel-soul-grok-play`（GitHub Pages）**

發佈 repo 是「精簡子集」，不是整包 dist：
1. `npm run build`。
2. 刪掉發佈 repo `assets/index-*.js|css`（舊 hash），複製 `dist/assets/*` 與 `dist/index.html`。
3. 只複製**有用到的新**素材到 `grok_assets/`、`voice/`（不要把 `dreamina_assets` 裡已淘汰的片段搬過去）。
4. 保留 `.nojekyll` 與 `README.md`；任何單檔 < 95 MB；不能有本機路徑。
5. commit（`git -c user.name=hl2dm -c user.email=hl2dm@users.noreply.github.com commit`）→ push → 等 Pages 換成新 bundle hash → 對所有新素材 curl 檢查 200。

## 3. 架構地圖

```
src/main.ts                    模式切換（battle / modular / ult）、URL 參數、模組 chip UI、測試全域
src/tactics/StageDefs.ts       ★ 關卡資料：TEMPLATES（機體模板）、STAGES（地圖字串、出生點、勝利條件、回合上限、評價門檻）、TERRAIN_INFO
src/tactics/CombatRules.ts     ★ 戰鬥規則：被動（PASSIVES）、精神指令（SPIRITS / PILOT_SPIRITS / START_SP）、命中/格擋/傷害修正（預覽與結算共用）
src/tactics/BossRules.ts       ★ 頭目規則：覺醒判定 shouldAwaken、十字預警 pickCross / crossTiles
src/tactics/Campaign.ts        ★ 存檔：S/A/B 評價（localStorage key steelSoul.campaign.v1）
src/tactics/TacticsBoard.ts    棋盤流程＋渲染＋DOM 選單（選取→移動→指令→武器→目標→預覽→演出→結算→敵方回合）
src/director/BattleDirector.ts 戰鬥演出導演：MOD_UNITS / MOD_ATK / ALLY_DEF / MOD_DEF / OBS_DEF / INF_DEF、buildCombo、語音表、VFX、HUD
src/audio/BattleAudio.ts       BGM、ducking、語音播放（不重疊）、合成 SFX（SfxId）
src/engine/HudRenderer.ts      上方雙血條 HUD、下方頭像台詞框
public/grok_assets/            Grok Imagine 素材（攻守固定片 mp4、SD 立繪、頭像、背景）
public/voice/                  語音 mp3（−16.4 LUFS）
public/dreamina_assets/        52 秒大招用的即夢素材
tools/qa/                      驗證與素材處理腳本（見 tools/qa/README.md）
```

### 一次攻擊的資料流

1. `TacticsBoard.handleClick` → `select`（`reachable` = 依地形消耗的 Dijkstra）→ `moveTo` → 指令選單 `refreshDom`。
2. 武器 → 目標 → **預覽**：`hitRate`（`allyHitChance`）、`guardChance`、`damageFor`（`atkFactor` = 地形 × `allyAttackMods` × 會心）。
3. 「戰鬥開始」→ `startBattle`：`rollOutcome` 決定 hit/guard/evade → `director.battleHud = {…, factor}` → `director.setCombo(atk, outcome, undefined, foe)`。
4. `BattleDirector.buildCombo`：`p1 = vCut − vStart`（攻方片長度，硬切點）、`impactT = p1 + (def.vImpact − def.vStart)/rate`、`total = p1 + (def.vEnd − def.vStart)/rate`；攻方語音 0.05 s 開口、守方語音在 `impactT`。
5. 演出結束（且語音播完）→ `finishCutin` → `applyResult`（扣血、破甲、會心、覺醒、拉打撤退）→ `afterAction` → 全員行動完 → `startEnemyPhase`。
6. 敵方回合：`queueEnemy`（移動評分）→ `enemyActions`（命中 `enemyHitChance`、`enemyAttackMods`、選招）→ 可選敵方 cut-in `startEnemyCutin` → `endRound`（地形傷害 `applyHazards`、勝敗、回合上限、精神效果重置、EN/補給、頭目重新預警）。

### 新增一台機體（checklist）

1. **素材**（全部用使用者自己的 Grok Imagine 額度，見 §5）：
   - 駕駛員頭像 `portrait_<id>_pilot.png` 512×410。
   - SD 二頭身去背立繪 `sd_<id>_idle.png`（透明 PNG；**我方面向左、敵方面向右**）。
   - 攻方固定片 `atk_<id>_<move>.mp4`、守方固定片 `def_<id>_hit.mp4`：1280×544、H.264 yuv420p、`-movflags +faststart`、片內音軌 −20 dB（`tools/qa/proc_v3.py`）。
   - 語音 4 句以上：2 招喊招、受擊、格擋（閃避可共用格擋句，但最好另錄 MISS 句），−16.4 LUFS（`tools/qa/normalize_voice.sh`）。
2. `BattleDirector.ts`：`AtkKey` / `UnitKey` / `AllyKey` 或 `FoeKey` 型別；`MOD_UNITS`；`MOD_ATK`（`vStart/vCut` 試片後量測）；守方 `ALLY_DEF[id]` 或新的 `XXX_DEF` 表（hit/guard/evade 三個窗）；`MOD_ATK_VOICE`、`ALLY_DEF_VOICE`/`XXX_DEF_VOICE`、`VOICE_LEN`（ffprobe 精確長度）、`EXTRA_VOICES`；台詞函式（`allyReactLine` 等）；`loadSkillVideos` 圖片清單；`drawPilotStrip` 顏色/頭像；`portraitFor`；需要的 VFX（`drawModVfx` / `drawMobVfx` 分支）；`modSfxCues` 的 `atkSfx`。
3. `BattleAudio.ts`：新 SFX 加進 `SfxId` 並在 `// ---------- tactical map UI ----------` 前加合成配方。
4. `main.ts` + `index.html`：`ATK_NAME`、`UNIT_ICON`、`UNIT_KEYS`、`isEnemyUnit`/`asAlly`/`asFoe`、chip 按鈕。
5. `StageDefs.ts`：`TEMPLATES` 加棋盤數值與武器；`TacticsBoard` 建構子 `srcs` 加 `sprite`/`portrait` 圖；`drawUnits` 的尺寸 `size` 與推進器顏色 `fc`；`startEnemyCutin` 的 `tk` 對應。
6. `CombatRules.ts`：`PASSIVES`、`PILOT_SPIRITS`、修正函式。
7. 跑 `__BATTLE_DIRECTOR__.timing()`，**每一列 ok 必須是 true**（`0.05 + 攻方語音長 < p1` 且 `impactT + 守方語音長 ≤ total`），不 ok 就調整時間窗或請配音大師重配短一點。

### 新增一個關卡

1. `StageDefs.ts`：`StageId` 加數字；`STAGES[n]` 填 `title/short/location/bg/terrain（6 行×10 字）/units/objective/turnLimit/rank/objectiveText`；新地形先加 `Terrain` 與 `T_CODE` 字元、`TERRAIN_INFO`。
2. 新勝利條件：擴充 `Objective` union，並在 `TacticsBoard.objectiveDone()` 與 `endRound()` 實作（例如 survive / escort / reach）。
3. 新地形效果：移動消耗走 `TERRAIN_INFO.cost`；回合末效果在 `applyHazards`；繪製在 `drawBoard` 的地形迴圈（仿 `drawRidge/drawLava/drawVent`）。
4. 頂部關卡按鈕在 `buildDom`（`data-act="stage" data-stage`）——改成依 `STAGES` 自動產生（建議，見 tech debt）。
5. 背景：`imgs` 的 `bg_<name>` 對應 `stage.bg`；`drawAtmosphere` 依關卡加氣氛（`drawEmbers` 範例）。

## 4. 素材與混音規格

- **朝向**：我方在右、面向左；敵方在左、面向右（攻方片裡我方往左打、敵方往右打）。
- **攻方片**：剪「出招 → 招式出畫面」的窗，硬切點選在動作最高峰/出畫面那一幀（`vCut`）。
- **守方片**：hit 窗從命中前 0.05–0.4 s 起；guard/evade 可用 idle 前段慢放（`rate` 0.25–0.5），讓 Canvas 護盾/殘影擔任反應。
- **語音**：−16.4 LUFS integrated、44.1 kHz、192 kbps；長度寫進 `VOICE_LEN`。
- **片內音效**：−20 dB（`driveClip` 再乘 0.45 音量）。
- **BGM ducking**：平時 0.36，任何語音播放中降到 0.20。
- 影片 1280×544，背景圖約 1600×900，頭像 512×410，SD 立繪透明 PNG（約 400–600 px 高）。

## 5. 使用者硬性規則（必須遵守）

1. **圖片/影片一律用使用者自己的 Grok Imagine 額度（grok.com）**，不要用 bot 自己的生成額度；GPT（即夢內）、Claude、Gemini 可以自由用來輔助（例如審圖、出提示詞）。
2. **男主角斷嶽（凱）保留自己的低沉聲線**；**角色之間絕不共用語音**；**男性角色必須是經過驗證的男聲**（F0 落在男聲區間，例：85–150 Hz）。曾經出過「男性外觀女性聲」的錯，配音一律請 **配音大師** 交件並附 F0 驗證。
3. **地圖上選取/移動不講話**，語音只在戰鬥 cut-in（以及頭目覺醒這類演出事件）。
4. **戰鬥語音絕不能被截斷或重疊**：攻方語音必須在硬切前講完、守方語音在命中幀開口；畫面結束時停在最後一幀等語音講完；只有「跳過」或「靜音」可以停掉聲音。
5. **ACE 1.5 只用來做純音樂 BGM**；台詞配音交給 **配音大師**。
6. **所有自動化測試靜音**（Chrome `--mute-audio`、遊戲測試 `SDL_AUDIODRIVER=dummy`）——使用者常同時在用電腦，突然出聲會嚇到。
7. **驗證完一定要關掉本機測試伺服器**（vite preview 用 process group kill）。
8. **不要動使用者電腦上的 7866 / 8765 / 8199 / 8088 埠**（影片網站、ComfyUI、對外轉發等服務）；在使用者電腦上的任何動作都要先經使用者同意。
9. 視覺成果要給 Claude / Gemini 審（目標 8/10 以上），UI 大改先出 2–3 個方向給使用者選。
10. 不准登入使用者的 Steam。

## 6. 已知問題 / 技術債（建議修法）

| # | 問題 | 建議 |
|---|---|---|
| 1 | `inferno_awaken.mp3`（紅蓮覺醒「那就讓你們見識獄炎真正的力量！」3.0 s）仍是 edge-tts 暫時聲 | 請配音大師錄日文版（≤2.8 s、威猛重低音、F0 95–115 Hz），`normalize_voice.sh` 後覆蓋並更新 `VOICE_LEN.inferno_awaken` |
| 2 | 金剛、黑曜、紅蓮、影刃 沒有專屬 MISS 語音（閃避沿用格擋句） | 每人補一句 `<id>_evade.mp3`，把 `*_DEF_VOICE.evade` 改指向新檔；記得 timing 表 |
| 3 | 敵方 AI 全部打最近的我方（第 2 關一回合 5 台集火影刃，打到剩 310 HP） | 見 ROADMAP「Stage 2 平衡」：目標評分加入「已被鎖定次數」懲罰、HP 比例、可擊殺加分、地形防禦；每台敵人個性（aggressive / sniper / guard） |
| 4 | 每格地形都有文字標籤，盤面雜亂 | 預設只畫圖示；hover/選取時才顯示標籤；或右上角圖例；偶數回合噴口才顯示警告字 |
| 5 | 頂部關卡按鈕寫死第 1/2 關 | 改成依 `Object.values(STAGES)` 產生；第 3 關以後要有解鎖與章節選單 |
| 6 | `TacticsBoard.ts` 已超過 2,600 行 | 把繪製拆到 `BoardRenderer.ts`、敵方 AI 拆到 `EnemyAI.ts`、DOM 選單拆到 `BoardMenus.ts` |
| 7 | `BattleDirector.ts` 3,900 行、機體資料分散在多張表 | 把每台機體的 `MOD_UNITS/MOD_ATK/DEF/VOICE/台詞/顏色` 收斂成 `src/director/units/<id>.ts` 的單一 `UnitDef` |
| 8 | 沒有反擊、沒有援護、沒有駕駛員等級 | 第 3～5 關依序導入（見 ROADMAP 新系統） |
| 9 | 存檔只有評價 | Campaign 擴充：改造點數、EXP、已解鎖關卡、隊伍編成 |
| 10 | 頭目無對應的地圖待機動畫 | 可用 SD 立繪 + Canvas 呼吸/光環即可，不必另生影片 |

## 7. 驗收流程（每次交付）

1. `npx tsc --noEmit && npm run build` 無錯。
2. `__BATTLE_DIRECTOR__.timing()` 全部 ok。
3. `python3 tools/qa/verify_v3.py mod` 與 `battle`（依新內容複製改寫成 `verify_v4.py`…）：0 JS error、0 個 404、語音 0 重疊 0 截斷、BGM duck 正常。
4. 產出驗證拼圖（5 格左右）給使用者看，並請 Claude/Gemini 審圖。
5. 關掉測試伺服器 → 發佈 → 線上 200 檢查。
