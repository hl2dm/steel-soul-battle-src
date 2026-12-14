<!-- model: gpt-6.3-astra (codex-cli 0.177.4, ChatGPT login, read-only sandbox). Request for gpt-6.3 was rejected by Codex: not supported with ChatGPT account; live list newest = gpt-6.3-astra. Brief: gpt63_brief.md -->

# 1. STAGE 2 MAP & TERRAIN — 關卡與地形設計

## 第 2 話「赤紅熔岩要塞・火星軌域」

**核心設計方向：第 1 話教玩家如何戰鬥，第 2 話教玩家如何控制戰場。**

第 1 話的最佳策略很可能是靠掩體、補給、集中火力逐隻消滅。第 2 話應該迫使玩家分兵、搶位、預判危險區域，最後集中火力斬殺 BOSS。

我會採用「雙路進攻＋週期性地形傷害＋限時斬首」的設計。

| 項目 | 設定 |
|---|---|
| 地圖 | 10 × 6 |
| 我方 | 4 機 |
| 敵方 | 6 機，含 BOSS |
| 勝利條件 | 擊墜獄炎霸王・紅蓮 |
| 敗北條件 | 我方全滅，或第 8 回合結束仍未擊墜紅蓮 |
| 預期通關 | 5～6 回合 |
| S Rank | 4 回合內 |
| A Rank | 5～6 回合 |
| B Rank | 7～8 回合 |
| 特殊規則 | 火山噴發、要塞裝甲、BOSS 覺醒 |

不要求全滅敵軍。這樣影刃的高速突破、蒼穹的遠距狙擊才有真正的戰略價值。

## 1.1 地圖配置

座標採用既有邏輯，左上角為 `(0,0)`。以下為邏輯格配置，實際渲染維持等角視角。

### 地形圖

```text
       x → 0 1 2 3 4 5 6 7 8 9
     ┌─────────────────────┐
 y 0 │ . . . R . . V . . . │
   1 │ . . . . V . R . . . │
   2 │ . F . L . . . . . . │
   3 │ . . . L . V . R . . │
   4 │ . . R . . . . . . . │
   5 │ . . . . V . R . . . │
     └─────────────────────┘
```

### 初始單位配置

```text
       x → 0 1 2 3 4 5 6 7 8 9
     ┌─────────────────────┐
 y 0 │ . . . . . . . . N . │
   1 │ . . . E . . . . . S │
   2 │ . B . . . E . . . . │
   3 │ . . C . . . . . D . │
   4 │ . . . . . E . . . K │
   5 │ . . . T . . . . . . │
     └─────────────────────┘
```

### 合併示意圖

```text
       x → 0 1 2 3 4 5 6 7 8 9
     ┌─────────────────────┐
 y 0 │ . . . R . . V . N . │
   1 │ . . . E V . R . . S │
   2 │ . B . L . E . . . . │
   3 │ . . C L . V . R D . │
   4 │ . . R . . E . . . K │
   5 │ . . . T V . R . . . │
     └─────────────────────┘
```

- `N` 影刃
- `S` 蒼穹零式
- `D` 斷嶽
- `K` 金剛
- `B` 紅蓮，初始站在 `F`
- `C` 赫鴉隊長
- `E` 赫鴉一般機
- `T` 赫鴉砲擊型

以下所有距離使用 Manhattan distance，沿用四方向移動的假設。

## 1.2 地形規則

| 符號 | 地形 | 移動消耗 | 效果 |
|---|---|---:|---|
| `.` | 要塞甲板 | 1 | 無 |
| `R` | 火山岩脊 | 1 | 受到傷害 −20%，敵方命中率 −10 個百分點 |
| `L` | 熔岩流 | 2 | 所屬陣營回合結束時損失 800 HP |
| `V` | 熔岩噴口 | 1 | 偶數回合結束時噴發，造成 1,500 固定傷害 |
| `F` | 要塞核心 | 1 | 紅蓮站在此格時受到傷害 −20% |

### 熔岩噴口 `V` 是本關最重要的機制

每隔兩回合噴發一次，只有噴口所在格受到傷害。

| 回合 | 狀態 | 視覺 |
|---|---|---|
| TURN 1 | 蓄壓 | 暗紅裂縫、微弱火星 |
| TURN 2 | 即將噴發 | 明亮橙色閃爍、警告圖示 |
| TURN 2 敵方行動結束 | 噴發 | 火柱、震動畫面、傷害數字 |
| TURN 3 | 蓄壓 | 重複週期 |

規則：

- 敵我雙方皆會受傷。
- 固定傷害無視防禦、Guard、迴避。
- 可以造成擊墜。
- 紅蓮具有熔岩免疫，其他敵機沒有。
- 只檢查結算時的位置，經過格子不扣血。
- 不進入 `BattleDirector`，直接在棋盤播放約 450ms 特效。

敵方 AI 遇到即將噴發的格子時，加入移動評分懲罰。保留少量可預測的冒險行為，讓玩家有機會引敵踩入噴口。

### 為什麼這張圖有效

- **上路**有岩脊與噴口，適合影刃快速突破、蒼穹架槍。
- **中央**有熔岩阻擋，直衝 BOSS 必須承擔移動成本。
- **下路**有射程較遠的砲擊型，適合金剛吸收火力、斷嶽推進。
- **核心區**提供 BOSS 防禦，因此誘使紅蓮離開核心具有價值。

我會移除第 2 話所有補給格，讓金剛的修補武器有存在感。保留我方每回合 EN +15。

第一版也不做可破壞城門、獨立砲台、熔岩擴散或全局壓力計。這些機制會增加物件生命值、選取、尋路、戰鬥演出與狀態管理成本。

## 1.3 我方初始配置

| 單位 | 座標 | HP | EN 上限 | MOV |
|---|---|---:|---:|---:|
| 疾風・影刃 | `(8,0)` | 6,200 | 110 | 5 |
| 蒼穹零式 | `(9,1)` | 6,800 | 沿用現值 | 沿用現值 |
| 斷嶽 | `(8,3)` | 8,500 | 100 | 4 |
| 鐵壁・金剛 | `(9,4)` | 10,200 | 160 | 3 |

## 1.4 敵方編制

