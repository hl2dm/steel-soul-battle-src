# 鋼魂戰線 — 後續關卡企劃（第 3～8 關）＋ 第 2 關平衡

> 給 Build大師：本文件是「可直接實作」的規格。數值是首輪基準（GPT 6.3 astra 腦力激盪 → 我整合成與現有程式相容的版本），實作後請以 tools/qa 的自動對局再調一次。
> 交接總覽、架構與硬性規則見 ../HANDOFF.md。第 2 關原始設計：gpt63_stage2_design.md。

## 0. 總覽

### 0.1 戰役主軸 —《鋼魂戰線 第一部：星火逆命篇》

第 1～2 關打倒的黑曜與紅蓮，其實是古代軌道戰略兵器「天樞」的守門機。天樞是失控的文明管理 AI，藉戰爭收集人類的「戰鬥意志」來完成「文明重置」。我軍從局部迎擊一路打到地球軌道上的天樞核心。

| 關 | 標題 | 一句話 | 玩法核心 | 新系統 | 頭目 HP | 上限 |
|---|---|---|---|---|---:|---:|
| 3 | 冰海上的最後航線 | 護送載著解密資料的破冰艦穿過獵兵封鎖 | 護送 NPC＋薄冰 | 援護防禦、第 5 名隊友 | 18,000 | 9T |
| 4 | 雷鳴劃破雙子塔 | 暴風雨中同時奪下兩座雷塔，拆掉教官的雷皇機護盾 | 雙點占領＋暴風格 | 援護攻擊、反擊 | 22,000 | 10T |
| 5 | 鋼鐵防線，寸步不讓 | 金剛違抗撤退命令，死守城市避難所 | 限時防衛＋路障＋增援門 | 機體改造（戰前畫面） | 26,000 | 10T |
| 6 | 月面深淵的共鳴 | 月底遺跡雙護盾爐，斷嶽×蒼穹首次同步 | 分隊同步破盾＋低重力 | 合體攻擊「蒼嶽斷星劍」 | 32,000 | 11T |
| 7 | 昨日之敵，明日之翼 | 崩塌中的軌道升降機，被復活的黑曜與紅蓮連戰 | 連續強敵＋崩落區＋輸送帶 | 氣力／駕駛員覺醒、駕駛員等級 | 9,000＋11,000＋38,000 | 12T |
| 8 | 鋼魂不滅，星海破曉 | 天樞三形態最終決戰 | 多形態頭目＋星火殘響 | 全軍共鳴「鋼魂・破曉一閃」、結局演出 | 18,000／24,000／18,000 | 15T |

### 0.2 共通規則（所有新關卡）

- 棋盤維持 10×6：tileToScreen 的 OX/OY、HUD、選單位置都是依 10×6 調好的，加大要做鏡頭捲動（非必要，列為可選）。座標：x = 欄 A..J（0..9），y = 列 1..6（0..5）；StageDef.terrain 第 y 行第 x 字。
- 我方在右（x 7..9 出生、SD 立繪面向左），敵方在左（x 0..3、面向右）。
- 我方最多 5 機；敵方同時在場最多 7 機（含頭目），超過的增援順延。
- 預警同時最多 2 組、總面積 ≤ 18 格；顏色＋外框＋紋理三重區分（紅十字＝炮擊、藍直線＝貫穿、黃十字＝落雷、橘整列＝橫掃、紫方框＝重力、金環＝光輪）。
- 預警一律「提前一個我方回合」標示，發射後冷卻 2 回合（第 2 關平衡也改成這樣，見 §1）。
- 不可通行＋障礙格合計 ≤ 12，至少保留兩條進攻路線。
- 地形常駐只畫圖示；選取/滑鼠停留時才顯示數值標籤（見 §1.3）。
- 評價：取最高符合者；B ＝ 期限內達成勝利條件。
- 敵方 AI 一律用 §1.1 的「職責＋目標評分」，普通敵機同一回合最多 2 架打同一台我機（有其他合法目標時）。

### 0.3 角色聲線表（絕不共用；男性角色必須驗證男聲 F0）

| 角色 | 機體 | 聲線 | F0 目標 | 狀態 |
|---|---|---|---|---|
| 凱 | 斷嶽 | 低沉熱血青年（原聲保留） | 110–130 Hz | 已有 |
| 澪 | 蒼穹零式 | 冷靜少女狙擊手 | 210–260 Hz | 已有 |
| 巴隆 | 鐵壁・金剛 | 厚重壯年 | 95–115 Hz | 已有 |
| 蓮 | 疾風・影刃 | 清亮銳利青年 | 120–145 Hz | 已有 |
| 黑曜指揮官 | 暗影魔導機・黑曜 | 陰冷男聲 | 100–125 Hz | 已有 |
| 紅蓮將軍 | 獄炎霸王・紅蓮 | 威猛重低音武將 | 95–115 Hz | 已有（覺醒句待正式配） |
| 赫鴉・改 駕駛 | 赫鴉・改 | 無線電濾波男聲 | 110–140 Hz | 已有 |
| 唯（ユイ） | 白羽・曙光（第 3 關加入） | 溫柔但堅定的少女醫護 | 220–280 Hz | 新 |
| 冰獄騎士 凜冬 | 凜冬 | 冷峻貴族男聲 | 105–125 Hz | 新 |
| 紫電教官 雷堂（ライドウ） | 雷皇機・紫電 | 沙啞中年軍人 | 95–115 Hz | 新 |
| 崩山 | 要塞巨兵・崩山 | 粗獷巨漢、金屬共鳴 | 85–105 Hz | 新 |
| 阿比斯 | 深淵聖機 | 低沉多重疊音（後製） | 90–110 Hz | 新 |
| 梅塔特隆 | 代理神 | 中性合成音、偏男（後製） | 120–150 Hz | 新 |
| 天樞 | 終焉管理者 | 平板女性系統音（與澪明顯不同） | 180–210 Hz | 新 |
| 霜牙獵兵／雷隼／審判之眼 等雜兵 | — | 各自一組無線電/機械濾波，不可借用赫鴉的檔 | 依外觀 | 新 |

配音一律請配音大師交件（附 Whisper 讀音比對＋F0 驗證），進專案前跑 tools/qa/normalize_voice.sh。每句 ≤ 表格上限，並在 timing() 驗證。

---

## 1. 第一件事：第 2 關平衡＋可讀性修正（建議先做，約半天）

### 1.1 敵方 AI 目標分散（新檔 src/tactics/EnemyAI.ts）

把 TacticsBoard.queueEnemy 的「打最近」改成評分：

~~~ts
type Role = 'assault' | 'sniper' | 'guard' | 'boss';
// Unit 加 role?: Role；guard 另有 anchor: [x,y]（離開 3 格內才追擊）
score(target) =
    base(role, dist)                       // assault: -dist*6；sniper: 偏好射程上限、遠離近戰
  + (canKill ? 60 : 0)
  + (1 - target.hp / target.maxHp) * 25
  - terrainDef(target) * 20                // 岩脊/小行星帶上的目標扣分
  - lockedThisPhase[target.id] * 35        // 已被選中 1 次 -35、2 次 -80（再加 -10）
  - (target.id === 'bastion' ? 15 : 0)     // 不愛打鐵壁
  + (role === 'boss' && isMainDps(target) ? 20 : 0);
// 普通敵機：若 lockedThisPhase[target] >= 2 且有其他合法目標 → 跳過該目標
~~~

- lockedThisPhase 在 startEnemyPhase 清空，在決定目標時 +1。
- 第 2 關敵人職責：隊長機 assault、赫鴉×2 assault、砲擊型 sniper（守住 B5 附近，guard anchor (3,5)）、紅蓮 boss。

### 1.2 數值調整

| 項目 | 現在 | 改成 |
|---|---|---|
| 赫鴉・改 eDmg | 1,150 | 950 |
| 隊長機 eDmg | 1,450 | 1,250 |
| 砲擊型 eDmg | 1,800 | 1,500 |
| 紅蓮 熔岩砲 / 霸王斧 | 2,700 / 2,900 | 2,300 / 2,500（覺醒 +20% 後 2,760 / 3,000） |
| 紅蓮滅界砲 | 3,600，每次未發射回合都重新預警 | 2,800，發射後冷卻 2 回合（BossState 加 cooldown） |
| 熔岩回合末 | −800 | −500 |
| 噴口 | 偶數回合 −1,500 | 偶數回合 −1,000 |
| 影刃 迴避 +20% | 敵命中 −20 | 維持；但 HP 6,800 → 7,200 |