只新增一種廉價變體「赫鴉・改（砲擊型）」，重用現有 SD、肖像、受擊動畫與攻擊影片。

| 單位 | 數量 | 座標 | HP | MOV |
|---|---:|---|---:|---:|
| 赫鴉・改 | 3 | `(3,1)` `(5,2)` `(5,4)` | 4,600 | 3 |
| 赫鴉・改（隊長） | 1 | `(2,3)` | 7,800 | 3 |
| 赫鴉・改（砲擊型） | 1 | `(3,5)` | 5,200 | 2 |
| 獄炎霸王・紅蓮 | 1 | `(1,2)` | 14,500 | 3 |

敵軍總 HP 為 **41,300**，相較第 1 話的 28,800 增加約 43%，我方則增加第 4 機，而且本關只要求擊墜 BOSS。

### 敵方武器

| 單位 | 武器 | 射程 | 傷害 | 命中 |
|---|---|---:|---:|---:|
| 一般機 | 光束步槍 | 2–3 | 1,250 | 65% |
| 一般機 | 電漿突擊 | 1 | 1,450 | 70% |
| 隊長 | 強化光束步槍 | 2–3 | 1,550 | 75% |
| 隊長 | 電漿突擊 | 1 | 1,750 | 75% |
| 砲擊型 | 熔核榴彈砲 | 3–5 | 1,800 | 70% |
| 砲擊型 | 自衛機槍 | 1–2 | 800 | 65% |
| 紅蓮 | 紅蓮熔岩砲 | 2–5 | 2,600 | 80% |
| 紅蓮 | 獄炎霸王斧 | 1 | 3,200 | 85% |

砲擊型使用黃銅色／橘黃色 tint，棋盤名稱旁加 `砲` 字標記。

AI 優先維持距離 3–5，能開砲就原地開砲。被貼身後先嘗試後退，無法後退才使用機槍。

這一台敵機就足以讓玩家考慮派影刃深入敵陣。

---

# 2. ROLE DIFFERENTIATION & SYNERGY — 四機定位與連携

我會為每台機體增加**一個核心被動能力**。不增加技能選單，所有效果直接作用於現有移動、攻擊與預覽流程。

| 機體 | 定位 | 固有能力 | 玩家需要思考的事 |
|---|---|---|---|
| 斷嶽 | 爆發處決 | 一刀兩斷 | 何時投入必殺技 |
| 蒼穹零式 | 遠距破甲 | 精密鎖定 | 先攻擊哪個目標 |
| 鐵壁・金剛 | 坦克／修補 | 鐵壁陣線 | 如何保護隊友 |
| 疾風・影刃 | 高機動切入 | 殘影脫離 | 攻擊後撤往哪裡 |

## 2.1 斷嶽 — 一刀兩斷

**當目標 HP ≤ 50% 時，近戰武器傷害 +25%。**

適用：

- 疾風突進斬
- 鋼魂斷嶽斬

不適用月牙真空刃。

| 武器 | 原傷害 | 發動後 |
|---|---:|---:|
| 疾風突進斬 | 2,100 | 2,625 |
| 鋼魂斷嶽斬 | 4,800 | 6,000 |

判定使用攻擊前的目標 HP。

UI：

```text
【必殺】鋼魂斷嶽斬
命中 95%   傷害 6000
⚔ 一刀兩斷 +25%
```

這會讓斷嶽自然成為收尾角色，也讓玩家願意保留 EN。

## 2.2 蒼穹零式 — 精密鎖定

**高能狙擊光束命中後，目標獲得「破甲」狀態。**

- 持續至當前我方回合結束。
- 後續受到的武器傷害 +20%。
- 被攻擊時 Guard 機率 −20 個百分點，最低 0%。
- 不疊加。
- 造成破甲的狙擊本身不享受此次效果。
- 命中但被 Guard 仍然施加破甲。
- 微型飛彈不施加破甲。

UI：

```text
紅蓮    HP 9450 / 14500
[破甲▼]
```

預覽顯示：

```text
命中後：破甲（本回合）
```

蒼穹因此有明確的先手價值。

## 2.3 鐵壁・金剛 — 鐵壁陣線

保留金剛原有的 50% Guard 機率。

新增：

**與金剛正交相鄰的我方單位，受到武器傷害 −25%。**

- 距離恰好為 1。
- 不適用金剛自身。
- 不減免熔岩、噴口固定傷害。
- 適用紅蓮的範圍武器。
- 金剛擊墜後立即失效。
- 不消耗 EN、不消耗行動。

```text
        [保]
    [保][金][保]
        [保]
```

UI：

- 選取金剛時，四個相鄰格出現淡藍色盾牌輪廓。
- 受到保護的機體 HP 條旁出現小盾牌。
- 敵方攻擊預覽顯示 `鐵壁陣線 −25%`。

這比真正的援護防禦更容易接進目前的架構，因為不需要替換影片中的受擊機體。

修補奈米光束維持回復 3,000 HP、EN 25，並限制不能超過最大 HP。

## 2.4 疾風・影刃 — 殘影脫離

### 基礎數值

| 屬性 | 數值 |
|---|---:|
| HP | 6,200 |
| EN | 110 |
| MOV | 5 |
| 固有迴避 | 敵方命中 −20 個百分點 |
| Guard | 10% |

### 武器

| 武器 | 射程 | 傷害 | EN | 命中 |
|---|---:|---:|---:|---:|
| 幻影雙刃斬 | 1–2 | 2,250 | 15 | 90% |
| 電磁手裏劍連射 | 2–4 | 1,650 | 10 | 85% |

### 固有能力

**使用幻影雙刃斬後，可額外移動 2 點移動力。**

- 攻擊未命中仍可移動。
- 不可再次攻擊、修補或使用精神。
- 正常計算地形移動消耗。
- 不可穿越敵機。
- 原地點擊即可結束。
- 擊墜最後勝利目標時，直接進入勝利結算。

新增一個棋盤模式即可：

```ts
type BoardMode =
  | ExistingBoardMode
  | 'postMove';
```

流程：

```text
攻擊
 ↓
BattleDirector 播放完畢
 ↓
殘影脫離：可移動 2 格
 ↓
玩家選格／原地結束
 ↓
行動完畢
```