目標：初見 8～10 回合過關、熟練 6～7 回合、S（≤4）需要善用破甲＋必中＋拉打。

### 1.3 地形標籤減量

- drawRidge / drawLava / drawVent / drawAsteroid / drawRelay 的 badge 只在「hover 該格」或「選取中的單位的可移動範圍內」時畫。
- 偶數回合的噴口仍常駐顯示「⚠ 噴發」短標（4 字以內）。
- 右上角加可折疊圖例（DOM，.tb-legend）：每種地形一行「圖示＋名稱＋效果」，依 STAGES[stageId] 實際有的地形產生。
- 單位旁的狀態標籤（掩護、必中…）縮成 1 字圓章（掩／必／集／鐵／速），hover 才展開。

### 1.4 驗收

- verify_v3.py battle 改寫：模擬 3 個敵方回合，斷言「同一我機每回合被普通敵機攻擊 ≤ 2 次」。
- 截圖給 Claude/Gemini 審盤面可讀性（≥ 8/10）。

---

## 2. 共通新系統（第 3～8 關會依序用到）

| 系統 | 首次 | 規格摘要 | 主要改動 |
|---|---|---|---|
| 護送／防衛目標物件 | 3、5 | Unit.team 加 'neutral'（NPC 艦/設施），不受我方操控、可被敵攻擊、有自己的回合末行為 | StageDefs（npc 欄）、TacticsBoard.endRound、objectiveDone |
| 預警框架 | 3 | BossRules 擴充 Telegraph 型別：cross / line / plus2（兩個十字）/ row / box3 / ring(2..3) / countdown；統一 drawTelegraph() | BossRules.ts、TacticsBoard.drawCross → drawTelegraph |
| 援護防禦 | 3 | 我機被單體攻擊時，相鄰且未使用過援防的我機可代受，傷害 −30%（金剛 −45% 與被動取較高者）；每機每回合 1 次；預覽與敵方 cut-in 前顯示「援護防禦！」 | CombatRules.supportDefender、enemyActions、BattleDirector 換守方 tgt |
| 援護攻擊 | 4 | 主攻後，相鄰且武器射程涵蓋目標、本回合未援攻的我機追加一次 50% 傷害（不連鎖、不觸發拉打）；演出：第二段 cut-in 只播攻方片＋同一守方 hit 窗 | CombatRules、TacticsBoard.applyResult 佇列、BattleDirector 事件佇列 |
| 反擊 | 4 | 被攻擊方若武器射程涵蓋攻擊者且 EN 足夠，自動以最強可用武器 70% 反擊（頭目 100%）；預覽顯示「反擊：○○ 預估 X」 | 取代預覽中的「反擊：無」 |
| 增援 | 5 | StageDef.reinforcements: {turn, units[], gate}，敵方回合開始時出現（被佔位則順延到最近空格） | StageDefs、startEnemyPhase |
| 可破壞物件 | 5 | 路障 HP 3,000、不可通行；敵 AI 路徑被擋時會攻擊路障 | Unit kind 'object' |
| 機體改造 | 5 | 戰前改造畫面（DOM），每關結算給 3 點：HP +500／武器 +8%／裝甲 −5% 受傷，每項上限 5 級；可免費重配；存在 Campaign | Campaign.ts（upgrades）、新 UpgradeScreen.ts、makeUnits 套用 |
| 合體攻擊 | 6 | 斷嶽與蒼穹零式距離 ≤ 2、雙方未行動、各付 15 SP → 指令「合體攻擊」，射程 1–3、6,500、無視 30% 減傷，每關 2 次；兩人都算行動完 | CombatRules、TacticsBoard 指令、BattleDirector 新 'combo' 攻方片（雙機） |
| 氣力 | 7 | 初始 100、上限 150；造成傷害 +5、擊破 +10、受傷 +3、閃避 +2；≥130 傷害 +15%；首次達 150 回 15 SP（每關 1 次）；HUD 已有 morale 欄位可直接接 | CombatRules、BattleHud.morale 用實值 |
| 駕駛員等級 | 7 | 擊破得 EXP，Lv 每升 1：命中/迴避 +1、傷害 +2%；存在 Campaign | Campaign、預覽 |
| 多形態頭目 | 7、8 | BossDef.forms[]：HP 打空 → 轉形態演出（全畫面閃白＋形態名橫幅），清除負面狀態與舊預警；我軍全體回 20% HP、+10 SP | BossRules、TacticsBoard.destroy 攔截 |
| 劇情對話 | 3 起 | StageDef.dialogue: { pre: Line[], post: Line[], events?: {turn|trigger, lines}[] }；用現有下方台詞框 + 頭像，語音可選 | 新 StoryOverlay.ts（DOM 或 canvas） |
| 章節選單 | 3 | 頂部「關卡」改成下拉/章節畫面，依 Campaign 已解鎖顯示，評價章 | buildDom、Campaign.unlocked |

演出側的關鍵設計：把一次戰鬥改成「攻擊事件佇列」——[主攻] → [援護攻擊] → [反擊]，每個事件都是一組 (atk, def, outcome, dmg)，BattleDirector 依序播放並共用同一守方片的不同時間窗，這樣不必為每一種組合生新影片。


---

## 3. 第 3 關：冰海上的最後航線

**場景**：北極海上都市「極光港」外海，破碎冰原、撤離船團、極光夜空。
**劇情**：紅蓮殘骸的黑盒子裡發現「天樞計畫」的座標。研究員唯（ユイ）帶著解密資料搭乘破冰艦「北辰號」撤離，冰獄騎士凜冬率霜牙獵兵追殺。唯駕駛醫護機「白羽・曙光」出擊，正式加入。

**戰前對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 唯 | 北辰号は私が守ります。…一緒に戦わせてください！ | 北辰號由我來守護。…請讓我一起戰鬥！ |
| 凱 | 上等だ。背中は任せたぜ！ | 很好。背後就交給妳了！ |
| 凜冬 | 凍てつく海に沈め。天樞の秘密と共にな。 | 沉入這片凍結之海吧。連同天樞的秘密一起。 |

**戰後對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 凜冬 | 馬鹿な…この私が、氷の上で… | 怎麼可能…我竟會在冰上… |
| 唯 | データは無事です。次は…雷の塔へ。 | 資料平安無事。下一站…雷之塔。 |

**勝利條件**：北辰號抵達 C 欄（x ≤ 2）且擊破凜冬。**敗北**：北辰號被擊沉、我方全滅、超過 9 回合。
**評價**：S ≤ 7 回合且北辰號 HP ≥ 70%；A ≤ 8；B ≤ 9。

**地圖（10×6，我方在右）**

~~~
      A B C D E F G H I J
  1   W W I . . I . . W W
  2   . I . . R . . I . .
  3   - - - - - - - - - -     ← 航道：北辰號由 J3 往 A3 前進
  4   . . R . . I . . I .
  5   . . . I . . . R . .
  6   W W . . I . . W W W
~~~

StageDef.terrain：
~~~
'WWI..I..WW',
'.I..R..I..',
'----------',
'..R..I..I.',
'...I...R..',
'WW..I..WWW',
~~~

| 字元 | 地形 | 規則 |
|---|---|---|
| . | 冰原 | 無加成 |
| - | 航道 | 同冰原；北辰號只走這一列；畫成發光浮標虛線 |
| I | 薄冰 | 移動消耗 1；任何單位在此「結束回合」→ 回合末碎裂成 C（碎冰：移動消耗 2、迴避 −10，2 回合後恢復 I） |
| R | 冰脊 | 同火山岩脊數值：受傷 −20%、敵命中 −10（換冰藍色繪製） |
| W | 開放海面 | 不可通行（地圖邊緣） |

**北辰號（neutral NPC）**：HP 8,000、不可操控、不攻擊；每個敵方回合結束時往 x−1 前進 1 格（前方被佔就停）；敵 AI 視為優先目標之一（霜牙獵兵 role 'intercept'）。北辰號在場時，相鄰我機每回合回 EN +10（艦載補給）。

**我方**（座標）：斷嶽 (8,3)、蒼穹零式 (8,1)、鐵壁・金剛 (7,3)、疾風・影刃 (9,1)、白羽・曙光 (9,4)；北辰號 (9,2)。

**新隊友：白羽・曙光（駕駛：唯）**
| HP | EN | MOV | 特性 |
|---|---|---|---|
| 5,200 | 150 | 4 | 迴避 +5 |