直接重用既有移動格高亮與尋路。

影刃會成為最適合處理砲擊型、迴避火山噴發、引誘紅蓮移動的角色。

## 2.5 統一傷害計算

建議將所有傷害效果集中到同一個純函式，戰鬥預覽與實際結算共用。

```ts
function calculateDamage(ctx: DamageContext): number {
  let damage = ctx.weapon.dmg;

  // 攻擊方
  if (ctx.execution) damage *= 1.25;
  if (ctx.enraged) damage *= 1.20;
  if (ctx.enemyAura) damage *= 1.10;

  // 目標狀態
  if (ctx.armorBroken) damage *= 1.20;

  // 地形與防禦
  damage *= ctx.terrainMultiplier;

  if (ctx.bastionCover) damage *= 0.75;
  if (ctx.ironWall) damage *= 0.50;
  if (ctx.guarded) damage *= ctx.guardMultiplier;

  return Math.floor(damage);
}
```

沿用目前 Guard 減傷倍率，無須為第 2 話重新定義。

命中率統一限制在 10%～100%：

```ts
const hit = clamp(
  weapon.hit
  + attackerHitBonus
  - targetEvade
  - terrainEvade,
  10,
  100
);
```

精神指令「必中」在最後直接覆寫為 100%。

### 推薦的 BOSS 連携

假設紅蓮已離開核心、沒有 Guard，且所有攻擊命中：

| 順序 | 行動 | 傷害 | 紅蓮剩餘 HP |
|---|---|---:|---:|
| 1 | 蒼穹狙擊，施加破甲 | 2,350 | 12,150 |
| 2 | 金剛磁軌轟擊 | 2,700 | 9,450 |
| 3 | 影刃雙刃斬 | 2,700 | 6,750 |
| 4 | 斷嶽必殺＋處決＋破甲 | 7,200 | 0 |

這就是我希望保留的機戰式爽感：**完美站位、正確出手順序與資源管理，可以一回合擊墜 BOSS。**

前提是四機全部到位，而且沒有被雜兵、地形或預警攻擊打亂。

---

# 3. BOSS 獄炎霸王・紅蓮 — 關底高潮設計

## 3.1 基礎設定

| 屬性 | Phase 1 | Phase 2 |
|---|---:|---:|
| HP | 14,500 | 低於 7,250 時進入 |
| MOV | 3 | 4 |
| 武器傷害 | 100% | 120% |
| Guard | 20% | 20% |
| 熔岩免疫 | 有 | 有 |
| 要塞核心減傷 | 20% | 失效 |
| 敵軍光環 | 有 | 消失 |
| 行動次數 | 1 | 1 |

**不回血、不鎖血、不增加第二次行動。**

玩家如果以高傷害必殺技直接從 50% 以上擊墜紅蓮，就允許跳過覺醒演出。

## 3.2 Phase 1 — 霸王的威壓

### 被動光環「霸王指揮」

距離紅蓮 2 格以內的其他敵軍：

- 武器傷害 +10%。
- 命中率 +10 個百分點。
- 不影響紅蓮自己。

選取紅蓮時顯示淡紅色範圍，受益敵軍顯示小型 `↑` 圖示。

### 行動 AI

前兩回合紅蓮以守衛核心為主。

| 條件 | 行動 |
|---|---|
| 相鄰有我機 | 使用霸王斧 |
| 射程 2–5 內有我機 | 原地使用熔岩砲 |
| TURN 1–2 無可攻擊目標 | 原地待機 |
| TURN 3 起無可攻擊目標 | 離開核心，追擊最近我機 |

這會產生一個可利用的決策：玩家可以早期闖入核心區，也可以清除雜兵後等待紅蓮走出防禦地形。

## 3.3 Phase 2 — 獄炎解放

觸發條件：

```ts
boss.hp > 0 &&
boss.hp * 2 < boss.maxHp &&
!boss.enraged
```

在造成傷害的戰鬥演出結束後立即觸發。

演出順序：

1. 棋盤停止操作。
2. BOSS SD 紅光爆發，約 300ms。
3. 紅蓮將軍肖像橫幅。
4. 播放約 2.5 秒覺醒片段。
5. 顯示 `獄炎解放`。
6. 更新數值及危險範圍。
7. 返回原本的行動流程。

覺醒後：

- 紅蓮熔岩砲傷害 `2600 → 3120`。
- 獄炎霸王斧傷害 `3200 → 3840`。
- MOV `3 → 4`。
- 要塞核心停止提供減傷。
- 霸王指揮消失。
- 開始使用預警範圍攻擊。

## 3.4 預警攻擊「終焉・紅蓮滅界砲」

這是本關最值得製作的 BOSS 機制。

### 攻擊規則

| 項目 | 設定 |
|---|---|
| 範圍 | 指定格為中心的十字形 5 格 |
| 指定距離 | 距離紅蓮 1–6 格 |
| 傷害 | 每機 3,600 固定基礎武器傷害 |
| 命中 | 100% |
| Guard | 可以 |
| 鐵壁陣線 | 可以減傷 |
| 地形減傷 | 可以 |
| 額外覺醒倍率 | 不套用 |
| 友軍傷害 | 無 |
| 是否消耗行動 | 是 |

```text
        [!]
    [!][×][!]
        [!]
```

### 時間軸

假設玩家在 TURN 3 將紅蓮打入第二階段。

```text
TURN 3 我方
    紅蓮覺醒

TURN 3 敵方
    紅蓮蓄力，標記危險區
    此次不造成傷害

TURN 4 我方
    玩家有完整一回合撤離或擊墜 BOSS

TURN 4 敵方
    紅蓮向原本標記的位置開砲
    消耗本次行動

TURN 5 敵方
    使用一般攻擊

TURN 6 敵方
    再次蓄力

TURN 7 敵方
    再次開砲
```

最重要的公平性規則：

- 標記後不追蹤目標。
- 蓄力與開砲時紅蓮不移動。
- 危險區內已經沒有我機，仍然向空地開砲。
- 紅蓮被擊墜，立即取消蓄力。
- 玩家一定擁有完整一個我方回合反應。

### 選擇目標

搜尋射程內的所有中心格：