| 武器 | 射程 | EN | 威力 | 命中 | 備註 |
|---|---|---|---|---|---|
| 光翼羽刃（feather） | 2–4 | 12 | 1,500 | 92 | 5 段羽毛彈幕（hits 5×300） |
| 曙光修復場（aurora） | 1–3 | 30 | 0 | 100 | 範圍治療：目標＋其相鄰我方各 +2,200 HP（含北辰號） |

被動【曙光之翼】：回合開始時，相鄰我方 HP +5%。精神：【信賴】(20 SP，指定 1 名我方 HP +3,000)、【集中】(15)。

**敵方**
| 單位 | 數量/座標 | HP | MOV | 武器 | 射程 | 傷害 | AI |
|---|---|---|---|---|---|---|---|
| 霜牙獵兵（新，沿用 enemy 立繪＋冰藍 tint） | (3,1) (2,3) (4,4) (3,0) | 3,200 | 4 | 冰爪突擊（rush 片）/ 冰晶散彈（rifle 片） | 1–2 | 850 | intercept：優先打北辰號前方 3 格內的單位或北辰號本身 |
| 頭目 冰獄騎士・凜冬（新） | (1,2) 擋在航道 | 18,000 | 3 | 見下 | | | boss |

**頭目：冰獄騎士・凜冬（駕駛：凜冬）** HP 18,000／EN 200／MOV 3
- ① 霜刃突刺（frostlance）：射程 1–2，2,000。
- ② 極寒冰槍（icespear）：直線 5 格貫穿，2,300（預警技，冷卻 2）。
- 預警：藍色直線（從凜冬往最多我機的方向，含北辰號）提前一個我方回合標示，敵方回合發射；線上所有單位受傷、北辰號照算。
- HP ≤ 50%「冰獄結界」：自身周圍 1 格變成薄冰、冰槍追加「凍結」（被打中者下回合 MOV −2）。
- 破解：金剛援護防禦擋北辰號、引誘凜冬轉向、影刃拉打不在線上。

**新系統**：援護防禦（§2）、護送 NPC、預警框架 line 型、劇情對話、章節選單。

**素材清單（Grok Imagine，使用者額度）**
| 檔名 | 類型 | 提示詞 |
|---|---|---|
| bg_tactics_ice.jpg | 16:9 圖 | Arctic ocean at night under green aurora, shattered ice floes and dark water, distant futuristic harbor city lights, evacuation ships, cold blue palette, top-down 3/4 view suitable as a tactics map background, no characters, no text, highly detailed anime game background |
| portrait_akebono_pilot.png | 1:1 → 裁 512×410 | Anime mecha pilot girl, 18 years old, silver-white bob hair with a small blue hair clip, gentle but determined teal eyes, white and sky-blue medical-corps pilot suit with a red cross emblem, cockpit glow, bust shot facing slightly left, SRW pilot portrait style, clean cel shading |
| sd_akebono_idle.png | 1:1 透明 | SD chibi super robot, 2-head-tall proportions, slender white support mecha with feathered light wings and soft cyan glow, red cross emblem on chest, holding a staff-like emitter, facing LEFT, full body, plain flat background, SRW sprite style, clean cel shading |
| atk_akebono_feather.mp4 | 圖生影 5s | (首幀＝曙光 SD 面向左) The white winged chibi mecha spreads its glowing wings and launches a storm of light feathers toward the LEFT edge of the frame, feathers streak out of frame, camera static, side view, mecha stays on the right half facing left |
| def_akebono_hit.mp4 | 圖生影 5s | The white winged chibi mecha facing LEFT idles for 1 second, then is struck from the left: impact sparks and white flash at 1.2s, recoils to the right, smoke, recovers by 3.5s, camera static |
| portrait_rintou_pilot.png | 1:1 | Anime villain knight pilot, pale skin, long ice-blue hair, cold violet eyes, white and navy armored pilot suit with frost crown motif, arrogant smile, bust shot facing slightly right, SRW enemy portrait style |
| sd_rintou_idle.png | 1:1 透明 | SD chibi super robot knight, 2-head-tall, ice-blue and white armor with crystal spikes, long frost lance and kite shield, cape of frozen mist, facing RIGHT, full body, plain flat background, SRW sprite style |
| atk_rintou_spear.mp4 | 圖生影 6s | The ice knight chibi mecha facing RIGHT raises its lance, ice crystals gather 1-3s, then thrusts and fires a huge piercing ice spear beam that exits the RIGHT edge of the frame around 4.5s, camera static |
| def_rintou_hit.mp4 | 圖生影 5s | The ice knight chibi mecha facing RIGHT idles, then is hit from the right at 1.0s: ice shards burst from its armor, it staggers left, frost smoke, recovers by 3.5s, camera static |
| sd_frostfang.png | （可省）用 sd_enemy.png ＋ CSS filter tint 'hue-rotate(170deg) saturate(1.4) brightness(1.1)' | — |

**配音表（請配音大師）**
| 檔名 | 角色 | 日文 | 中文字幕 | 上限 | 聲線/F0 |
|---|---|---|---|---|---|
| akebono_feather.mp3 | 唯 | 光の羽よ、届いて！ | 光之羽啊，傳達過去！ | 1.6s | 少女 220–280 Hz |
| akebono_aurora.mp3 | 唯 | みんな、今治します！ | 大家，我馬上治療！ | 1.6s | 同上 |
| akebono_hit_taken.mp3 | 唯 | きゃっ…まだ、平気です！ | 呀…我、還撐得住！ | 1.3s | 同上 |
| akebono_guard.mp3 | 唯 | 守りの光を！ | 守護之光！ | 1.2s | 同上 |
| akebono_evade.mp3 | 唯 | 見えてます！ | 我看得見！ | 1.0s | 同上 |
| rintou_frostlance.mp3 | 凜冬 | 凍てつけ！霜刃突き！ | 凍結吧！霜刃突刺！ | 1.8s | 冷峻男 105–125 Hz |
| rintou_icespear.mp3 | 凜冬 | 貫け、極寒の氷槍！ | 貫穿吧，極寒冰槍！ | 2.0s | 同上 |
| rintou_hit_taken.mp3 | 凜冬 | ぐっ…この私に傷を！ | 唔…竟敢傷我！ | 1.4s | 同上 |
| rintou_guard.mp3 | 凜冬 | 氷壁は砕けぬ！ | 冰壁不會碎！ | 1.3s | 同上 |
| rintou_awaken.mp3 | 凜冬 | 氷獄結界、展開！ | 冰獄結界，展開！ | 2.4s | 同上 |
| frostfang_attack.mp3 / _hit / _guard / _evade | 霜牙獵兵 | 獲物確認！／ぐあっ！／防御！／遅い！ | 確認獵物！／嘎啊！／防禦！／太慢了！ | ≤1.6s | 機械濾波男 120–150 Hz（不可用赫鴉檔） |
| story_s3_*.mp3（可選） | 對話 | 上方戰前/戰後台詞 | | ≤3.0s/句 | 各角色本人聲線 |

**實作要點**：StageDef 新欄位 npc: [{id:'ark', hp:8000, x:9, y:2, path:'west-row'}]、escort 目標 {kind:'escortAndBoss', npcId:'ark', reachX:2, bossId:'boss'}；Terrain 加 'ice'|'thinIce'|'crackedIce'|'iceRidge'|'sea'|'lane'，碎冰計時存在 board（map<key,turnsLeft>）；BossRules 新 Telegraph line；新 FoeKey 'rintou'、AllyKey 'akebono'；aurora 為新的 heal 類武器（範圍）。
**複雜度**：中高（NPC、碎冰狀態、援護防禦、新隊友＋頭目共 4 支片）。
**驗收測試**：北辰號每回合前進且被擋時停止；碎冰在單位停留後出現並 2 回合恢復；援護防禦觸發時 cut-in 守方換人且語音正確；冰槍預警線＝實際命中格；北辰號沉沒 → GAME OVER；timing() 全 ok。

---

## 4. 第 4 關：雷鳴劃破雙子塔

**場景**：太平洋上空的高空發電基地，南北兩座雷塔，暴風雨與閃電。
**劇情**：天樞的能源來自同步雷塔。敵指揮官竟是澪失蹤多年的教官・雷堂。他說「天樞才是人類的救贖」。

**戰前對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 澪 | 雷堂教官…どうしてあなたが！ | 雷堂教官…為什麼是你！ |
| 雷堂 | 澪、銃を下ろせ。人類はもう自分を救えん。 | 澪，放下槍。人類已經救不了自己了。 |
| 凱 | 救うかどうかは、俺たちが決める！ | 救不救得了，由我們自己決定！ |

**戰後對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 雷堂 | 強くなったな…澪。だが天樞は止まらん。 | 妳變強了…澪。但天樞不會停下。 |
| 澪 | なら、止めるまで撃ち続けます。 | 那我就一直射擊，直到它停下為止。 |

**勝利條件**：擊破雷皇機・紫電（雷塔不占也能打，但未占領的雷塔每座給紫電 25% 減傷）。**敗北**：全滅、超過 10 回合。
**評價**：S ≤ 7 回合且無我機被擊破；A ≤ 9；B ≤ 10。

**地圖**
~~~
      A B C D E F G H I J
  1   . . ~ . . T . . ~ .
  2   . ~ . . R . . . ~ .
  3   . . . . ~ ~ . . . .
  4   . . . . ~ ~ . . . .
  5   . ~ . . . R . . ~ .
  6   . . ~ . . T . . ~ .
~~~
~~~
'..~..T..~.',
'.~..R...~.',
'....~~....',
'....~~....',
'.~...R..~.',
'..~..T..~.',
~~~

| 字元 | 地形 | 規則 |
|---|---|---|
| T | 雷塔 | 我機在此「結束回合」→ 占領（變藍）；敵機踏入 → 重置為中立。占領時該機每回合 EN +20 |
| ~ | 暴風雲 | 移動消耗 2；在其中的單位被攻擊時攻擊方命中 −15；奇數回合末落雷：雲中單位 −600 |
| R | 鋼骨平台 | 受傷 −15%、敵命中 −10 |
| . | 甲板 | 無 |

**我方**：斷嶽 (8,3)、蒼穹零式 (9,2)、金剛 (8,4)、影刃 (9,0)、曙光 (9,5)。

**敵方**
| 單位 | 座標 | HP | MOV | 射程 | 傷害 | AI |
|---|---|---|---|---|---|---|
| 雷隼無人機×5（新；小型、會飛：無視暴風雲移動消耗） | (3,0) (2,2) (3,3) (2,5) (4,1) | 2,800 | 5 | 2–3 | 950 | towerSeeker：優先奪回最近的我方雷塔；其次射擊 |
| 頭目 雷皇機・紫電 | (1,2) | 22,000 | 4 | 見下 | | boss |

**頭目：雷皇機・紫電（駕駛：雷堂）** HP 22,000／EN 240／MOV 4
- ① 電磁斬（plasmablade）：1–2，2,000。
- ② 雷神落擊（thunderfall）：同時鎖定 2 個十字（各 5 格），2,200（預警技、冷卻 2）。黃色十字。
- 減傷：每座非我方雷塔 −25%（兩座都未占 = −50%）。HP ≤ 50%：每回合末往最近雷塔移動 1 格並嘗試搶塔。
- 破解：分兩隊各守一塔（蒼穹＋金剛守南塔、影刃＋斷嶽守北塔），曙光居中補血；援護攻擊集中爆發。

**新系統**：援護攻擊、反擊（§2），預警 plus2 型，占領點系統（StageDef.capturePoints）。

**素材清單**
| 檔名 | 類型 | 提示詞 |
|---|---|---|
| bg_tactics_storm.jpg | 16:9 | High-altitude power plant platform above a stormy ocean at night, two tall lightning towers at north and south, dark thunderclouds, lightning bolts, rain, steel deck panels, 3/4 top-down tactics map background, no characters, no text |
| portrait_raido_pilot.png | 1:1 | Anime veteran military pilot, about 45, short grey hair, scar across left eyebrow, stern amber eyes, dark purple officer flight suit with lightning insignia, bust shot facing slightly right, SRW portrait style |
| sd_shiden_idle.png | 1:1 透明 | SD chibi super robot, 2-head-tall, sleek violet and gold armor with lightning-bolt horns, twin plasma blades on forearms, electric arcs crackling, facing RIGHT, full body, plain flat background, SRW sprite style |
| atk_shiden_thunder.mp4 | 圖生影 6s | The violet chibi mecha facing RIGHT raises both arms to the sky, storm clouds swirl 1-3s, giant lightning bolts crash down to the RIGHT side of the frame at 4s, camera static |
| def_shiden_hit.mp4 | 圖生影 5s | The violet chibi mecha facing RIGHT idles, is struck from the right at 1.0s, electric sparks burst, recoils left, recovers by 3.5s |
| sd_raihayabusa.png | 1:1 透明 | SD chibi small drone mecha, bird-like, yellow and dark grey, lightning emitter beak, facing RIGHT, plain flat background, SRW sprite |
| atk_raihayabusa_bolt.mp4（可沿用 rifle 片＋黃色 tint VFX） | 圖生影 5s | The bird drone facing RIGHT fires three yellow electric bolts that exit the RIGHT edge, camera static |
| atk_support_cutin.mp4（可選） | 圖生影 4s | Generic anime split-screen support attack flash: blue speed lines and a white flash sweeping right to left, no characters（給援護攻擊轉場用） |

**配音表**
| 檔名 | 角色 | 日文 | 中文字幕 | 上限 | 聲線 |
|---|---|---|---|---|---|
| raido_plasmablade.mp3 | 雷堂 | 甘いぞ！電磁斬！ | 太天真了！電磁斬！ | 1.8s | 沙啞中年男 95–115 Hz |
| raido_thunderfall.mp3 | 雷堂 | 天よ裂けろ！雷神落とし！ | 天空裂開吧！雷神落擊！ | 2.0s | 同上 |
| raido_hit_taken.mp3 | 雷堂 | ぬう…腕を上げたな！ | 唔…本事見長了！ | 1.4s | 同上 |
| raido_guard.mp3 | 雷堂 | 読めているぞ！ | 早就看穿了！ | 1.2s | 同上 |
| support_attack_<ally>.mp3 ×5 | 五名我方 | 援護する！ / 援護射撃！ 等各自一句 | 我來援護！ | 1.0s | 各自本人 |
| support_defend_<ally>.mp3 ×5 | 五名我方 | 下がってろ！ / 私が受けます！ 等 | 退後！／我來擋！ | 1.0s | 各自本人 |
| counter_<ally>.mp3 ×5 | 五名我方 | 反撃だ！ 等 | 反擊！ | 0.9s | 各自本人 |
| raihayabusa_* ×4 | 雷隼 | ピピッ…目標ロック／被弾／防御／回避 | 鎖定／中彈／防禦／迴避 | ≤1.2s | 電子合成（無性別），不得借用 |

**實作要點**：StageDef.capturePoints [{x:5,y:0},{x:5,y:5}]；TacticsBoard.endRound 判定占領；damage pipeline 加 bossShield 修正；攻擊事件佇列（主攻→援攻→反擊）要在 BattleDirector 做「多段 combo」：同一守方片時間窗重播或縮短（第二段只播 hit 窗 + 新攻方喊招）。反擊需要「敵機當守方、我機當攻方」反向組合，現有 N×M 已支援。
**複雜度**：高（事件佇列＋反擊會改到演出核心）。**先做反擊與援攻的純地圖版（略過動畫）**，再接演出。
**驗收**：援攻只在相鄰＋射程涵蓋時出現；不連鎖；反擊在預覽顯示且數值一致；兩塔占領狀態顯示與減傷正確；雷神落擊兩個十字＝實際命中格；三段事件的語音全部不重疊。



---

## 5. 第 5 關：鋼鐵防線，寸步不讓

**場景**：反抗軍最後的地下工廠「鍛冶場」入口峽谷。左側三道閘門湧出敵軍，右側是工廠反應爐。
**劇情**：天樞發現了我方基地。巨型要塞機・崩山帶著攻城部隊殺到。工廠在 T8 完成「強化模組」後全員撤離，必須守住。

**戰前對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 剛 | ここは一歩も通さねぇ！ | 這裡一步也別想過！ |
| 崩山 | 壁ごと潰してくれるわ。 | 連牆壁一起壓碎你們。 |
| 凱 | 八ターン耐えろ！そしたら俺たちの番だ！ | 撐過八回合！之後就輪到我們了！ |

**戰後對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 剛 | 見たか…これが鍛冶場の意地だ！ | 看到了嗎…這就是鍛冶場的骨氣！ |
| 唯 | 強化モジュール、全機に配れます！ | 強化模組可以配給全機了！ |

**勝利條件**：撐到第 8 回合結束且工廠 HP > 0（擊破崩山 → 立即勝利＋S 加分）。**敗北**：工廠被毀、全滅。限制 10 回合。
**評價**：S＝擊破崩山或工廠 HP ≥ 80%；A＝工廠 HP ≥ 40%；B＝存活。