```ts
score =
  affectedAllies.length * 100
  + affectedAllies.reduce(
      (sum, unit) => sum + (1 - unit.hp / unit.maxHp) * 20,
      0
    );
```

優先轟擊最多我機，其次選受損較重的目標群。同分依中心格距離與座標固定排序，避免 AI 行為難以重現。

找不到任何可命中我機的範圍時，改為正常追擊。

### UI

```text
⚠ 紅蓮滅界砲
下次敵方回合發射
威力 3600
```

- 危險格使用紅色斜線與亮白框。
- 熔岩噴口使用橙色裂紋。
- 危險格始終顯示，移動預覽不能蓋掉警告。
- 危險區內我機頭頂顯示 `!`。

### 演出成本

不需要新增五組受擊影片。

使用紅蓮熔岩砲的攻擊片段一次，接棋盤範圍爆炸與各機獨立傷害數字。

若命中多台，也只播放一次主要戰鬥演出。

## 3.5 霸王斧的 Cleave

讓紅蓮的近戰也能懲罰過度集中。

- 主目標必須與紅蓮相鄰。
- 主目標受到完整傷害。
- 主目標左右兩側各一格受到 50% 傷害。
- 各格獨立進行命中與 Guard 判定。
- 不傷害敵軍自身。
- 只為主目標播放完整戰鬥影片。

例如紅蓮面朝右方攻擊：

```text
    .  [副]  .
   [王][主]  .
    .  [副]  .
```

Phase 1 主目標 3,200、副目標 1,600。

Phase 2 主目標 3,840、副目標 1,920。

### 武器選擇 AI

優先順序：

1. 有待發射的滅界砲，立即發射。
2. 符合蓄力週期且存在目標，開始蓄力。
3. 霸王斧可命中兩機以上，優先使用。
4. 存在可擊墜的目標，選擇擊墜率最高的武器。
5. 相鄰有目標，使用霸王斧。
6. 射程 2–5 有目標，使用熔岩砲。
7. 移動至可攻擊位置，重新評估。
8. 無法攻擊則向最近我機接近。

Phase 1 前兩回合的守衛限制優先於第 7、8 項。

## 3.6 日文語音與繁中字幕

直接沿用目前的 pilot cut-in strip 與語音播放架構。

### 開戰

**紅蓮將軍**

> よくぞここまで来た！　この紅蓮の炎に焼かれるがいい！

「竟能闖到這裡！就讓你們葬身於紅蓮之炎吧！」

**凱**

> その炎ごと、俺が叩き斬ってやる！

「連同你的烈焰，我都要一刀斬斷！」

### 影刃初登場

**蓮**

> 正面は任せた。俺は影から仕留める。

「正面交給你們。我會從暗處解決他們。」

### 進入 Phase 2

**紅蓮將軍**

> ぬううっ……！　ならば見せてやろう。獄炎の真の力を！

「唔……！那就讓你們見識獄炎真正的力量！」

### 霸王斧

**紅蓮將軍**

> 砕け散れぇっ！　獄炎覇王斧！

「粉身碎骨吧！獄炎霸王斧！」

### 滅界砲蓄力

**紅蓮將軍**

> 逃げ場などない！　すべてを灰にしてくれる！

「你們已無處可逃！一切都將化為灰燼！」

**澪**

> 高エネルギー反応！　射線から離脱して！

「偵測到高能量反應！快脫離射擊範圍！」

### 擊墜

**紅蓮將軍**

> 馬鹿な……この俺が……敗れるというのか……！

「不可能……我竟然……會敗在這裡……！」

如果紅蓮只能錄四條語音，優先保留**開戰、覺醒、霸王斧、擊墜**。蓄力警告可先用字幕及警報音完成。

---

# 4. CAMPAIGN FLOW & REPLAYABILITY — 戰役與重玩設計

## 4.1 關卡流程

```text
主選單
 ├─ 開始戰役
 └─ 關卡選擇
       ↓
第 1 話 太空殖民地
       ↓
戰果報告／評價
       ↓
第 2 話解鎖
       ↓
作戰簡報＋影刃加入
       ↓
第 2 話 赤紅熔岩要塞
       ↓
戰果報告／評價
       ↓
關卡選擇／再次挑戰
```

### 第 1 話通關獎勵

- 解鎖第 2 話。
- 疾風・影刃加入第 2 話編制。
- 記錄最高評價及最少回合。
- 解鎖第 1 話重玩。

### 第 2 話通關獎勵

- 解鎖紅蓮將軍戰鬥演出鑑賞，可列為後續功能。
- 解鎖通關紀念插圖。
- 雙關 S Rank 顯示稱號 `鋼魂王牌`。

現階段不加入金錢、改造點數與永久數值成長。只有兩關時，永久成長容易讓重玩評價失去一致性。

## 4.2 HP／EN 是否繼承？

**每關出擊時 HP、EN、SP 全滿，所有狀態重置。**

原因：

- Stage Select 與戰役模式使用相同平衡。
- 第 1 話表現較差的玩家不會卡在第 2 話。
- 玩家可以放心使用必殺技。
- 無須儲存整份棋盤狀態。

第 1 話仍使用原本三機編制。影刃只在第 2 話加入，保留第一關的原始教學節奏。

## 4.3 作戰簡報

使用一張大圖、肖像與現有字框即可。

```text
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 第 02 話
 赤紅熔岩要塞・火星軌域
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 [火星熔岩要塞主視覺]

 蓮：
 「敵方砲台的死角，我已經找到了。
   你們吸引火力，我從側翼切入。」

 勝利條件  擊墜獄炎霸王・紅蓮
 敗北條件  我方全滅／超過 8 回合
 地形情報  熔岩噴口每 2 回合噴發

 NEW ALLY    疾風・影刃

            [開始作戰]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

首次進入播放簡報；重玩提供直接出擊。

## 4.4 Stage Select

```text
┌────────────────────────────────┐
│          關 卡 選 擇             │
│                                │
│ [太空殖民地縮圖]                 │
│ 01  太空殖民地        CLEAR  A   │
│     最佳紀錄  5 TURN             │
│                                │
│ [熔岩要塞縮圖]                   │
│ 02  赤紅熔岩要塞       CLEAR  S   │
│     最佳紀錄  4 TURN             │
│                                │
│        [返回]       [出擊]       │
└────────────────────────────────┘
```

未解鎖時使用暗化縮圖、鎖頭及 `完成第 1 話後解鎖`。

### Rank

| 關卡 | S | A | B |
|---|---:|---:|---:|
| 第 1 話 | ≤4 回合 | 5–6 回合 | ≥7 回合 |
| 第 2 話 | ≤4 回合 | 5–6 回合 | 7–8 回合 |

第 1 話維持原本無回合限制。

評價只計算回合數，先不加入擊墜數、剩餘 HP、最高傷害等額外權重。

這些數字是首版平衡目標，尚需以實際命中率、Guard 倍率及玩家操作進行驗證。

---

## 4.5 最值得立即加入的三個機戰系統

### 第一名：精神指令 SP

這是最能提升機戰感的功能，也能解決關鍵必殺技 Miss 所造成的挫折。

每位駕駛：

- 初始 SP 40。
- 每關重置。
- 不自然回復。
- 每人只有兩個精神。
- 使用不消耗行動。
- 每個精神每回合限用一次。
- 在既有移動後指令選單使用。

| 精神 | SP | 效果 | 時效 |
|---|---:|---|---|
| 必中 | 20 | 攻擊命中率 100% | 下一次攻擊，最晚本回合結束 |
| 集中 | 15 | 命中 +20、敵方命中 −20 個百分點 | 至下次我方回合開始 |
| 鐵壁 | 20 | 受到武器傷害 −50% | 至下次我方回合開始 |
| 根性 | 20 | 回復自身最大 HP 的 30% | 立即 |
| 加速 | 10 | MOV +2 | 本次移動 |

駕駛配置：

| 駕駛 | 精神 1 | 精神 2 |
|---|---|---|
| 凱 | 必中 | 根性 |
| 澪 | 必中 | 集中 |
| 巴隆 | 鐵壁 | 根性 |
| 蓮 | 加速 | 集中 |

注意「加速」需要在移動前使用。因此選取機體時，在既有移動介面旁增加一個小型精神按鈕，移動後則停用加速。

```text
┌──────────────┐
│ 凱    SP 40   │
├──────────────┤
│ 攻擊          │
│ 精神          │
│ 待機          │
└──────────────┘
```

點選精神：

```text
┌─────────────────┐
│ 必中      SP 20  │
│ 根性      SP 20  │
└─────────────────┘
```

第一版不加入熱血、魂、再動。

尤其斷嶽已有破甲與處決連携，再加入兩倍傷害會令 14,500 HP 的紅蓮過於脆弱。

### 第二名：戰果評價

只需讀取現有回合數、通關狀態與 `localStorage`。

```text
MISSION COMPLETE

戰鬥回合       04
擊墜敵機       04 / 06
我方生還       04 / 04

        RANK S
     新紀錄！
```

擊墜數與生還數只作展示，不影響 Rank。

### 第三名：BOSS 覺醒＋危險格預警

這套系統可以在未來重用：

- 軌道衛星砲。
- 巨型機體踩踏。
- 自爆敵機。
- 倒數崩塌區域。
- 戰艦主砲。

因此值得抽象成通用的 `PendingAttack`。

我會將反擊、援護攻擊、氣力、機體改造、地形適性 S/A/B/C 全部留到第 3 話之後。

---

## 4.6 最小 TypeScript 架構

**不要繼續把關卡資料與新規則全部塞進 `TacticsBoard.ts`。**

讓 Board 維持輸入、渲染、流程控制。新增小型純資料與規則模組。

```text
src/tactics/
├── TacticsBoard.ts       既有棋盤與流程
├── StageDefs.ts          關卡、地形、出生點
├── CombatRules.ts        傷害、命中、被動
├── BossRules.ts          覺醒、蓄力、範圍攻擊
└── Campaign.ts           解鎖、紀錄、評價
```

精神指令第一版可放在 `CombatRules.ts`，有需要再拆分。

### 核心資料型別

```ts
type StageId = 1 | 2;

type Point = {
  x: number;
  y: number;
};

type Terrain =
  | 'plain'
  | 'asteroid'
  | 'relay'
  | 'ridge'
  | 'lava'
  | 'vent'
  | 'fortress';

type Objective =
  | { kind: 'annihilate' }
  | { kind: 'defeatBoss'; bossId: string };

type UnitSpawn = {
  id: string;
  template: string;
  team: 'player' | 'enemy';
  x: number;
  y: number;
  hp?: number;
};

interface StageDef {
  id: StageId;
  title: string;

  map: {
    width: number;
    height: number;
    background: string;
  };

  terrain: readonly string[];
  units: readonly UnitSpawn[];
  objective: Objective;
  turnLimit?: number;

  rank: {
    s: number;
    a: number;
  };
}
```

### Stage 2 定義

```ts
export const STAGE_2: StageDef = {
  id: 2,
  title: '赤紅熔岩要塞・火星軌域',

  map: {
    width: 10,
    height: 6,
    background: 'bg_tactics_volcano.jpg',
  },

  terrain: [
    '...R..V...',
    '....V.R...',
    '.F.L......',
    '...L.V.R..',
    '..R.......',
    '....V.R...',
  ],

  units: [
    { id: 'n', template: 'shadow', team: 'player', x: 8, y: 0 },
    { id: 's', template: 'azure', team: 'player', x: 9, y: 1 },
    { id: 'd', template: 'danyue', team: 'player', x: 8, y: 3 },
    { id: 'k', template: 'bastion', team: 'player', x: 9, y: 4 },

    { id: 'e1', template: 'raven', team: 'enemy', x: 3, y: 1 },
    { id: 'e2', template: 'raven', team: 'enemy', x: 5, y: 2 },
    { id: 'e3', template: 'raven', team: 'enemy', x: 5, y: 4 },
    { id: 'c', template: 'ravenCaptain', team: 'enemy', x: 2, y: 3 },
    { id: 't', template: 'ravenArtillery', team: 'enemy', x: 3, y: 5 },
    { id: 'guren', template: 'guren', team: 'enemy', x: 1, y: 2 },
  ],

  objective: {
    kind: 'defeatBoss',
    bossId: 'guren',
  },

  turnLimit: 8,

  rank: {
    s: 4,
    a: 6,
  },
};
```

關卡載入時驗證每列長度、出生點重疊、座標越界與 BOSS ID，避免資料錯誤直到戰鬥中才爆出來。

### 運行狀態

```ts
type SpiritId =
  | 'sureHit'
  | 'focus'
  | 'ironWall'
  | 'guts'
  | 'accelerate';