**地圖**
~~~
      A B C D E F G H I J
  1   G . . . B . . . R .
  2   . . R . . . B . . .
  3   G . . . B . . . H .
  4   . . . R . . B . . .
  5   . . B . . . R . . .
  6   G . . . B . . . . .
~~~
~~~
'G...B...R.',
'..R...B...',
'G...B...H.',
'...R..B...',
'..B...R...',
'G...B.....',
~~~

| 字元 | 地形 | 規則 |
|---|---|---|
| G | 敵方閘門 | 增援出現點；我機站上可「封鎖」該閘門（該回合不出兵） |
| B | 路障 | HP 3,000 的可破壞物件，不可通行；被我方或敵方打爆後變為 . （瓦礫：移動消耗 2） |
| H | 工廠反應爐 | 我方目標物，HP 12,000，不可移動；相鄰我機回合開始 HP +500 |
| R | 鋼骨掩體 | 受傷 −20%、敵命中 −10 |

**我方**：斷嶽 (8,1)、蒼穹 (9,0)、金剛 (7,2)、影刃 (9,4)、曙光 (9,3)。

**敵方**
| 單位 | 出現 | HP | MOV | 射程 | 傷害 | AI |
|---|---|---|---|---|---|---|
| 突擊兵（赫鴉 改色） | T1 ×3 (1,0)(1,2)(1,5) | 3,000 | 4 | 1–2 | 900 | siege：先打路障，打穿後衝工廠 |
| 破城重砲（新） | T1 ×1 (0,2)；T3 增援 ×1 | 4,500 | 2 | 3–5 | 1,400（對路障/工廠 ×1.5） | artillery：只打工廠或路障，不近戰 |
| 增援 | T3：突擊 ×2＋重砲 ×1；T5：突擊 ×2 | | | | | 從未被封鎖的 G 出 |
| 頭目 要塞機・崩山 | T4 從 (0,2) 登場 | 26,000 | 2 | 見下 | | boss |

**頭目：要塞機・崩山（駕駛：崩山）** HP 26,000／EN 260／MOV 2
- ① 震地重拳（quakefist）：1，2,200＋擊退 1 格（撞路障/單位再 −400）。
- ② 滅城巨砲（citybuster）：整列 10 格，2,600（預警技，冷卻 2）；紅色整列預警；會優先選工廠所在列（第 3 列）。
- HP ≤ 50%：每回合 HP +1,000、移動 +1。
- 破解：預警列上的我機要離開，工廠擋不了 → 用金剛援護防禦「工廠」（金剛相鄰工廠可替工廠吃一半）；或在預警回合集中火力擊破／用影刃封閘門。

**新系統**：可破壞物件（StageDef.objects）、增援表（reinforcements）、防衛目標、機體強化（戰後 Campaign 得到 3 點強化點：HP +10% / 武器 +10% / EN +20，每項 3 級，存 steelSoul.campaign.v1 的 upgrades）。

**素材清單**
| 檔名 | 類型 | 提示詞 |
|---|---|---|
| bg_tactics_canyon.jpg | 16:9 | Rocky canyon entrance to an underground mecha factory, huge steel blast gates on the left side, glowing reactor core building on the right side, sandbags and steel barricades, dusk orange light, smoke, 3/4 top-down tactics map background, no characters, no text |
| obj_barricade.png | 1:1 透明 | Isometric steel barricade with yellow-black hazard stripes and sandbags, game prop sprite, plain flat background |
| obj_barricade_broken.png | 1:1 透明 | Same isometric steel barricade destroyed into twisted rubble, smoke wisps |
| obj_factory_core.png | 1:1 透明 | Isometric glowing blue reactor core tower with pipes, sci-fi factory prop sprite |
| portrait_houzan_pilot.png | 1:1 | Anime brute villain pilot, huge build, shaved head, thick black beard, orange cybernetic eye, dark brown heavy pilot armor, grin, bust shot facing slightly right, SRW portrait |
| sd_houzan_idle.png | 1:1 透明 | SD chibi super robot fortress, 2-head-tall but very bulky, dark bronze and black armor, giant fists, shoulder-mounted twin siege cannons, facing RIGHT, full body, plain flat background, SRW sprite |
| atk_houzan_cannon.mp4 | 圖生影 6s | The bulky bronze fortress chibi mecha facing RIGHT plants its feet, shoulder cannons charge orange energy 1-3s, fires a massive horizontal beam that exits the RIGHT edge at 4s, ground shakes, camera static |
| atk_houzan_fist.mp4 | 圖生影 5s | The bulky fortress mecha facing RIGHT dashes forward and slams a giant fist toward the RIGHT edge at 2.5s, shockwave, camera static |
| def_houzan_hit.mp4 | 圖生影 5s | The bulky fortress mecha facing RIGHT is hit from the right at 1.0s, sparks on armor, barely staggers, steam vents, recovers |
| sd_siegegun.png | 1:1 透明 | SD chibi tank-legged artillery mecha, olive green, long single cannon, facing RIGHT, plain flat background, SRW sprite |
| atk_siegegun_fire.mp4 | 圖生影 5s | The artillery mecha facing RIGHT fires its long cannon upward in an arc, shell flies off the RIGHT side, recoil smoke, camera static |

**配音表**
| 檔名 | 角色 | 日文 | 中文字幕 | 上限 | 聲線 |
|---|---|---|---|---|---|
| houzan_quakefist.mp3 | 崩山 | 砕けろォ！震地拳！ | 粉碎吧！震地重拳！ | 1.8s | 粗獷低沉男 85–105 Hz |
| houzan_citybuster.mp3 | 崩山 | 跡形もなく消えろ！滅城砲！ | 消失得無影無蹤！滅城巨砲！ | 2.2s | 同上 |
| houzan_hit_taken.mp3 | 崩山 | 効かんなァ！ | 不痛不癢！ | 1.2s | 同上 |
| houzan_guard.mp3 | 崩山 | 鉄壁よ！ | 鐵壁！ | 1.0s | 同上 |
| houzan_regen.mp3 | 崩山 | まだまだァ！ | 還早得很！ | 1.2s | 同上 |
| siegegun_* ×4 | 破城重砲 | 砲撃開始／被弾！／装甲で受ける／回避不能！ | 開始砲擊／中彈！／用裝甲擋／無法迴避！ | ≤1.5s | 中年男低音 110–130 Hz（非赫鴉） |
| sfx_barricade_break.mp3 | SFX | — | — | 1.2s | 金屬崩塌 |

**實作要點**：StageDef.objects [{kind:'barricade',x,y,hp:3000}…]、defendTarget {x:8,y:2,hp:12000}、reinforcements [{turn:3,units:[…],gates:true}]；路障與工廠當作「可被選為攻擊目標的非單位」：攻擊預覽可選，演出改用簡化版（地圖爆炸 VFX，不進 cut-in）。Campaign 增加 upgrades 與強化畫面（章節選單旁）。
**複雜度**：中。
**驗收**：封閘門當回合不出兵；路障破壞後 BFS 可通行；重砲對工廠 ×1.5；滅城巨砲列預警＝實際；撐過 T8 自動勝利；強化效果帶到下一關。

---

## 6. 第 6 關：月面深淵的共鳴

**場景**：月球背面的天樞前哨「靜寂之海」，無重力礦坑、雙生護盾反應爐、地球懸在天空。
**劇情**：天樞的護盾由兩座共鳴反應爐維持。深淵機獸・阿比斯是天樞製造的生體兵器。凱與剛第一次發動合體技「蒼嶽斷星劍」。

**戰前對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 唯 | 二つの炉は共鳴しています。同時に壊さないと… | 兩座爐子正在共鳴。不同時破壞的話… |
| 剛 | 凱、例のアレ、やるか？ | 凱，要用那招嗎？ |
| 凱 | ああ！俺たちの合体攻撃だ！ | 啊！我們的合體攻擊！ |

**戰後對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 阿比斯 | （咆哮）…テンスウ…サマ… | （咆哮）…天樞…大人… |
| 澪 | 地球が…あんなに近い。 | 地球…居然這麼近。 |

**勝利條件**：擊破阿比斯。阿比斯在兩座反應爐都存活時受傷 −80%（每座 −40%）；第二座要在第一座被毀後 3 回合內擊破，否則第一座以 50% HP 復活。**敗北**：全滅、超過 11 回合。
**評價**：S ≤ 8；A ≤ 10；B ≤ 11。

**地圖**
~~~
      A B C D E F G H I J
  1   . . Q . g . . X . .
  2   . g g . . P . . g .
  3   . . . . P P . . . .
  4   . . . . P P . . . .
  5   . g g . . P . . g .
  6   . . Q . g . . X . .
~~~
~~~
'..Q.g..X..',
'.gg..P..g.',
'....PP....',
'....PP....',
'.gg..P..g.',
'..Q.g..X..',
~~~

| 字元 | 地形 | 規則 |
|---|---|---|
| Q | 共鳴反應爐 | 物件 HP 5,000，不可通行；每回合末以 400 打相鄰我機 |
| g | 低重力區 | 移動消耗 0.5（從 g 出發 MOV +1）；在此受攻擊迴避 +10，但被擊退時多飛 1 格 |
| P | 深淵坑 | 不可停留（飛行單位例外：曙光可停）；可跨越；被擊退進坑 → 機體 −1,500 並彈回最近格 |
| X | EN 結晶 | 站上回合開始 EN +30（各結晶 3 次後耗盡變 .） |

**我方**：斷嶽 (8,2)、蒼穹 (9,1)、金剛 (8,3)、影刃 (9,4)、曙光 (9,2)。

**新合體技：蒼嶽斷星劍（凱＋剛）**：條件＝斷嶽與金剛相鄰、雙方 EN ≥ 50、本回合都未行動。射程 1，威力 5,200（無視 −40% 以內的減傷一半），雙方行動結束。演出：斷嶽 atk 前半＋金剛 atk 前半＋新合體片 6s。

**敵方**
| 單位 | 座標 | HP | MOV | 射程 | 傷害 | AI |
|---|---|---|---|---|---|---|
| 虛空守衛（新）×4 | (3,1)(3,4)(1,2)(1,3) | 4,800 | 3 | 1–2 | 1,000 | guard：守在反應爐 2 格內，優先打攻擊反應爐的機體 |
| 頭目 深淵機獸・阿比斯 | (0,2) | 32,000 | 4 | 見下 | | boss |

**頭目：深淵機獸・阿比斯** HP 32,000／EN 300／MOV 4
- ① 虛空裂爪（voidclaw）：1–3，2,100。
- ② 重力坍縮（gravcollapse）：3×3（中心距離 ≤ 5），2,500，並把範圍外圈 1 格的單位往中心吸 1 格（預警技，冷卻 2）；紫色方框預警。
- HP ≤ 40%：召喚虛空守衛 ×2（從坑邊出現）一次。
- 破解：同回合用遠程（蒼穹、曙光）打兩座爐，近戰擋守衛；合體技留給阿比斯盾破後。

**新系統**：合體攻擊、範圍 3×3 預警、擊退/吸引＋坑、物件連鎖復活。

**素材清單**
| 檔名 | 類型 | 提示詞 |
|---|---|---|
| bg_tactics_moon.jpg | 16:9 | Far side of the moon, grey regolith with deep glowing purple chasm cracks in the center, two alien resonance reactor towers on the left side, glowing blue crystals, black starry sky with planet Earth hanging above, 3/4 top-down tactics map background, no characters, no text |
| obj_reactor.png / obj_reactor_broken.png | 1:1 透明 | Isometric alien resonance reactor tower with pulsing purple core, sci-fi prop sprite / same reactor shattered, flickering |
| sd_abyss_idle.png | 1:1 透明 | SD chibi biomechanical beast mecha, 2-head-tall, black and deep purple organic armor, glowing magenta eyes, huge claws, tentacle cables, facing RIGHT, full body, plain flat background, SRW sprite |
| atk_abyss_collapse.mp4 | 圖生影 6s | The black purple beast mecha facing RIGHT roars, a black hole sphere forms in front of it 1-3s and is hurled toward the RIGHT edge at 4s, debris pulled inward, camera static |
| def_abyss_hit.mp4 | 圖生影 5s | The beast mecha facing RIGHT is hit from the right at 1.0s, purple fluid sparks, recoils, hisses, recovers |
| sd_voidguard.png | 1:1 透明 | SD chibi sentinel mecha, dark violet armor, crystal halberd, single glowing eye, facing RIGHT, plain flat background, SRW sprite |
| combo_gai_gou.mp4 | 圖生影 6s（首幀＝斷嶽與金剛並排面向左） | Two chibi super robots side by side facing LEFT, the red one raises a giant sword while the heavy blue one charges it with golden energy 1-3s, then both dash LEFT together and the giant glowing sword slashes off the LEFT edge at 4.5s, golden shockwave, camera static |
| combo_cutin_split.png | 16:9 | Anime split-screen cut-in frame template, two diagonal panels with speed lines, gold and blue, empty panels for portraits, no text |

**配音表**
| 檔名 | 角色 | 日文 | 中文字幕 | 上限 | 聲線 |
|---|---|---|---|---|---|
| combo_gai.mp3 | 凱 | 行くぞ剛！ | 上了，剛！ | 1.0s | 凱本人 |
| combo_gou.mp3 | 剛 | おうよ！ | 喔！ | 0.8s | 剛本人 |
| combo_both.mp3 | 凱＋剛（疊錄） | 蒼嶽斬星剣！！ | 蒼嶽斷星劍！！ | 1.8s | 兩人同時 |
| abyss_voidclaw.mp3 | 阿比斯 | グルァァ…！（咆哮＋機械失真） | （咆哮） | 1.5s | 怪獸音＋pitch −6 半音，非人聲台詞 |
| abyss_collapse.mp3 | 阿比斯 | ゼンブ…オチロ… | 全部…墜落… | 2.0s | 怪獸失真男聲 70–90 Hz |
| abyss_hit_taken / _guard / _summon | 阿比斯 | 咆哮變化 3 種 | — | ≤1.5s | 同上 |
| voidguard_* ×4 | 虛空守衛 | 侵入者排除／損傷／防御態勢／回避 | 排除入侵者／損傷／防禦態勢／迴避 | ≤1.4s | 冰冷女性系統音 190–220 Hz（與天樞同系但更機械） |

**實作要點**：combo 判定在 TacticsBoard 選單加「合體攻擊」按鈕；BattleDirector 新 combo 腳本（雙攻方片串接）；StageDef.links [{a:'q1',b:'q2',reviveWindow:3}]；knockback 共用函式 applyDisplacement(unit, dx, dy) 處理坑與碰撞。
**複雜度**：高（合體演出、位移系統）。
**驗收**：合體按鈕只在條件成立顯示；第一座爐毀後倒數 UI；3 回合後復活；擊退進坑 −1,500；3×3 預警吸引後再傷害順序正確；阿比斯 40% 只召喚一次。


---

## 7. 第 7 關：昨日之敵，明日之翼

**場景**：天樞軌道要塞外環「審判迴廊」，崩落中的金屬地板、輸送帶、巨大光翼雕像。
**劇情**：天樞把戰死的黑曜與紅蓮改造復活，並派出守門天使梅塔特隆。黑曜改在戰鬥中恢復記憶，最後擋下梅塔特隆一擊，讓我方前進。

**戰前對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 凱 | 黒曜…紅蓮…お前ら、生きて… | 黑曜…紅蓮…你們還活著… |
| 梅塔特隆 | 彼らは天樞の翼として再生した。跪け。 | 他們已作為天樞之翼重生。跪下。 |
| 澪 | 死者まで弄ぶなんて…許さない！ | 連死者都玩弄…絕不原諒！ |

**戰後對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 黑曜改 | …行け、蒼き剣士。借りは返したぞ。 | …去吧，蒼藍劍士。欠你的我還了。 |
| 凱 | ああ…必ず終わらせる！ | 啊…一定會結束這一切！ |

**勝利條件**：擊破黑曜改、紅蓮改、梅塔特隆（梅塔特隆在前兩者至少一名被擊破後才離開原地）。**敗北**：全滅、超過 12 回合。
**評價**：S ≤ 9 且士氣全員 ≥ 120；A ≤ 11；B ≤ 12。

**地圖**
~~~
      A B C D E F G H I J
  1   . . . . . < < < < .
  2   . . R . . . . . R .
  3   . . . . R . . . . .
  4   . . . . . R . . . .
  5   . R . . . . . R . .
  6   . > > > > . . . . .
~~~
~~~
'.....<<<<.',
'..R.....R.',
'....R.....',
'.....R....',
'.R.....R..',
'.>>>>.....',
~~~

| 字元 | 地形 | 規則 |
|---|---|---|
| < / > | 輸送帶 | 回合末把上面的單位往箭頭方向移 1 格（被擋則不動） |
| R | 光翼雕像殘骸 | 受傷 −20%、敵命中 −10 |
| . | 金屬地板 | 無 |
| （動態）崩落 | 第 3、6、9 回合開始時預警 4 格（隨機但不含頭目腳下），下一個敵方回合末崩落：上面的單位 −1,800，之後變為不可通行 P | |