interface UnitState {
  sp: number;
  armorBroken: boolean;
  sureHit: boolean;
  focus: boolean;
  ironWall: boolean;
  accelerated: boolean;
  usedSpirits: SpiritId[];
}

interface PendingAttack {
  ownerId: string;
  kind: 'gurenCannon';
  tiles: Point[];
  damage: number;
  fireTurn: number;
}

interface BossState {
  enraged: boolean;
  pending?: PendingAttack;
  nextChargeTurn: number;
}
```

可先用 `Map<string, UnitState>` 儲存額外狀態，降低改動既有 `Unit` 與 `BattleDirector` 介面的成本。

```ts
private unitStates = new Map<string, UnitState>();
private bossStates = new Map<string, BossState>();
```

每次載入關卡都建立全新的 Unit 與狀態物件，避免污染共用的 template。

### Campaign 存檔

```ts
type Rank = 'S' | 'A' | 'B';

interface StageRecord {
  cleared: boolean;
  bestTurns: number;
  bestRank: Rank;
}

interface CampaignSave {
  version: 1;
  unlockedStage: StageId;
  records: Partial<Record<StageId, StageRecord>>;
}
```

```ts
const SAVE_KEY = 'steelSoul.campaign.v1';

function getRank(stage: StageDef, turn: number): Rank {
  if (turn <= stage.rank.s) return 'S';
  if (turn <= stage.rank.a) return 'A';
  return 'B';
}
```

`localStorage` 讀寫包 `try/catch`，讀取失敗時使用記憶體紀錄，避免存檔問題阻止遊戲出擊。

## 4.7 TacticsBoard 掛接位置

以下函式名稱為建議名稱，實際對應現有流程即可。

| 現有流程位置 | 新增處理 |
|---|---|
| 初始化棋盤 | `loadStage(stageId)` |
| 建立單位 | 從 `StageDef.units` 實例化 |
| 計算移動格 | 加入 `terrainMoveCost()` |
| 選取機體 | 顯示精神按鈕、光環範圍 |
| 移動後指令 | 加入精神選單 |
| 攻擊預覽 | 共用 `calculateDamage()` 與 `calculateHit()` |
| 戰鬥結算 | 施加破甲、檢查勝敗、判斷覺醒 |
| 戰鬥演出完成 | 覺醒演出、影刃再移動 |
| 我方回合開始 | EN 回復、清除限時精神 |
| 我方回合結束 | 清除破甲、結算我方熔岩傷害 |
| 敵方 AI | 紅蓮及砲擊型特殊分支 |
| 敵方回合結束 | 敵方熔岩、噴口、勝敗、回合上限 |
| 棋盤渲染 | 地形 overlay、危險格、狀態圖示 |

### 非常重要：勝敗結算順序

```ts
function checkResult(
  stage: StageDef,
  units: Unit[],
  turn: number,
  roundEnded: boolean
): 'win' | 'lose' | null {
  const alive = units.filter(u => u.hp > 0);

  if (!alive.some(u => u.team === 'player')) {
    return 'lose';
  }

  const objective = stage.objective;

  if (objective.kind === 'defeatBoss') {
    if (!alive.some(u => u.id === objective.bossId)) {
      return 'win';
    }
  } else if (!alive.some(u => u.team === 'enemy')) {
    return 'win';
  }

  if (
    roundEnded &&
    stage.turnLimit !== undefined &&
    turn >= stage.turnLimit
  ) {
    return 'lose';
  }

  return null;
}
```

這裡假設既有 Unit 可取得 `id`、`team`，若目前名稱不同，使用小型 adapter。

第 8 回合仍然可以正常攻擊並獲勝。每次傷害批次結算後檢查勝敗，確保已擊墜紅蓮時不會繼續播放敵方行動。

### 預估工程量

| 模組 | 估計新增行數 |
|---|---:|
| StageDefs | 100–150 |
| Campaign | 60–100 |
| CombatRules | 120–180 |
| BossRules | 120–180 |
| TacticsBoard 掛接及 UI | 180–300 |
| 合計 | 約 580–910 |

此為依照 brief 推估的核心規則與簡易 UI 工程量。若目前棋盤將非同步影片播放、傷害結算與回合切換緊密綁定，實際改動可能更大。

單次開發 session 建議先完成關卡資料化、地形、四機被動、紅蓮覺醒與戰役存檔，再加入精神指令。

---

# 5. EXTRA ART RECOMMENDATIONS — 最值得追加的五組素材

我會將生成額度優先投入可以反覆顯示、能明顯改善戰場辨識度與 BOSS 演出的素材。

以下 prompt 可直接供 Grok Imagine 使用。涉及既有機體的素材，請同時附上對應機體或駕駛的 reference image，維持設計一致。

## TOP 1 — 紅蓮 Phase 2 覺醒影片

**檔名：** `guren_awakening.mp4`

- 16:9，6 秒。
- 實際遊戲取其中約 2.5～3 秒。
- 使用現有紅蓮機體圖作為參考。
- 可兼用於 PV、關卡宣傳與 BOSS 相遇演出。

```text
Create a cinematic 6-second Japanese super robot anime
awakening sequence using the attached original crimson
warlord mecha as the exact character design reference.

A massive crimson armored super robot stands inside a
volcanic orbital fortress above Mars. Its dark red armor
is cracked with glowing orange molten energy. The camera
starts low and slowly pushes toward its chest.

At second 1, the reactor core ignites.
At second 2, the eyes flare brilliant gold.
At second 3, angular armor plates separate slightly and
blazing energy erupts from the shoulders and back.
At second 4, the robot raises its enormous battle axe.
At second 5, a circular shockwave expands outward with
sparks, red lightning and flying volcanic debris.
End on a powerful symmetrical hero shot.

Premium hand-drawn Japanese mecha anime, sharp cel
shading, detailed mechanical linework, dramatic impact
frames, intense red and gold lighting, cinematic camera
movement, coherent solid mechanical anatomy.