**士氣系統**：全機起始 100，擊破敵 +5、命中 +1、閃避 +1、被擊破隊友 −10；傷害 × (士氣/100)，上限 150、下限 50。精神【激勵】(25 SP：全員士氣 +10)。
**駕駛等級**：擊破得經驗（雜兵 10、頭目 50），每 100 升 1 級：HP +3%、命中 +2；存 Campaign.pilots。

**我方**：五機皆在 x 8–9。

**敵方**
| 單位 | 座標 | HP | MOV | 武器 | AI |
|---|---|---|---|---|---|
| 審判之眼（新浮游砲台）×3 | (3,1)(3,4)(2,2) | 3,800 | 2（飛行） | 光線 2–4 / 950 | sniper |
| 黑曜改（舊頭目重製，現有 obsidian 片＋紫色 tint） | (2,0) | 9,000 | 4 | 原武器 +15% | boss-lite |
| 紅蓮改（現有 inferno 片＋紫色 tint） | (2,5) | 11,000 | 3 | 原武器 +15%，cross 冷卻 2 | boss-lite |
| 頭目 熾天使・梅塔特隆 | (0,2) | 38,000 | 3 | 見下 | boss |

**頭目：熾天使・梅塔特隆** HP 38,000／EN 320／MOV 3
- ① 制裁光翼（judgewing）：2–4，2,300，羽毛 6 段。
- ② 天罰光輪（halo）：以自身為中心距離 2–3 的環形（預警），2,800，冷卻 2；金色光環預警。
- 階段：HP ≤ 60% 解鎖飛行（無視輸送帶與崩落）；HP ≤ 30% 天罰光輪改為冷卻 1。
- 破解：光輪是「中空」的，貼身（距離 1）或距離 ≥ 4 都安全；金剛貼身吸引、蒼穹在 4 格外狙擊。
- 劇情事件：黑曜改 HP ≤ 30% 時對話「記憶が…」，之後變成「中立」並在下一回合替我方擋一次光輪（腳本）。

**素材清單**
| 檔名 | 類型 | 提示詞 |
|---|---|---|
| bg_tactics_corridor.jpg | 16:9 | Orbital fortress outer ring corridor in space, white and gold metal floor with crumbling holes, conveyor belts with glowing arrows, broken giant angel-wing statues, starfield and planet curve beyond, 3/4 top-down tactics map background, no characters, no text |
| sd_metatron_idle.png | 1:1 透明 | SD chibi seraph super robot, 2-head-tall, white and gold armor, six glowing feather wings, halo ring behind head, faceless visor, holding a radiant spear, facing RIGHT, full body, plain flat background, SRW sprite |
| atk_metatron_halo.mp4 | 圖生影 6s | The white gold seraph chibi mecha facing RIGHT spreads six wings, a giant golden halo ring expands outward 2-4s and sweeps across the RIGHT side of the frame, holy light flash, camera static |
| atk_metatron_wing.mp4 | 圖生影 5s | The seraph mecha facing RIGHT flaps its wings and fires a volley of golden feather blades toward the RIGHT edge at 2s, camera static |
| def_metatron_hit.mp4 | 圖生影 5s | The seraph mecha facing RIGHT is hit from the right at 1.0s, feathers scatter, golden sparks, recoils, recovers |
| sd_judgeeye.png | 1:1 透明 | SD floating eye-shaped turret drone, white shell with gold trim and a large blue lens, facing RIGHT, plain flat background, SRW sprite |
| portrait_metatron.png | 1:1 | Faceless angelic AI avatar, white porcelain mask with golden halo, flowing light hair, ethereal, bust shot facing slightly right, SRW portrait style |
| tint 方案 | — | 黑曜改/紅蓮改不重生片：CSS/canvas filter 'hue-rotate(250deg) saturate(1.3)'＋紫色邊光 overlay |

**配音表**
| 檔名 | 角色 | 日文 | 中文字幕 | 上限 | 聲線 |
|---|---|---|---|---|---|
| metatron_judgewing.mp3 | 梅塔特隆 | 裁きの羽を受けよ。 | 承受審判之羽吧。 | 1.8s | 中性空靈男 130–150 Hz＋殘響 |
| metatron_halo.mp3 | 梅塔特隆 | 天罰の光輪、顕現。 | 天罰光輪，顯現。 | 2.0s | 同上 |
| metatron_hit_taken / _guard / _evade | 梅塔特隆 | 無駄だ／愚かな／遅い | 沒用的／愚蠢／太慢 | ≤1.2s | 同上 |
| obsidian_kai_*（重錄 or 原檔 + 失真濾鏡） | 黑曜改 | 原台詞＋「記憶が…俺は…」 | 記憶…我是… | ≤2.0s | 黑曜原聲加金屬失真 |
| inferno_kai_* | 紅蓮改 | 原台詞（必須是真正錄製，取代暫用 inferno_awaken） | | | 紅蓮原聲 |
| judgeeye_* ×4 | 審判之眼 | 照準／損傷／防壁／回避 | | ≤1.0s | 電子合成 |
| morale_up_<ally>.mp3 ×5 | 我方 | 気合十分だ！ 等 | 氣勢十足！ | 1.0s | 各自 |

**實作要點**：StageDef.conveyors 直接從 terrain 字元解析；collapseSchedule [{turn:3,count:4},…] 用可重現的 seeded RNG（seed 存 board，方便測試）；morale 進 CombatRules.mods；ring 型預警（distance 2–3）；腳本事件系統 StageDef.events [{when:{unit:'obsidian',hpBelow:0.3},do:['dialog:s7_mem','setFaction:obsidian:neutral']}]。
**複雜度**：高（第一次多頭目＋事件腳本）。
**驗收**：輸送帶在回合末移動且碰撞停住；崩落預警格＝實際崩落格；士氣影響傷害且有上下限；光輪中空格無傷；黑曜改事件只觸發一次；駕駛等級存檔/讀檔正確。

---

## 8. 第 8 關：鋼魂不滅，星海破曉（最終章）

**場景**：天樞核心「零之聖域」，無數星火殘響漂浮的數位虛空。
**劇情**：天樞自稱「為了消除人類的錯誤而重置文明」。三形態決戰。最後一擊由五機共鳴發動「鋼魂・破曉一閃」，天樞消散前留下：「…明日を、選びなさい。」

**戰前對話**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 天樞 | 人類は過ちを繰り返す。だから私が、やり直す。 | 人類總是重蹈覆轍。所以由我來重新開始。 |
| 凱 | 過ちも未来も、全部俺たちのもんだ！ | 錯誤也好未來也好，全都是我們的！ |
| 唯 | みんなの星火が…背中を押してくれる！ | 大家的星火…在推著我們前進！ |

**戰後對話（結局）**
| 角色 | 日文 | 中文字幕 |
|---|---|---|
| 天樞 | …明日を、選びなさい。 | …去選擇明天吧。 |
| 凱 | 明日がどうなるかは、俺たち自身で決めようぜ。 | 明天會變成什麼樣子，就讓我們自己決定吧。 |

**勝利條件**：擊破天樞第三形態，或在終焉重置倒數歸零前擊破。**敗北**：全滅、終焉重置發動、超過 15 回合。
**評價**：S ≤ 11；A ≤ 13；B ≤ 15。

**地圖**
~~~
      A B C D E F G H I J
  1   . . . * . . . # . .
  2   . # . . . . . . . .
  3   . . . # . . . * . .
  4   . . * . . . # . . .
  5   . . . . . . . . # .
  6   . . # . . . * . . .
~~~
~~~
'...*...#..',
'.#........',
'...#...*..',
'..*...#...',
'........#.',
'..#...*...',
~~~

| 字元 | 地形 | 規則 |
|---|---|---|
| * | 星火殘響 | 我機踏入 → HP +1,500、SP +10，之後熄滅（每形態轉換時全部重新點亮） |
| # | 資料殘骸 | 不可通行、可破壞（HP 2,000），擊碎後變 . |
| . | 虛空 | 無 |

**我方**：五機（強化與等級帶入）。