Preserve the original helmet, silhouette, armor colors,
weapon and proportions throughout the entire shot.
No redesign, no extra limbs, no pilot, no text,
no subtitles, no logos, no watermark.
16:9 widescreen.
```

覺醒只需一次，但它決定紅蓮是否具有真正的關底 BOSS 記憶點。

## TOP 2 — 火山戰場地形 Overlay 素材組

**檔名：**

```text
tile_volcanic_ridge.png
tile_lava.png
tile_vent_idle.png
tile_vent_active.png
tile_fortress_core.png
```

這組素材會比再生成一張背景圖更直接改善實際遊玩品質。

每種地形分別生成一張，使用以下共用 prompt，替換 `[TILE DESCRIPTION]`。

```text
Create one isolated isometric tactical strategy game
terrain tile for an original Japanese anime mecha RPG.

A perfect 2:1 isometric diamond footprint, viewed from
the same fixed elevated camera angle as a classic
isometric tactical battle board. The entire tile is
visible and centered with generous transparent padding.

[TILE DESCRIPTION]

The tile belongs to a volcanic military fortress in
Mars orbit. Dark gunmetal industrial flooring, angular
panel lines, worn mechanical details, anime cel-shaded
surfaces, strong readable silhouette, crisp small-scale
game asset design.

The upper surface must fit cleanly into a single
diamond-shaped grid cell. Keep the center readable
when a small super-deformed robot stands on it.
Keep all decorative objects low in height.

Transparent background, isolated game asset, no
surrounding landscape, no characters, no robots,
no UI, no text, no labels, no watermark.
```

替換內容：

| 素材 | `[TILE DESCRIPTION]` |
|---|---|
| 岩脊 | `Low jagged basalt barricades along the rear edges, dark charcoal volcanic rock with subtle ember cracks.` |
| 熔岩 | `A broken metal platform partially flooded with glowing molten orange lava and dark floating basalt fragments.` |
| 噴口待機 | `A circular industrial geothermal exhaust vent with dark metal grating and faint red glowing cracks beneath it.` |
| 噴口啟動 | `An overheating circular geothermal exhaust vent with brilliant orange light, upward sparks and dangerous white-hot cracks.` |
| 要塞核心 | `An armored command platform with a glowing crimson circular reactor emblem, heavy gold-trimmed industrial plating.` |

建議實作時用 Canvas 菱形 clipping 統一底面，避免生成圖的菱形比例稍有偏差而破壞格線。

## TOP 3 — 第 2 話作戰簡報主視覺

**檔名：** `briefing_stage02.jpg`

這張圖同時用於關卡選擇縮圖、任務簡報及載入畫面。

```text
A cinematic establishing illustration for an original
Japanese tactical super robot anime game.

An enormous volcanic military fortress suspended in
orbit above Mars. The fortress is constructed from
black steel, angular armored platforms, massive
industrial bridges and towering crimson defense
structures. Rivers of molten orange industrial plasma
flow through exposed channels across its surface.

The gigantic curved red planet Mars fills the distant
background, with a thin glowing atmospheric rim,
scattered stars and distant orbital debris.

A tiny formation of four heroic mecha approaches from
the right foreground, emphasizing the overwhelming
scale of the fortress.

Strong diagonal composition, deep space blacks,
volcanic reds, orange illumination, cool cyan engine
trails, premium Japanese mecha anime key visual,
intricate mechanical detail, dramatic hand-painted
background art, crisp cel-shaded silhouettes.

Place the main fortress in the upper right two-thirds.
Keep the lower left relatively dark and uncluttered
for a mission briefing text overlay.

No typography, no title, no UI, no watermark.
16:9 widescreen, high resolution.
```

## TOP 4 — 影刃專屬登場／殘影影片

**檔名：** `shadow_afterimage.mp4`

影刃是第二關的玩家側主角，值得擁有一個有別於普通攻擊的招牌演出。

```text
Create a 6-second high-energy Japanese ninja mecha
anime sequence using the attached original cyan ninja
robot as the exact design reference.

A sleek agile cyan and dark navy armored ninja robot
stands on a volcanic orbital fortress battlefield.

At second 1, it crouches and draws two short energy
blades. At second 2, it launches forward with an
explosive burst of cyan thruster light. At second 3,
three translucent cyan afterimages appear along its
movement path, showing a sequence of rapid physical
dashes. At second 4, the real robot reappears behind
the camera in a precise low sliding landing. At second
5, it rises into a confident dual-blade combat stance.

Dynamic speed lines, elegant sword choreography,
sharp silhouette, cyan light trails against deep red
volcanic scenery, expressive hand-drawn Japanese
mecha animation, detailed mechanical joints,
high-quality cel shading.

Preserve the exact helmet, armor geometry, cyan color
scheme and proportions of the attached robot.
The afterimages are transparent energy echoes.
Maintain one physically consistent main robot.

No enemies, no text, no subtitles, no logos,
no watermark. 16:9 widescreen.
```

使用時機：

- 第 2 話首次登場。
- 首次發動殘影脫離。
- 往後直接用棋盤殘影特效，避免每次再移動都播放影片。

## TOP 5 — 四機通關勝利主視覺

**檔名：** `victory_squad_stage02.jpg`

```text
Create a premium Japanese super robot anime victory
key visual using the four attached original robot
design references.

Four distinct heroic mecha stand together on a damaged
orbital fortress platform above Mars after winning
a difficult battle.

Front center: the powerful greatsword-wielding hero
robot, its enormous sword resting on its shoulder.

Left rear: the elegant long-range sniper robot holding
its precision beam rifle.

Right rear: the massive heavily armored defensive
robot with twin rail cannons.

Front right: the sleek cyan ninja robot crouching
with two blades and fading cyan afterimages.

All four robots must retain their individual armor
designs, colors, weapons and iconic silhouettes from
the reference images. Show all four clearly without
merging their bodies or weapons.

The volcanic fortress burns in the distance, small
embers float through the air, and golden sunlight
rises over the red curve of Mars.

Triumphant yet battle-worn atmosphere, cinematic
Japanese mecha anime ending illustration, rich cel
shading, expressive mechanical poses, strong rim
lighting and detailed painted backgrounds.

Compose the four robots primarily in the right
two-thirds of the image, leaving the left third dark
and visually simple for a mission results panel.

No text, no rank letters, no UI, no logos,
no watermark. 16:9 widescreen.
```

`MISSION COMPLETE`、Rank S、回合數及金色粒子全部使用 Canvas 繪製，讓同一張圖適用所有評價。

### 額外素材優先順序總表

| 優先 | 素材 | 視覺提升 | 整合成本 |
|---|---|---|---|
| 1 | 紅蓮覺醒影片 | 極高 | 低 |
| 2 | 地形 Overlay 組 | 極高 | 中 |
| 3 | 關卡簡報圖 | 高 | 極低 |
| 4 | 影刃殘影影片 | 高 | 低 |
| 5 | 四機勝利圖 | 高 | 極低 |

如果生成額度仍然很多，下一批才做每位駕駛的普通、憤怒、受傷三種表情差分。這些素材可以直接提升既有 pilot cut-in strip 的表現力。

---

# 6. RISKS — 最可能出問題的三件事

## 風險一：紅蓮太容易被秒殺，或玩家根本打不進去

目前四機理想連携可打出約 14,950 傷害，已經超過紅蓮總 HP。

另一方面，若紅蓮一直待在核心、頻繁 Guard，且斷嶽必殺技 Miss，戰鬥可能拖很久。

### 修正方式

先固定紅蓮 HP 14,500，測試後優先調整以下參數：

| 測試結果 | 調整 |
|---|---|
| 多數玩家 TURN 3 就斬首 | 紅蓮 HP 提至 16,500 |
| 多數玩家完全看不到 Phase 2 | 覺醒門檻改為低於 60% |
| 多數玩家 TURN 7 仍無法接近 | 砲擊型 HP 降至 4,400 |
| 玩家過度依賴運氣 | 紅蓮 Guard 降至 10% |
| 紅蓮始終站在核心 | TURN 3 強制解除守衛 AI，有合法前進位置時離開核心 |
| S Rank 過度困難 | S 門檻放寬至 5 回合 |

每輪測試只調整一個主要參數。

不建議使用強制鎖血來保障覺醒影片播放。成功設計出一擊斬殺的玩家應獲得完整回報。

## 風險二：地形、預警、光環與狀態資訊互相遮擋

10×6 的地圖只有 60 格，已有六台敵機、四台我機。加入地形與範圍提示後很容易變成一片彩色。

### 修正方式

限制常駐資訊：

| 資訊 | 顯示方式 |
|---|---|
| 移動範圍 | 半透明藍色 |
| 攻擊範圍 | 半透明紅色 |
| BOSS 預警 | 紅色斜線＋白框，永遠置頂 |
| 火山噴發 | 橙色發光裂縫 |
| 友方保護 | 小盾牌圖示 |
| 破甲 | 小型向下箭頭 |
| 敵方光環 | 選取紅蓮時才顯示完整範圍 |
| 地形數值 | Hover 或點選格子時顯示 |

Canvas 繪製順序：

```text
背景
 → 地形素材
 → 移動／攻擊格
 → 地形警告
 → BOSS 危險格
 → SD 機體
 → HP 條與狀態圖示
 → 游標與操作 UI
```

不要為每台機體常駐五個 Buff 圖示。一般情況最多顯示兩個重要狀態，其餘放在選取資訊欄。

## 風險三：戰鬥演出時間與非同步流程失控

這是我最擔心的工程風險。

第 2 話有十台機體。假設每回合八次攻擊，每場完整攻防演出耗時六至十二秒，五回合便可能累積 **4～8 分鐘純戰鬥影片**，還沒有計算移動、選單、對話與載入時間。

### 修正方式

增加三段式演出設定：

| 模式 | 規則 |
|---|---|
| 完整 | 沿用現有演出 |
| 精簡 | 我方必殺、BOSS、首次新武器播放完整演出，普通攻擊使用棋盤特效 |
| 快速 | 全部使用約 350–600ms 棋盤戰鬥特效，保留首次覺醒 |

預設推薦「精簡」。

所有模式共用一次傷害計算，演出只讀取已決定的結果。

```ts
const result = resolveCombat(context);

await playCombatPresentation(result, animationMode);

applyCombatResult(result);

const outcome = checkResult(/* ... */);

if (outcome) {
  return finishStage(outcome);
}

await checkBossAwakening();

return continueActionFlow();
```

另外加入三項保護：

- `busy` 或等價狀態鎖，防止影片期間重複操作。
- `stageSessionId`，切換或重開關卡後忽略舊的非同步 callback。
- 影片載入失敗或播放逾時時，回退至棋盤特效，確保行動能正常結束。

範圍攻擊一次計算所有目標，共用一次演出，最後批次套用結果。

---

# TOP 5 ACTIONS TO ADOPT FIRST

依照實際遊玩提升與工程成本排序，我會這樣安排下一次開發。

| 順序 | 行動 | 影響 | 成本 |
|---|---|---|---|
| **1** | 抽出 `StageDef`、Stage Select、通關評價與存檔 | 極高 | 低～中 |
| **2** | 四機固有能力＋共用傷害預覽公式 | 極高 | 低～中 |
| **3** | 紅蓮覺醒、蓄力十字砲、專屬 cut-in | 極高 | 中 |
| **4** | 火山地形、八回合斬首任務、砲擊型敵機 | 高 | 中 |
| **5** | SP 40 的五種精神指令 | 極高 | 中 |

演出精簡與非同步保護則應隨各項功能一起處理，避免最後再重構整條戰鬥流程。

**我最推薦保留下來的第 2 話體驗是這個場面。**

TURN 4，火山噴口即將爆發，紅蓮滅界砲瞄準我方三機。金剛開啟鐵壁掩護隊友，影刃雙刃突擊後殘影撤離，蒼穹以必中狙擊打破紅蓮裝甲，最後由凱發動鋼魂斷嶽斬，在敵方主砲發射前完成擊墜。

這個瞬間同時用到了四台機體的定位、地形、精神、行動順序與 BOSS 預警，而且完全可以建立在你們現有的棋盤與模組化戰鬥影片架構之上。