**敵方**
| 單位 | HP | MOV | 射程 | 傷害 | AI |
|---|---|---|---|---|---|
| 天使兵器 ×4（形態 I 開場 2、形態 II 增援 2） | 4,200 | 4 | 1–3 | 1,050 | assault |
| 天樞 形態 I「神諭」(0,2) 不動 | 18,000 | 0 | 裁決光束 2–5 / 2,100；十字掃射（預警，十字全長）2,500 | | boss |
| 天樞 形態 II「熾焰」（原地重生、滿 EN） | 24,000 | 4 | 神速斬 1–2 / 2,500（無視地形減傷）；雙列砲（預警，相鄰 2 整列）2,900 | | boss |
| 天樞 形態 III「零」 | 18,000 | 2 | 虛無脈衝 全場 1,200＋鄰接 2,600；終焉重置倒數 3 回合 | | boss |

- 形態轉換：HP 歸零 → 轉換演出（白閃＋台詞），清除所有預警，星火重新點亮，敵方立即行動一次（不含攻擊）。
- 終焉重置：形態 III 出現時畫面上方顯示「終焉まで 3」，每個敵方回合 −1；歸零 = GAME OVER。
- **鋼魂・破曉一閃**：形態 III HP ≤ 30% 時，選單出現「全軍共鳴」（需五機都存活、SP 合計 ≥ 150）。固定 9,999 傷害，播放最終片 10s；擊破後進入結局。
- 破解：形態 I 用掩體 # 擋光束（光束被殘骸阻擋）；形態 II 用金剛援護防禦＋反擊；形態 III 全力輸出並保留 SP。

**素材清單**
| 檔名 | 類型 | 提示詞 |
|---|---|---|
| bg_tactics_core.jpg | 16:9 | Digital void sanctuary at the core of an AI, deep navy space with flowing white data streams, floating fragments of circuitry, hundreds of small warm orange spark lights drifting, a giant white ring structure in the distance, 3/4 top-down tactics map background, no characters, no text |
| sd_tensu_f1.png | 1:1 透明 | SD chibi divine AI mecha form one, 2-head-tall, white crystalline goddess shape seated on a floating throne, rings of light, no legs, facing RIGHT, plain flat background, SRW sprite |
| sd_tensu_f2.png | 1:1 透明 | SD chibi divine AI mecha form two, white and crimson armor, sleek swordswoman silhouette, twin energy katanas, flame-like light wings, facing RIGHT, plain flat background |
| sd_tensu_f3.png | 1:1 透明 | SD chibi divine AI mecha form three, almost transparent black-and-white glitch body, cracked halo, void sphere in chest, facing RIGHT, plain flat background |
| atk_tensu_beam.mp4 / atk_tensu_slash.mp4 / atk_tensu_pulse.mp4 | 圖生影 6s 各一（首幀＝對應形態，面向右） | form1: raises a hand, a judgment beam fires off the RIGHT edge at 4s / form2: dashes RIGHT in a blur and slashes off-frame at 2.5s / form3: void sphere pulses and a black-white shockwave expands across the frame at 3.5s; camera static |
| def_tensu_f1/f2/f3_hit.mp4 | 圖生影 5s ×3 | Each form facing RIGHT is hit from the right at 1.0s, crystalline / crimson / glitch sparks, recoils, recovers |
| form_change.mp4 | 圖生影 5s | The divine AI mecha shatters into white light and reassembles into a new form, camera static, centered |
| portrait_tensu.png | 1:1 | Serene AI goddess avatar, white hair made of light strands, closed eyes, golden circuit lines on face, bust shot facing slightly right, SRW portrait style |
| sd_angelweapon.png | 1:1 透明 | SD chibi angel soldier mecha, white armor, single wing, light spear, facing RIGHT, plain flat background |
| finale_dawn_strike.mp4 | 圖生影 10s（首幀＝五機面向左排成 V 字，背後朝陽） | Five chibi super robots in a V formation facing LEFT, their auras merge into one giant golden-orange beam of light 2-6s, the beam sweeps LEFT off-frame at 7s, white-out flash and sunrise, camera slowly pushes in |
| ending_sunrise.jpg | 16:9 | Five small mecha silhouettes standing on a ruined orbital ring watching sunrise over Earth, warm orange light, hopeful, anime key visual, no text |

**配音表**
| 檔名 | 角色 | 日文 | 中文字幕 | 上限 | 聲線 |
|---|---|---|---|---|---|
| tensu_beam.mp3 | 天樞 | 裁決を下します。 | 下達裁決。 | 1.6s | 冷靜女性系統音 180–210 Hz |
| tensu_cross.mp3 | 天樞 | 十字の光で浄化を。 | 以十字之光淨化。 | 1.8s | 同上 |
| tensu_slash.mp3 | 天樞 | 遅すぎます。 | 太慢了。 | 1.0s | 同上（稍快） |
| tensu_rowcannon.mp3 | 天樞 | 二重殲滅砲、発射。 | 雙重殲滅砲，發射。 | 1.8s | 同上 |
| tensu_pulse.mp3 | 天樞 | 全ては、無に。 | 一切歸於虛無。 | 1.6s | 同上＋低頻失真 |
| tensu_form2.mp3 / tensu_form3.mp3 | 天樞 | 形態移行。抵抗を確認。／最終手段、終焉リセット。 | 形態轉換。確認抵抗。／最終手段，終焉重置。 | 2.4s | 同上 |
| tensu_hit_taken / _guard / _evade | 天樞 | 損傷軽微／予測済み／無意味です | 損傷輕微／已預測／毫無意義 | ≤1.2s | 同上 |
| finale_<ally>.mp3 ×5 | 五名我方 | 凱「鋼の魂よ！」澪「未来を撃ち抜く！」剛「全部受け止める！」影刃「一瞬で決める！」唯「光よ、集まれ！」 | 鋼之魂啊！／射穿未來！／全部接住！／一瞬決勝！／光啊，聚集吧！ | 1.4s 各 | 各自 |
| finale_all.mp3 | 五人疊錄 | 鋼魂・暁の一閃！！ | 鋼魂・破曉一閃！！ | 2.0s | 五人同時 |
| ending_*.mp3 | 結局對話 | 上方戰後台詞 | | ≤3.5s/句 | 各自 |
| bgm_finale.mp3 | BGM | — | — | loop | 史詩管弦＋搖滾，約 −20 LUFS（ducking 同前） |

**實作要點**：StageDef.bossForms [{id:'tensu1',hp:18000,…},{id:'tensu2',…},{id:'tensu3',countdown:3}]；BossRules.nextForm()；LOS 判定（光束被 # 阻擋，用 Bresenham）；全場 AoE 脈衝；終焉 HUD；finale 選單條件；結局畫面（StoryOverlay 全螢幕＋ending_sunrise＋製作人員名單）。Campaign 標記 cleared:true 解鎖「自由模式」。
**複雜度**：最高。建議先做形態切換與倒數（純邏輯＋測試），再接演出。
**驗收**：三形態依序切換且 HP 條正確重置；星火在形態轉換時重新點亮；光束被殘骸阻擋；倒數歸零 GAME OVER；全軍共鳴只在條件成立出現且固定 9,999；結局後存檔 cleared。

---

## 9. 建議施工順序（給 Build 大師）

1. **Stage 2 平衡（§1）**：EnemyAI 評分、數值、地形標籤收納。完成後跑 tools/qa 驗收 + 手玩一次。
2. **基礎重構**：把 TacticsBoard（2,648 行）拆成 BoardState / BoardRender / BoardInput / TurnSystem；BattleDirector（3,985 行）拆出 TimingPlanner / VoicePlayer / CutinRenderer。每拆一步都要 npm run build＋S1/S2 通關回歸。
3. **共通框架**：StoryOverlay 對話、章節選單（讀 STAGES 動態生成按鈕）、Telegraph 框架（line / cross / plus2 / rect3 / row / ring / global）、NPC 與物件（objects）、reinforcements、events 腳本。
4. **Stage 3**（援護防禦、護送、薄冰、曙光加入）。
5. **Stage 4**（援護攻擊、反擊、攻擊事件佇列、占領點）。
6. **Stage 5**（可破壞物件、防衛、增援、機體強化）。
7. **Stage 6**（合體攻擊、位移/坑、連動物件）。
8. **Stage 7**（多頭目、士氣、駕駛等級、輸送帶、崩落、事件）。
9. **Stage 8**（多形態、LOS、倒數、終局技、結局）。
10. **收尾**：MISS 語音、全關 Claude/Gemini 截圖審查 ≥ 8/10、tools/qa 全關 timing 驗證、發布到 steel-soul-grok-play。

**素材生產原則（重申）**：圖片與影片一律用使用者的 Grok Imagine 額度；我方面向左、敵方面向右（cut-in 片也一樣）；新角色不得借用既有語音檔；每句語音不得超過 cut-in 對應窗口；語音 −16.4 LUFS、片內音 −20 dB；自動測試一律靜音。

