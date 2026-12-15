# 鋼魂戰線 — 素材量產工單（給 Build大師）

> 任務來源：使用者：「我的意思是要利用build產生大量圖片跟動畫那些素材…我需要多幾名角色跟敵人，可以是怪物」。
> 本文件可以單獨執行：要做哪些角色／敵人、每個要交哪些檔、規格、檔名、可直接貼的提示詞、配音表、製作規則、批次順序與交件方式都在這裡。
> 關卡玩法與數值見 [STAGES_ROADMAP.md](STAGES_ROADMAP.md)；架構與硬性規則見 [../HANDOFF.md](../HANDOFF.md)。
> 本工單**只做素材**，不需要改程式；把素材接進程式是之後的工作（HANDOFF §3「新增一台機體」）。

---

## 0. 一句話總覽

- 新我方：**6 名**＝路線圖既有的 唯／白羽・曙光 ＋ 本工單新增 5 名（含 1 名非人怪物型隊友、1 名女性 AI 駕駛）。
- 新敵方：**27 個設計**（25 種，天樞算 3 個形態）＝路線圖既有的設計 ＋ 本工單新增 15 種。
- 其中**怪物／怪獸／生物機械／龍／蟲群**：14 個設計（含怪物隊友 牙爾加 1 個；敵方 13 種）。
- 頭目級：**10 個設計**（凜冬、紫電、崩山、阿比斯、梅塔特隆、天樞×3、白鯨、母巢）。
- 另有：6 張關卡背景、地圖物件、合體／結局演出、路線圖中「用色調代替」的雜兵改為正式獨立設計。
- 預估成品：**33 張參考主圖、33 張頭像、33 張 SD 去背立繪、66 支攻方片、33 支守方片、6 張背景、約 17 張物件／演出圖（含 3 支演出片）**。

---

## 1. 成品規格（依現有程式碼與素材實測）

| 素材 | 檔名規則 | 規格 | 放置位置 |
|---|---|---|---|
| 駕駛員／頭目頭像 | portrait_<id>_pilot.png（怪物：portrait_<id>.png） | **512×410** PNG，胸像；我方微微朝左、敵方微微朝右；深色駕駛艙背景 | public/grok_assets/ |
| SD 二頭身地圖立繪 | sd_<id>_idle.png | **768×768 透明 PNG**，去背，全身，底部置中留 4% 邊；**我方面向左、敵方面向右** | public/grok_assets/ |
| 攻方固定片 | atk_<id>_<move>.mp4 | **1280×544**、H.264、**yuv420p**、24 fps、**-movflags +faststart**、AAC 128k；片內音效 **−20 dB**；長度 3～6 s | public/grok_assets/ |
| 守方固定片 | def_<id>_hit.mp4 | 同上；長度 4～6 s；前段約 1 s 待機 → 被打 → 約 3.5 s 恢復站姿（要能切出 hit / guard / evade 三個時間窗） | public/grok_assets/ |
| 關卡背景 | bg_tactics_<biome>.jpg | 1600×900 JPG（quality ~84），3/4 俯視，無角色無文字 | public/grok_assets/ |
| 地圖物件 | obj_<name>.png | 512×512 透明 PNG，斜角（isometric）道具 | public/grok_assets/ |
| 參考主圖 | ref_<id>.png | 原始生成圖，保留給一致性比對 | public/assets_src/<id>/ |
| 語音 | <id>_<cue>.mp3 | −16.4 LUFS、44.1 kHz、192 kbps | public/voice/（**由配音大師交件，Build 不做**） |

**朝向規則（最重要）**
- 棋盤：我方出生在右側、SD 立繪**面向左**；敵方在左側、SD 立繪**面向右**。
- 攻方片：我方站在畫面**右半邊、面向左**，往左打，攻擊飛出**左**邊緣；敵方站在**左半邊、面向右**，往右打，飛出**右**邊緣。
- 守方片：我方在右半邊面向左，被**從左邊**打來；敵方在左半邊面向右，被**從右邊**打來。
- 剪輯窗（給接程式的人參考）：攻方片剪「出招 → 招式出畫面」，硬切點 vCut 選動作最高峰或出畫面那一幀；守方 hit 窗從命中前 0.05–0.4 s 起。Build 只要在 manifest 記下建議時間（見 §7）。

**cut-in 背景**：現有攻守片的背景都是「太空＋地球弧線」；新素材沿用同一種背景，讓 N×M 任意組合看起來一致。

**處理流程**
1. 圖生影原始片若是 16:9（1280×720），用 tools/qa/proc_v3.py 的做法裁成 1280×544：ffmpeg -vf "crop=1280:544:0:<y>"，y 取讓角色完整入鏡的值；再 -c:v libx264 -crf 20 -pix_fmt yuv420p -movflags +faststart，音軌增益到平均 −20 dB。
2. SD 立繪去背：tools/qa/sd_v3.py（rembg isnet-general-use → 去雜點 → 縮放置中貼到 768×768）。
3. 頭像：由 1:1 圖裁出 512:410 比例再縮成 512×410。
4. 檢查：ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,pix_fmt,width,height -of csv=p=0 <file> 應為 h264,1280,544,yuv420p；ffprobe -v trace <file> 2>&1 | grep -c moov 可確認 faststart（moov 在 mdat 前）。

---

## 2. 角色名單

### 2.1 新我方（6 名）

| id | 名稱（駕駛） | 概念 | 剪影與配色 | 體型 | 定位 | 武器① / 武器② | 登場 |
|---|---|---|---|---|---|---|---|
| akebono | 白羽・曙光（唯，女） | 醫護支援機，光之羽翼 | 纖細白色機身＋羽狀光翼，青色光芒，胸口紅十字 | M | 補師／遠程 | 光翼羽刃（羽毛彈幕往左飛）／曙光修復場（綠色光環擴散治療） | 第 3 關（路線圖） |
| hayate | 蒼嵐・疾隼（颯真，男，19） | 空戰變形機，可變形成隼型戰機 | 細長藍白機身、後掠翼、尖銳鳥喙狀頭部 | S（飛行） | 高速游擊、牽制 | 疾隼突刺（變形衝刺貫穿）／風刃連斬（三道青色風刃） | 第 4 關後可編入（新增） |
| kuroshio | 黒潮・海神（汐里，女，24） | 海戰重砲機，潛艦風格 | 深藍與白色流線裝甲、肩部魚雷艙、錨形盾 | L | 遠程砲擊、對群 | 海流魚雷齊射（6 枚魚雷弧線飛出）／深海錨擊（甩出巨錨） | 第 3～4 關海上戰場可編入（新增） |
| garuga | 岩竜・牙爾加（非人，隊友怪物） | 被唯救下的幼年岩龍，與鋼魂共鳴 | 四足岩甲龍，灰褐岩鱗、背脊橙色熔紋、琥珀色眼 | L（地面四足） | 近戰坦克、擊退 | 岩角衝撞（低頭衝撞）／熔岩吐息（橙色火焰扇形） | 第 5 關後加入（新增） |
| homura | 焔舞・紅蓮華（焔，男，27） | 雙刀格鬥機，祭典舞獅風格裝甲 | 紅金裝甲、鬃毛狀肩甲、雙彎刀 | M | 近戰連擊 | 紅蓮華雙刀亂舞（迴旋連斬）／獅子炎吼（火焰獅頭衝出） | 第 5 關可編入（新增） |
| noa | 星詠・諾瓦（諾瓦，女性外觀 AI，非人類） | 從天樞分離出來的叛逃 AI，乘載於星象機 | 銀紫機身、星環光輪、漂浮的星盤 | M（漂浮） | 遠程光束、干擾 | 星詠光束（紫色星光束）／重力星環（旋轉星環飛出） | 第 7 關加入（新增） |

性別與聲線：颯真、焔＝男聲；汐里＝女聲；牙爾加＝吼聲（不說話）；諾瓦＝中性偏女的 AI 聲，但須與澪、天樞明顯不同。

### 2.2 新敵方（25 種，依關卡／生態分組）

等級：G＝雜兵、E＝菁英、B＝頭目。型態：機械／怪物／生物機械／龍／蟲群。

| # | id | 名稱 | 關卡／生態 | 等級 | 型態 | 概念・剪影・配色 | 體型 | 武器① / 武器② |
|---|---|---|---|---|---|---|---|---|
| 1 | frostfang | 霜牙獵兵 | 3 冰海 | G | 機械 | 路線圖原為赫鴉換色 → 改為獨立設計：白灰極地裝甲、狼頭造型頭盔、冰爪 | M | 冰爪突擊／冰晶散彈 |
| 2 | rintou | 冰獄騎士・凜冬 | 3 冰海 | B | 機械（駕駛男） | 冰藍白騎士、水晶尖刺、霜矛與鳶盾、凍霧披風 | L | 霜刃突刺／極寒冰槍 |
| 3 | hyoga | 冰牙狼 | 3 冰海 | G | 怪物 | 白色巨狼，冰晶鬃毛，藍眼，四足 | M | 冰牙撕咬／冰嚎（音波） |
| 4 | hyokaku | 霜殼巨蟹 | 3 冰海 | E | 怪物 | 巨型冰殼螃蟹，甲殼覆霜，雙巨螯 | L | 巨螯夾擊／冰泡吐息 |
| 5 | raihayabusa | 雷隼無人機 | 4 風暴 | G | 機械 | 鳥型小型無人機，黃與深灰，閃電喙 | S（飛行） | 電擊光束／俯衝電擊 |
| 6 | shiden | 雷皇機・紫電（雷堂，男） | 4 風暴 | B | 機械 | 紫金裝甲、閃電角、前臂雙電漿刃 | M | 電磁斬／雷神落擊 |
| 7 | raikurage | 雷雲水母 | 4 風暴 | G | 怪物 | 漂浮半透明水母，體內電光，長觸手 | M（飛行） | 觸手電擊／麻痺電漿 |
| 8 | arashiryuu | 嵐翼龍 | 4 風暴 | E | 龍 | 藍灰飛龍，翼膜帶電弧，長尾 | L（飛行） | 雷翼俯衝／龍雷吐息 |
| 9 | siegegun | 破城重砲 | 5 峽谷工廠 | E | 機械 | 履帶腳砲擊機，橄欖綠，單管長砲 | L | 破城砲擊／近距霰彈 |
| 10 | houzan | 要塞機・崩山（崩山，男） | 5 峽谷工廠 | B | 機械 | 厚重青銅黑裝甲、巨拳、肩部雙攻城砲 | XL | 震地重拳／滅城巨砲 |
| 11 | ganchu | 掘岩蟲 | 5 峽谷 | G | 怪物 | 節肢巨蟲，岩石外殼，圓形口器滿是齒 | M（地面） | 鑽咬／岩刺噴射 |
| 12 | hakugei | 白鯨・改 | 5 峽谷（第 5 關中頭目） | B | 機械 | 白色空中戰艦型機動堡壘，鯨形艦首，側舷砲 | XL（飛行） | 側舷齊射／鯨落衝撞 |
| 13 | voidguard | 虛空守衛 | 6 月面 | E | 機械 | 暗紫裝甲、水晶長戟、單眼發光 | M | 水晶戟突刺／虛空彈 |
| 14 | abyss | 深淵機獸・阿比斯 | 6 月面 | B | 生物機械 | 黑紫有機裝甲獸型、洋紅眼、巨爪、觸手纜線 | L | 虛空裂爪／重力坍縮 |
| 15 | tsukigumo | 月面蛛群 | 6 月面 | G | 蟲群 | 銀色機械蜘蛛，多眼紫色，成群 | S | 蛛絲纏繞／毒牙突刺 |
| 16 | kuuhachi | 虛空蜂群 | 6 月面 | G | 蟲群 | 黑紫生物機械蜂，發光腹部，成群飛行 | S（飛行） | 蜂針齊射／酸液噴吐 |
| 17 | getsuei | 月影巨龍 | 6 月面 | E | 龍 | 銀白巨龍，月牙形角，紫色能量紋 | XL | 月牙尾擊／月影吐息 |
| 18 | judgeeye | 審判之眼 | 7 軌道迴廊 | G | 機械 | 漂浮眼球砲台，白殼金邊，藍色大鏡片 | S（飛行） | 審判光線／麻痺閃光 |
| 19 | metatron | 熾天使・梅塔特隆 | 7 軌道迴廊 | B | 機械（AI） | 白金熾天使、六片光羽翼、光環、無臉面罩、光矛 | L（飛行） | 制裁光翼／天罰光輪 |
| 20 | kurogane | 黑鐵屍骸兵 | 7 軌道迴廊 | G | 生物機械 | 被天樞復活的舊機體殘骸，鏽黑裝甲、紫色能量縫、骷髏面甲 | M | 鏽刃斬／屍骸衝撞 |
| 21 | shokushu | 虛無觸手 | 7～8 軌道／核心 | E | 怪物 | 從地面裂縫伸出的巨大黑色觸手群，紫色吸盤 | L（固定） | 觸手鞭擊／虛無吸取 |
| 22 | angelweapon | 天使兵器 | 8 天樞核心 | G | 機械 | 白裝甲天使士兵、單翼、光矛 | M | 光矛突刺／聖光彈 |
| 23 | tensu1 / tensu2 / tensu3 | 天樞 形態 I 神諭／II 熾焰／III 零 | 8 天樞核心 | B×3 | 機械（AI 女神） | I 白色水晶女神坐浮空王座；II 白紅劍姬、雙能量刀、火焰光翼；III 黑白故障透明體、裂開光環、胸口虛無球 | L | I 裁決光束／十字掃射；II 神速斬／雙列砲；III 虛無脈衝／終焉重置 |
| 24 | bosha | 星骸巨獸 | 8 天樞核心 | E | 怪物 | 由資料碎片與星骸組成的巨獸，星光裂紋，多肢 | XL | 星骸踐踏／碎片風暴 |
| 25 | bosou | 母巢 | 6～8（蟲群源頭，可選頭目） | B | 生物機械 | 巨大固定蟲巢，脈動肉質與金屬外殼，多個孵化口 | XL（固定） | 孵化蟲群／酸雨噴射 |

**怪物／怪獸／生物機械／龍／蟲群清單（13）**：garuga（隊友）、hyoga、hyokaku、raikurage、arashiryuu、ganchu、abyss、tsukigumo、kuuhachi、getsuei、kurogane、shokushu、bosha、bosou → 共 14 個，其中敵方怪物 13 種。

**頭目級（10 個設計）**：rintou、shiden、houzan、abyss、metatron、tensu1、tensu2、tensu3、hakugei、bosou；其中 hakugei、bosou 為新增的可選頭目。

**舊頭目回歸**：黑曜改、紅蓮改（第 7 關）不需新片，沿用 obsidian／inferno 片＋紫色色調濾鏡；只需新的「被改造」頭像各 1 張（見 §5.7）。

### 2.3 場景與物件

| 檔名 | 內容 | 來源 |
|---|---|---|
| bg_tactics_ice.jpg | 第 3 關 冰海極光 | 路線圖 §3 |
| bg_tactics_storm.jpg | 第 4 關 風暴發電基地 | 路線圖 §4 |
| bg_tactics_canyon.jpg | 第 5 關 峽谷工廠 | 路線圖 §5 |
| bg_tactics_moon.jpg | 第 6 關 月面深淵 | 路線圖 §6 |
| bg_tactics_corridor.jpg | 第 7 關 審判迴廊 | 路線圖 §7 |
| bg_tactics_core.jpg | 第 8 關 天樞核心 | 路線圖 §8 |
| obj_ark.png | 第 3 關 破冰艦 北辰號（中立 NPC） | 本工單 |
| obj_barricade.png / obj_barricade_broken.png / obj_factory_core.png | 第 5 關 | 路線圖 §5 |
| obj_reactor.png / obj_reactor_broken.png | 第 6 關 | 路線圖 §6 |
| obj_tower.png / obj_tower_captured.png | 第 4 關 雷塔（中立／已占領藍色） | 本工單 |
| obj_gate.png | 第 5 關 敵方閘門 | 本工單 |
| obj_debris.png | 第 8 關 資料殘骸 | 本工單 |
| combo_gai_gou.mp4、combo_cutin_split.png | 第 6 關合體 | 路線圖 §6 |
| form_change.mp4、finale_dawn_strike.mp4、ending_sunrise.jpg | 第 8 關 | 路線圖 §8 |

---
## 3. 逐一單位素材清單與提示詞

每個單位都要先做一張**參考主圖** ref_<id>.png（SD 全身、乾淨背景），之後頭像以外的所有圖都用它當圖生圖／圖生影的參考，確保同一單位造型一致。頭像另外用 ref_<id>_pilot.png。

檔名中的 <id> 與 <move> 見各單位標題。每個單位的固定交付：頭像 1（怪物用頭部特寫代替駕駛頭像）、SD 立繪 1、攻方片 2、守方片 1。

### 3.1 akebono — 白羽・曙光（我方・mecha・路線圖 S3）

交付檔案：
- public/assets_src/akebono/ref_akebono.png
- public/grok_assets/portrait_akebono_pilot.png
- public/grok_assets/sd_akebono_idle.png
- public/grok_assets/atk_akebono_feather.mp4
- public/grok_assets/atk_akebono_aurora.mp4
- public/grok_assets/def_akebono_hit.mp4

**參考主圖** ref_akebono.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, slender white support mecha with feathered light wings and soft cyan glow, red cross emblem on chest, holding a staff-like emitter, facing LEFT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_akebono_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime mecha pilot girl, 18 years old, silver-white bob hair with a small blue hair clip, gentle but determined teal eyes, white and sky-blue medical-corps pilot suit with a red cross emblem, cockpit glow, bust shot facing slightly left, SRW pilot portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_akebono_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing LEFT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_akebono.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the right half of a wide 16:9 frame, facing LEFT, ready stance, empty space on the LEFT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_akebono_feather.mp4（圖生影 5～6 s，首幀＝kf_atk_akebono.png）：
~~~text
The character on the right half of the frame, facing LEFT, spreads its glowing wings and launches a storm of light feathers; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_akebono_aurora.mp4（圖生影 5～6 s，首幀＝kf_atk_akebono.png）：
~~~text
The character on the right half of the frame, facing LEFT, raises its staff and releases an expanding ring of soft green healing light that ripples outward; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_akebono.png（16:9）：可直接沿用 kf_atk_akebono.png。

**守方片** def_akebono_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the right half of the frame, facing LEFT, idles for about 1 second, then is struck from the left at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the left, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.2 hayate — 蒼嵐・疾隼（我方・mecha・新增）

交付檔案：
- public/assets_src/hayate/ref_hayate.png
- public/grok_assets/portrait_hayate_pilot.png
- public/grok_assets/sd_hayate_idle.png
- public/grok_assets/atk_hayate_dive.mp4
- public/grok_assets/atk_hayate_windblade.mp4
- public/grok_assets/def_hayate_hit.mp4

**參考主圖** ref_hayate.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, slim blue and white aerial mecha with swept-back wings, sharp falcon-beak head crest, twin beam sabers, facing LEFT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_hayate_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime young male pilot, 19, short messy navy hair, confident grin, bright sky-blue eyes, blue and white flight suit with a falcon emblem, cockpit glow, bust shot facing slightly left, SRW pilot portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_hayate_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing LEFT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_hayate.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the right half of a wide 16:9 frame, facing LEFT, ready stance, empty space on the LEFT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_hayate_dive.mp4（圖生影 5～6 s，首幀＝kf_atk_hayate.png）：
~~~text
The character on the right half of the frame, facing LEFT, transforms into a falcon-shaped jet and dives forward as a streak of blue light, piercing through; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_hayate_windblade.mp4（圖生影 5～6 s，首幀＝kf_atk_hayate.png）：
~~~text
The character on the right half of the frame, facing LEFT, draws twin sabers and slashes three crescent wind blades that fly off; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_hayate.png（16:9）：可直接沿用 kf_atk_hayate.png。

**守方片** def_hayate_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the right half of the frame, facing LEFT, idles for about 1 second, then is struck from the left at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the left, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.3 kuroshio — 黒潮・海神（我方・mecha・新增）

交付檔案：
- public/assets_src/kuroshio/ref_kuroshio.png
- public/grok_assets/portrait_kuroshio_pilot.png
- public/grok_assets/sd_kuroshio_idle.png
- public/grok_assets/atk_kuroshio_torpedo.mp4
- public/grok_assets/atk_kuroshio_anchor.mp4
- public/grok_assets/def_kuroshio_hit.mp4

**參考主圖** ref_kuroshio.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, bulky streamlined navy-blue and white naval mecha with shoulder torpedo pods and an anchor-shaped shield, wave patterns on armor, facing LEFT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_kuroshio_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime female naval pilot, 24, long dark teal hair in a high ponytail, sharp navy eyes, navy-blue captain-style pilot suit with white trim and anchor insignia, cockpit glow, bust shot facing slightly left, SRW pilot portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_kuroshio_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing LEFT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_kuroshio.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the right half of a wide 16:9 frame, facing LEFT, ready stance, empty space on the LEFT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_kuroshio_torpedo.mp4（圖生影 5～6 s，首幀＝kf_atk_kuroshio.png）：
~~~text
The character on the right half of the frame, facing LEFT, opens shoulder pods and fires a salvo of six glowing blue torpedoes arcing forward; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_kuroshio_anchor.mp4（圖生影 5～6 s，首幀＝kf_atk_kuroshio.png）：
~~~text
The character on the right half of the frame, facing LEFT, swings a giant chained anchor in a wide arc and hurls it forward; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_kuroshio.png（16:9）：可直接沿用 kf_atk_kuroshio.png。

**守方片** def_kuroshio_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the right half of the frame, facing LEFT, idles for about 1 second, then is struck from the left at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the left, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.4 garuga — 岩竜・牙爾加（我方・monster・新增）

交付檔案：
- public/assets_src/garuga/ref_garuga.png
- public/grok_assets/portrait_garuga.png
- public/grok_assets/sd_garuga_idle.png
- public/grok_assets/atk_garuga_charge.mp4
- public/grok_assets/atk_garuga_breath.mp4
- public/grok_assets/def_garuga_hit.mp4

**參考主圖** ref_garuga.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, young four-legged rock-armored dragon, grey-brown rocky scales, glowing orange magma lines along its spine, amber eyes, short horns, facing LEFT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_garuga.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of young four-legged rock-armored dragon, grey-brown rocky scales, glowing orange magma lines along its spine, amber eyes, short horns, head facing slightly left, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_garuga_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing LEFT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_garuga.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the right half of a wide 16:9 frame, facing LEFT, ready stance, empty space on the LEFT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_garuga_charge.mp4（圖生影 5～6 s，首幀＝kf_atk_garuga.png）：
~~~text
The character on the right half of the frame, facing LEFT, lowers its horns and charges forward with a ground-shaking rush, rocks flying; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_garuga_breath.mp4（圖生影 5～6 s，首幀＝kf_atk_garuga.png）：
~~~text
The character on the right half of the frame, facing LEFT, inhales, chest glowing orange, and breathes a wide fan of orange fire; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_garuga.png（16:9）：可直接沿用 kf_atk_garuga.png。

**守方片** def_garuga_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the right half of the frame, facing LEFT, idles for about 1 second, then is struck from the left at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the left, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.5 homura — 焔舞・紅蓮華（我方・mecha・新增）

交付檔案：
- public/assets_src/homura/ref_homura.png
- public/grok_assets/portrait_homura_pilot.png
- public/grok_assets/sd_homura_idle.png
- public/grok_assets/atk_homura_dualblade.mp4
- public/grok_assets/atk_homura_lionroar.mp4
- public/grok_assets/def_homura_hit.mp4

**參考主圖** ref_homura.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, red and gold mecha with lion-dance style mane shoulder armor, holding two curved blades, flame motifs, facing LEFT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_homura_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime male pilot, 27, wild spiky crimson hair, fierce golden eyes, red festival-style pilot jacket with gold lion emblem, cockpit glow, bust shot facing slightly left, SRW pilot portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_homura_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing LEFT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_homura.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the right half of a wide 16:9 frame, facing LEFT, ready stance, empty space on the LEFT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_homura_dualblade.mp4（圖生影 5～6 s，首幀＝kf_atk_homura.png）：
~~~text
The character on the right half of the frame, facing LEFT, spins with two curved blades creating a whirlwind of red slashes, then dashes forward; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_homura_lionroar.mp4（圖生影 5～6 s，首幀＝kf_atk_homura.png）：
~~~text
The character on the right half of the frame, facing LEFT, opens chest armor and a flaming lion head bursts out roaring and flies forward; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_homura.png（16:9）：可直接沿用 kf_atk_homura.png。

**守方片** def_homura_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the right half of the frame, facing LEFT, idles for about 1 second, then is struck from the left at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the left, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.6 noa — 星詠・諾瓦（我方・mecha・新增）

交付檔案：
- public/assets_src/noa/ref_noa.png
- public/grok_assets/portrait_noa_pilot.png
- public/grok_assets/sd_noa_idle.png
- public/grok_assets/atk_noa_starbeam.mp4
- public/grok_assets/atk_noa_gravityring.mp4
- public/grok_assets/def_noa_hit.mp4

**參考主圖** ref_noa.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, silver and violet floating mecha with a glowing star-ring halo behind it and orbiting star discs, slender elegant silhouette, facing LEFT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_noa_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime AI girl avatar, ageless, long flowing lavender hair with tiny star lights, calm violet eyes, sleek silver-violet bodysuit with glowing circuit lines, holographic interface, bust shot facing slightly left, SRW pilot portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_noa_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing LEFT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_noa.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the right half of a wide 16:9 frame, facing LEFT, ready stance, empty space on the LEFT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_noa_starbeam.mp4（圖生影 5～6 s，首幀＝kf_atk_noa.png）：
~~~text
The character on the right half of the frame, facing LEFT, gathers starlight in its hands and fires a violet star-shaped beam; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_noa_gravityring.mp4（圖生影 5～6 s，首幀＝kf_atk_noa.png）：
~~~text
The character on the right half of the frame, facing LEFT, spins the orbiting star discs into a rotating violet ring and launches it forward; the attack travels toward the LEFT and exits the LEFT edge of the frame around 4 seconds. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_noa.png（16:9）：可直接沿用 kf_atk_noa.png。

**守方片** def_noa_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the right half of the frame, facing LEFT, idles for about 1 second, then is struck from the left at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the left, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing LEFT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.7 frostfang — 霜牙獵兵（敵方・mecha・路線圖 S3）

交付檔案：
- public/assets_src/frostfang/ref_frostfang.png
- public/grok_assets/portrait_frostfang_pilot.png
- public/grok_assets/sd_frostfang_idle.png
- public/grok_assets/atk_frostfang_claw.mp4
- public/grok_assets/atk_frostfang_shard.mp4
- public/grok_assets/def_frostfang_hit.mp4

**參考主圖** ref_frostfang.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, white and grey polar armor mecha with a wolf-shaped helmet, ice claws on both arms, frost on shoulders, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_frostfang_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime enemy soldier, face hidden behind a white wolf-shaped pilot helmet with glowing blue visor, grey polar pilot suit, cold lighting, bust shot facing slightly right, SRW enemy portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_frostfang_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_frostfang.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_frostfang_claw.mp4（圖生影 5～6 s，首幀＝kf_atk_frostfang.png）：
~~~text
The character on the left half of the frame, facing RIGHT, lunges forward and slashes with glowing ice claws; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_frostfang_shard.mp4（圖生影 5～6 s，首幀＝kf_atk_frostfang.png）：
~~~text
The character on the left half of the frame, facing RIGHT, raises its arm and fires a spread of sharp ice crystals; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_frostfang.png（16:9）：可直接沿用 kf_atk_frostfang.png。

**守方片** def_frostfang_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.8 rintou — 冰獄騎士・凜冬（敵方・mecha・路線圖 S3）

交付檔案：
- public/assets_src/rintou/ref_rintou.png
- public/grok_assets/portrait_rintou_pilot.png
- public/grok_assets/sd_rintou_idle.png
- public/grok_assets/atk_rintou_frostlance.mp4
- public/grok_assets/atk_rintou_spear.mp4
- public/grok_assets/def_rintou_hit.mp4

**參考主圖** ref_rintou.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, ice-blue and white knight mecha with crystal spikes, long frost lance and kite shield, cape of frozen mist, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_rintou_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime villain knight pilot, pale skin, long ice-blue hair, cold violet eyes, white and navy armored pilot suit with frost crown motif, arrogant smile, bust shot facing slightly right, SRW enemy portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_rintou_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_rintou.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_rintou_frostlance.mp4（圖生影 5～6 s，首幀＝kf_atk_rintou.png）：
~~~text
The character on the left half of the frame, facing RIGHT, dashes forward and thrusts its frost lance with a burst of ice; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_rintou_spear.mp4（圖生影 5～6 s，首幀＝kf_atk_rintou.png）：
~~~text
The character on the left half of the frame, facing RIGHT, raises its lance, ice crystals gather, then thrusts and fires a huge piercing ice spear beam; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_rintou.png（16:9）：可直接沿用 kf_atk_rintou.png。

**守方片** def_rintou_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.9 hyoga — 冰牙狼（敵方・monster・新增）

交付檔案：
- public/assets_src/hyoga/ref_hyoga.png
- public/grok_assets/portrait_hyoga.png
- public/grok_assets/sd_hyoga_idle.png
- public/grok_assets/atk_hyoga_bite.mp4
- public/grok_assets/atk_hyoga_howl.mp4
- public/grok_assets/def_hyoga_hit.mp4

**參考主圖** ref_hyoga.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, giant white wolf monster with ice-crystal mane, glowing blue eyes, frost breath, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_hyoga.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of giant white wolf monster with ice-crystal mane, glowing blue eyes, frost breath, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_hyoga_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_hyoga.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_hyoga_bite.mp4（圖生影 5～6 s，首幀＝kf_atk_hyoga.png）：
~~~text
The character on the left half of the frame, facing RIGHT, crouches then leaps forward biting with ice fangs; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_hyoga_howl.mp4（圖生影 5～6 s，首幀＝kf_atk_hyoga.png）：
~~~text
The character on the left half of the frame, facing RIGHT, raises its head and howls, sending a pale-blue sonic shockwave forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_hyoga.png（16:9）：可直接沿用 kf_atk_hyoga.png。

**守方片** def_hyoga_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.10 hyokaku — 霜殼巨蟹（敵方・monster・新增）

交付檔案：
- public/assets_src/hyokaku/ref_hyokaku.png
- public/grok_assets/portrait_hyokaku.png
- public/grok_assets/sd_hyokaku_idle.png
- public/grok_assets/atk_hyokaku_claw.mp4
- public/grok_assets/atk_hyokaku_bubble.mp4
- public/grok_assets/def_hyokaku_hit.mp4

**參考主圖** ref_hyokaku.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, giant crab monster covered in frosted ice shell, two massive claws, blue eyes on stalks, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_hyokaku.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of giant crab monster covered in frosted ice shell, two massive claws, blue eyes on stalks, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_hyokaku_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_hyokaku.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_hyokaku_claw.mp4（圖生影 5～6 s，首幀＝kf_atk_hyokaku.png）：
~~~text
The character on the left half of the frame, facing RIGHT, snaps a giant claw forward with ice shards bursting; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_hyokaku_bubble.mp4（圖生影 5～6 s，首幀＝kf_atk_hyokaku.png）：
~~~text
The character on the left half of the frame, facing RIGHT, opens its mouth and fires a stream of freezing bubbles and frost; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_hyokaku.png（16:9）：可直接沿用 kf_atk_hyokaku.png。

**守方片** def_hyokaku_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.11 raihayabusa — 雷隼無人機（敵方・mecha・路線圖 S4）

交付檔案：
- public/assets_src/raihayabusa/ref_raihayabusa.png
- public/grok_assets/portrait_raihayabusa.png
- public/grok_assets/sd_raihayabusa_idle.png
- public/grok_assets/atk_raihayabusa_bolt.mp4
- public/grok_assets/atk_raihayabusa_dive.mp4
- public/grok_assets/def_raihayabusa_hit.mp4

**參考主圖** ref_raihayabusa.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, small bird-like drone mecha, yellow and dark grey, lightning emitter beak, short wings, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_raihayabusa.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of small bird-like drone mecha, yellow and dark grey, lightning emitter beak, short wings, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_raihayabusa_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_raihayabusa.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_raihayabusa_bolt.mp4（圖生影 5～6 s，首幀＝kf_atk_raihayabusa.png）：
~~~text
The character on the left half of the frame, facing RIGHT, charges its beak and fires three yellow electric bolts forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_raihayabusa_dive.mp4（圖生影 5～6 s，首幀＝kf_atk_raihayabusa.png）：
~~~text
The character on the left half of the frame, facing RIGHT, dives forward wrapped in crackling yellow lightning; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_raihayabusa.png（16:9）：可直接沿用 kf_atk_raihayabusa.png。

**守方片** def_raihayabusa_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.12 shiden — 雷皇機・紫電（敵方・mecha・路線圖 S4）

交付檔案：
- public/assets_src/shiden/ref_shiden.png
- public/grok_assets/portrait_shiden_pilot.png
- public/grok_assets/sd_shiden_idle.png
- public/grok_assets/atk_shiden_plasmablade.mp4
- public/grok_assets/atk_shiden_thunder.mp4
- public/grok_assets/def_shiden_hit.mp4

**參考主圖** ref_shiden.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, sleek violet and gold mecha with lightning-bolt horns, twin plasma blades on forearms, electric arcs crackling, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_shiden_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime veteran military pilot, about 45, short grey hair, scar across left eyebrow, stern amber eyes, dark purple officer flight suit with lightning insignia, bust shot facing slightly right, SRW enemy portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_shiden_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_shiden.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_shiden_plasmablade.mp4（圖生影 5～6 s，首幀＝kf_atk_shiden.png）：
~~~text
The character on the left half of the frame, facing RIGHT, dashes forward and slashes with twin violet plasma blades; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_shiden_thunder.mp4（圖生影 5～6 s，首幀＝kf_atk_shiden.png）：
~~~text
The character on the left half of the frame, facing RIGHT, raises both arms to the sky, storm clouds swirl, giant lightning bolts crash down ahead; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_shiden.png（16:9）：可直接沿用 kf_atk_shiden.png。

**守方片** def_shiden_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.13 raikurage — 雷雲水母（敵方・monster・新增）

交付檔案：
- public/assets_src/raikurage/ref_raikurage.png
- public/grok_assets/portrait_raikurage.png
- public/grok_assets/sd_raikurage_idle.png
- public/grok_assets/atk_raikurage_tentacle.mp4
- public/grok_assets/atk_raikurage_plasma.mp4
- public/grok_assets/def_raikurage_hit.mp4

**參考主圖** ref_raikurage.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, floating translucent jellyfish monster with electric light inside its bell, long trailing tentacles crackling with sparks, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_raikurage.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of floating translucent jellyfish monster with electric light inside its bell, long trailing tentacles crackling with sparks, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_raikurage_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_raikurage.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_raikurage_tentacle.mp4（圖生影 5～6 s，首幀＝kf_atk_raikurage.png）：
~~~text
The character on the left half of the frame, facing RIGHT, whips its tentacles forward with electric arcs; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_raikurage_plasma.mp4（圖生影 5～6 s，首幀＝kf_atk_raikurage.png）：
~~~text
The character on the left half of the frame, facing RIGHT, bell glows bright and releases a ball of crackling plasma forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_raikurage.png（16:9）：可直接沿用 kf_atk_raikurage.png。

**守方片** def_raikurage_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.14 arashiryuu — 嵐翼龍（敵方・dragon・新增）

交付檔案：
- public/assets_src/arashiryuu/ref_arashiryuu.png
- public/grok_assets/portrait_arashiryuu.png
- public/grok_assets/sd_arashiryuu_idle.png
- public/grok_assets/atk_arashiryuu_dive.mp4
- public/grok_assets/atk_arashiryuu_breath.mp4
- public/grok_assets/def_arashiryuu_hit.mp4

**參考主圖** ref_arashiryuu.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, blue-grey wyvern dragon with electric arcs running along its wing membranes, long tail, storm clouds around it, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_arashiryuu.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of blue-grey wyvern dragon with electric arcs running along its wing membranes, long tail, storm clouds around it, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_arashiryuu_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_arashiryuu.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_arashiryuu_dive.mp4（圖生影 5～6 s，首幀＝kf_atk_arashiryuu.png）：
~~~text
The character on the left half of the frame, facing RIGHT, folds its wings and dives forward trailing lightning; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_arashiryuu_breath.mp4（圖生影 5～6 s，首幀＝kf_atk_arashiryuu.png）：
~~~text
The character on the left half of the frame, facing RIGHT, rears back and breathes a jagged bolt of dragon lightning forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_arashiryuu.png（16:9）：可直接沿用 kf_atk_arashiryuu.png。

**守方片** def_arashiryuu_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.15 siegegun — 破城重砲（敵方・mecha・路線圖 S5）

交付檔案：
- public/assets_src/siegegun/ref_siegegun.png
- public/grok_assets/portrait_siegegun_pilot.png
- public/grok_assets/sd_siegegun_idle.png
- public/grok_assets/atk_siegegun_fire.mp4
- public/grok_assets/atk_siegegun_shotgun.mp4
- public/grok_assets/def_siegegun_hit.mp4

**參考主圖** ref_siegegun.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, tank-legged artillery mecha, olive green, long single cannon, heavy armor plates, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_siegegun_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime middle-aged artillery officer, square jaw, olive helmet with goggles, olive military pilot suit, gruff expression, bust shot facing slightly right, SRW enemy portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_siegegun_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_siegegun.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_siegegun_fire.mp4（圖生影 5～6 s，首幀＝kf_atk_siegegun.png）：
~~~text
The character on the left half of the frame, facing RIGHT, fires its long cannon, muzzle flash and smoke, shell flying forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_siegegun_shotgun.mp4（圖生影 5～6 s，首幀＝kf_atk_siegegun.png）：
~~~text
The character on the left half of the frame, facing RIGHT, lowers a short barrel and fires a wide spray of pellets forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_siegegun.png（16:9）：可直接沿用 kf_atk_siegegun.png。

**守方片** def_siegegun_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.16 houzan — 要塞機・崩山（敵方・mecha・路線圖 S5）

交付檔案：
- public/assets_src/houzan/ref_houzan.png
- public/grok_assets/portrait_houzan_pilot.png
- public/grok_assets/sd_houzan_idle.png
- public/grok_assets/atk_houzan_fist.mp4
- public/grok_assets/atk_houzan_cannon.mp4
- public/grok_assets/def_houzan_hit.mp4

**參考主圖** ref_houzan.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, very bulky fortress mecha, dark bronze and black armor, giant fists, shoulder-mounted twin siege cannons, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_houzan_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime brute villain pilot, huge build, shaved head, thick black beard, orange cybernetic eye, dark brown heavy pilot armor, grin, bust shot facing slightly right, SRW enemy portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_houzan_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_houzan.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_houzan_fist.mp4（圖生影 5～6 s，首幀＝kf_atk_houzan.png）：
~~~text
The character on the left half of the frame, facing RIGHT, dashes forward and slams a giant fist forward, shockwave; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_houzan_cannon.mp4（圖生影 5～6 s，首幀＝kf_atk_houzan.png）：
~~~text
The character on the left half of the frame, facing RIGHT, plants its feet, shoulder cannons charge orange energy, fires a massive horizontal beam; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_houzan.png（16:9）：可直接沿用 kf_atk_houzan.png。

**守方片** def_houzan_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.17 ganchu — 掘岩蟲（敵方・monster・新增）

交付檔案：
- public/assets_src/ganchu/ref_ganchu.png
- public/grok_assets/portrait_ganchu.png
- public/grok_assets/sd_ganchu_idle.png
- public/grok_assets/atk_ganchu_bite.mp4
- public/grok_assets/atk_ganchu_spike.mp4
- public/grok_assets/def_ganchu_hit.mp4

**參考主圖** ref_ganchu.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, giant segmented burrowing worm monster with rocky shell plates, circular mouth full of teeth, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_ganchu.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of giant segmented burrowing worm monster with rocky shell plates, circular mouth full of teeth, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_ganchu_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_ganchu.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_ganchu_bite.mp4（圖生影 5～6 s，首幀＝kf_atk_ganchu.png）：
~~~text
The character on the left half of the frame, facing RIGHT, bursts upward and lunges forward biting with its circular jaws; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_ganchu_spike.mp4（圖生影 5～6 s，首幀＝kf_atk_ganchu.png）：
~~~text
The character on the left half of the frame, facing RIGHT, arches its body and shoots rocky spikes forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_ganchu.png（16:9）：可直接沿用 kf_atk_ganchu.png。

**守方片** def_ganchu_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.18 hakugei — 白鯨・改（敵方・mecha・新增）

交付檔案：
- public/assets_src/hakugei/ref_hakugei.png
- public/grok_assets/portrait_hakugei_pilot.png
- public/grok_assets/sd_hakugei_idle.png
- public/grok_assets/atk_hakugei_broadside.mp4
- public/grok_assets/atk_hakugei_ram.mp4
- public/grok_assets/def_hakugei_hit.mp4

**參考主圖** ref_hakugei.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, giant white flying battleship-fortress shaped like a whale, whale-head bow, rows of side cannons, blue engine glow, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_hakugei_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Anime cold fleet commander, slicked black hair, pale face, white naval uniform with silver epaulettes, monocle HUD, bust shot facing slightly right, SRW enemy portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_hakugei_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_hakugei.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_hakugei_broadside.mp4（圖生影 5～6 s，首幀＝kf_atk_hakugei.png）：
~~~text
The character on the left half of the frame, facing RIGHT, side cannons glow and fire a rolling broadside of blue shells forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_hakugei_ram.mp4（圖生影 5～6 s，首幀＝kf_atk_hakugei.png）：
~~~text
The character on the left half of the frame, facing RIGHT, surges forward like a breaching whale with a white energy bow wave; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_hakugei.png（16:9）：可直接沿用 kf_atk_hakugei.png。

**守方片** def_hakugei_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.19 voidguard — 虛空守衛（敵方・mecha・路線圖 S6）

交付檔案：
- public/assets_src/voidguard/ref_voidguard.png
- public/grok_assets/portrait_voidguard.png
- public/grok_assets/sd_voidguard_idle.png
- public/grok_assets/atk_voidguard_halberd.mp4
- public/grok_assets/atk_voidguard_bolt.mp4
- public/grok_assets/def_voidguard_hit.mp4

**參考主圖** ref_voidguard.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, sentinel mecha with dark violet armor, crystal halberd, single glowing eye, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_voidguard.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of sentinel mecha with dark violet armor, crystal halberd, single glowing eye, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_voidguard_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_voidguard.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_voidguard_halberd.mp4（圖生影 5～6 s，首幀＝kf_atk_voidguard.png）：
~~~text
The character on the left half of the frame, facing RIGHT, thrusts its crystal halberd forward with a violet flash; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_voidguard_bolt.mp4（圖生影 5～6 s，首幀＝kf_atk_voidguard.png）：
~~~text
The character on the left half of the frame, facing RIGHT, eye glows and fires a violet void bolt forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_voidguard.png（16:9）：可直接沿用 kf_atk_voidguard.png。

**守方片** def_voidguard_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.20 abyss — 深淵機獸・阿比斯（敵方・biomech・路線圖 S6）

交付檔案：
- public/assets_src/abyss/ref_abyss.png
- public/grok_assets/portrait_abyss.png
- public/grok_assets/sd_abyss_idle.png
- public/grok_assets/atk_abyss_claw.mp4
- public/grok_assets/atk_abyss_collapse.mp4
- public/grok_assets/def_abyss_hit.mp4

**參考主圖** ref_abyss.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, biomechanical beast mecha, black and deep purple organic armor, glowing magenta eyes, huge claws, tentacle cables, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_abyss.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of biomechanical beast mecha, black and deep purple organic armor, glowing magenta eyes, huge claws, tentacle cables, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_abyss_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_abyss.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_abyss_claw.mp4（圖生影 5～6 s，首幀＝kf_atk_abyss.png）：
~~~text
The character on the left half of the frame, facing RIGHT, leaps and slashes forward with huge claws leaving magenta trails; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_abyss_collapse.mp4（圖生影 5～6 s，首幀＝kf_atk_abyss.png）：
~~~text
The character on the left half of the frame, facing RIGHT, roars, a black hole sphere forms in front of it and is hurled forward, debris pulled inward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_abyss.png（16:9）：可直接沿用 kf_atk_abyss.png。

**守方片** def_abyss_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.21 tsukigumo — 月面蛛群（敵方・swarm・新增）

交付檔案：
- public/assets_src/tsukigumo/ref_tsukigumo.png
- public/grok_assets/portrait_tsukigumo.png
- public/grok_assets/sd_tsukigumo_idle.png
- public/grok_assets/atk_tsukigumo_web.mp4
- public/grok_assets/atk_tsukigumo_fang.mp4
- public/grok_assets/def_tsukigumo_hit.mp4

**參考主圖** ref_tsukigumo.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, silver mechanical spider with many purple eyes, sharp legs, moon dust on body; show three of them clustered as one unit, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_tsukigumo.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of silver mechanical spider with many purple eyes, sharp legs, moon dust on body; show three of them clustered as one unit, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_tsukigumo_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_tsukigumo.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_tsukigumo_web.mp4（圖生影 5～6 s，首幀＝kf_atk_tsukigumo.png）：
~~~text
The character on the left half of the frame, facing RIGHT, shoots sticky silver web strands forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_tsukigumo_fang.mp4（圖生影 5～6 s，首幀＝kf_atk_tsukigumo.png）：
~~~text
The character on the left half of the frame, facing RIGHT, leaps forward with fangs bared; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_tsukigumo.png（16:9）：可直接沿用 kf_atk_tsukigumo.png。

**守方片** def_tsukigumo_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.22 kuuhachi — 虛空蜂群（敵方・swarm・新增）

交付檔案：
- public/assets_src/kuuhachi/ref_kuuhachi.png
- public/grok_assets/portrait_kuuhachi.png
- public/grok_assets/sd_kuuhachi_idle.png
- public/grok_assets/atk_kuuhachi_sting.mp4
- public/grok_assets/atk_kuuhachi_acid.mp4
- public/grok_assets/def_kuuhachi_hit.mp4

**參考主圖** ref_kuuhachi.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, black and purple biomech wasp with glowing abdomen and sharp stinger; show a swarm of five as one unit, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_kuuhachi.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of black and purple biomech wasp with glowing abdomen and sharp stinger; show a swarm of five as one unit, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_kuuhachi_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_kuuhachi.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_kuuhachi_sting.mp4（圖生影 5～6 s，首幀＝kf_atk_kuuhachi.png）：
~~~text
The character on the left half of the frame, facing RIGHT, the swarm rushes forward firing needle stingers; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_kuuhachi_acid.mp4（圖生影 5～6 s，首幀＝kf_atk_kuuhachi.png）：
~~~text
The character on the left half of the frame, facing RIGHT, the swarm sprays a stream of glowing green acid forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_kuuhachi.png（16:9）：可直接沿用 kf_atk_kuuhachi.png。

**守方片** def_kuuhachi_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.23 getsuei — 月影巨龍（敵方・dragon・新增）

交付檔案：
- public/assets_src/getsuei/ref_getsuei.png
- public/grok_assets/portrait_getsuei.png
- public/grok_assets/sd_getsuei_idle.png
- public/grok_assets/atk_getsuei_tail.mp4
- public/grok_assets/atk_getsuei_breath.mp4
- public/grok_assets/def_getsuei_hit.mp4

**參考主圖** ref_getsuei.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, silver-white giant dragon with crescent-moon shaped horns, purple energy lines on scales, long wings, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_getsuei.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of silver-white giant dragon with crescent-moon shaped horns, purple energy lines on scales, long wings, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_getsuei_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_getsuei.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_getsuei_tail.mp4（圖生影 5～6 s，首幀＝kf_atk_getsuei.png）：
~~~text
The character on the left half of the frame, facing RIGHT, spins and whips its tail forward with a crescent energy wave; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_getsuei_breath.mp4（圖生影 5～6 s，首幀＝kf_atk_getsuei.png）：
~~~text
The character on the left half of the frame, facing RIGHT, spreads wings and breathes a silver-purple moonbeam forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_getsuei.png（16:9）：可直接沿用 kf_atk_getsuei.png。

**守方片** def_getsuei_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.24 judgeeye — 審判之眼（敵方・mecha・路線圖 S7）

交付檔案：
- public/assets_src/judgeeye/ref_judgeeye.png
- public/grok_assets/portrait_judgeeye.png
- public/grok_assets/sd_judgeeye_idle.png
- public/grok_assets/atk_judgeeye_beam.mp4
- public/grok_assets/atk_judgeeye_flash.mp4
- public/grok_assets/def_judgeeye_hit.mp4

**參考主圖** ref_judgeeye.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, floating eye-shaped turret drone, white shell with gold trim and a large blue lens, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_judgeeye.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of floating eye-shaped turret drone, white shell with gold trim and a large blue lens, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_judgeeye_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_judgeeye.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_judgeeye_beam.mp4（圖生影 5～6 s，首幀＝kf_atk_judgeeye.png）：
~~~text
The character on the left half of the frame, facing RIGHT, lens focuses and fires a thin blue judgment beam forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_judgeeye_flash.mp4（圖生影 5～6 s，首幀＝kf_atk_judgeeye.png）：
~~~text
The character on the left half of the frame, facing RIGHT, lens flashes bright white, releasing a stunning light pulse forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_judgeeye.png（16:9）：可直接沿用 kf_atk_judgeeye.png。

**守方片** def_judgeeye_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.25 metatron — 熾天使・梅塔特隆（敵方・mecha・路線圖 S7）

交付檔案：
- public/assets_src/metatron/ref_metatron.png
- public/grok_assets/portrait_metatron_pilot.png
- public/grok_assets/sd_metatron_idle.png
- public/grok_assets/atk_metatron_wing.mp4
- public/grok_assets/atk_metatron_halo.mp4
- public/grok_assets/def_metatron_hit.mp4

**參考主圖** ref_metatron.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, white and gold seraph mecha with six glowing feather wings, halo ring behind head, faceless visor, holding a radiant spear, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_metatron_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Faceless angelic AI avatar, white porcelain mask with golden halo, flowing light hair, ethereal, bust shot facing slightly right, SRW enemy portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_metatron_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_metatron.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_metatron_wing.mp4（圖生影 5～6 s，首幀＝kf_atk_metatron.png）：
~~~text
The character on the left half of the frame, facing RIGHT, flaps its wings and fires a volley of golden feather blades forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_metatron_halo.mp4（圖生影 5～6 s，首幀＝kf_atk_metatron.png）：
~~~text
The character on the left half of the frame, facing RIGHT, spreads six wings, a giant golden halo ring expands outward and sweeps forward, holy light flash; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_metatron.png（16:9）：可直接沿用 kf_atk_metatron.png。

**守方片** def_metatron_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.26 kurogane — 黑鐵屍骸兵（敵方・biomech・新增）

交付檔案：
- public/assets_src/kurogane/ref_kurogane.png
- public/grok_assets/portrait_kurogane.png
- public/grok_assets/sd_kurogane_idle.png
- public/grok_assets/atk_kurogane_slash.mp4
- public/grok_assets/atk_kurogane_charge.mp4
- public/grok_assets/def_kurogane_hit.mp4

**參考主圖** ref_kurogane.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, reanimated wreck of an old mecha, rusted black armor, glowing purple energy seams, skull-like face plate, broken weapon, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_kurogane.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of reanimated wreck of an old mecha, rusted black armor, glowing purple energy seams, skull-like face plate, broken weapon, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_kurogane_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_kurogane.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_kurogane_slash.mp4（圖生影 5～6 s，首幀＝kf_atk_kurogane.png）：
~~~text
The character on the left half of the frame, facing RIGHT, swings a broken rusted blade forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_kurogane_charge.mp4（圖生影 5～6 s，首幀＝kf_atk_kurogane.png）：
~~~text
The character on the left half of the frame, facing RIGHT, staggers then charges forward with purple energy flaring; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_kurogane.png（16:9）：可直接沿用 kf_atk_kurogane.png。

**守方片** def_kurogane_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.27 shokushu — 虛無觸手（敵方・monster・新增）

交付檔案：
- public/assets_src/shokushu/ref_shokushu.png
- public/grok_assets/portrait_shokushu.png
- public/grok_assets/sd_shokushu_idle.png
- public/grok_assets/atk_shokushu_whip.mp4
- public/grok_assets/atk_shokushu_drain.mp4
- public/grok_assets/def_shokushu_hit.mp4

**參考主圖** ref_shokushu.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, cluster of giant black tentacles rising from a cracked floor, purple suckers, faint violet glow, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_shokushu.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of cluster of giant black tentacles rising from a cracked floor, purple suckers, faint violet glow, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_shokushu_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_shokushu.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_shokushu_whip.mp4（圖生影 5～6 s，首幀＝kf_atk_shokushu.png）：
~~~text
The character on the left half of the frame, facing RIGHT, lashes a tentacle forward like a whip; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_shokushu_drain.mp4（圖生影 5～6 s，首幀＝kf_atk_shokushu.png）：
~~~text
The character on the left half of the frame, facing RIGHT, tentacles spread and pull in a swirling violet vortex forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_shokushu.png（16:9）：可直接沿用 kf_atk_shokushu.png。

**守方片** def_shokushu_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.28 angelweapon — 天使兵器（敵方・mecha・路線圖 S8）

交付檔案：
- public/assets_src/angelweapon/ref_angelweapon.png
- public/grok_assets/portrait_angelweapon.png
- public/grok_assets/sd_angelweapon_idle.png
- public/grok_assets/atk_angelweapon_spear.mp4
- public/grok_assets/atk_angelweapon_bolt.mp4
- public/grok_assets/def_angelweapon_hit.mp4

**參考主圖** ref_angelweapon.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, white armored angel soldier mecha with a single wing and a light spear, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_angelweapon.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of white armored angel soldier mecha with a single wing and a light spear, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_angelweapon_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_angelweapon.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_angelweapon_spear.mp4（圖生影 5～6 s，首幀＝kf_atk_angelweapon.png）：
~~~text
The character on the left half of the frame, facing RIGHT, thrusts its light spear forward with a white flash; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_angelweapon_bolt.mp4（圖生影 5～6 s，首幀＝kf_atk_angelweapon.png）：
~~~text
The character on the left half of the frame, facing RIGHT, raises its hand and fires holy light bolts forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_angelweapon.png（16:9）：可直接沿用 kf_atk_angelweapon.png。

**守方片** def_angelweapon_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.29 tensu1 — 天樞 形態 I 神諭（敵方・mecha・路線圖 S8）

交付檔案：
- public/assets_src/tensu1/ref_tensu1.png
- public/grok_assets/portrait_tensu1_pilot.png
- public/grok_assets/sd_tensu1_idle.png
- public/grok_assets/atk_tensu1_beam.mp4
- public/grok_assets/atk_tensu1_cross.mp4
- public/grok_assets/def_tensu1_hit.mp4

**參考主圖** ref_tensu1.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, divine AI mecha, white crystalline goddess shape seated on a floating throne, rings of light, no legs, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像** portrait_tensu1_pilot.png（1:1 生成 → 裁 512×410）：
~~~text
Serene AI goddess avatar, white hair made of light strands, closed eyes, golden circuit lines on face, bust shot facing slightly right, SRW enemy portrait style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_tensu1_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_tensu1.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_tensu1_beam.mp4（圖生影 5～6 s，首幀＝kf_atk_tensu1.png）：
~~~text
The character on the left half of the frame, facing RIGHT, raises a hand and fires a white judgment beam forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_tensu1_cross.mp4（圖生影 5～6 s，首幀＝kf_atk_tensu1.png）：
~~~text
The character on the left half of the frame, facing RIGHT, rings of light spin and release a glowing cross-shaped sweep forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_tensu1.png（16:9）：可直接沿用 kf_atk_tensu1.png。

**守方片** def_tensu1_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.30 tensu2 — 天樞 形態 II 熾焰（敵方・mecha・路線圖 S8）

交付檔案：
- public/assets_src/tensu2/ref_tensu2.png
- public/grok_assets/portrait_tensu2.png
- public/grok_assets/sd_tensu2_idle.png
- public/grok_assets/atk_tensu2_slash.mp4
- public/grok_assets/atk_tensu2_rowcannon.mp4
- public/grok_assets/def_tensu2_hit.mp4

**參考主圖** ref_tensu2.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, divine AI mecha, white and crimson armor, sleek swordswoman silhouette, twin energy katanas, flame-like light wings, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_tensu2.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of divine AI mecha, white and crimson armor, sleek swordswoman silhouette, twin energy katanas, flame-like light wings, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_tensu2_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_tensu2.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_tensu2_slash.mp4（圖生影 5～6 s，首幀＝kf_atk_tensu2.png）：
~~~text
The character on the left half of the frame, facing RIGHT, dashes forward in a blur and slashes with twin energy katanas; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_tensu2_rowcannon.mp4（圖生影 5～6 s，首幀＝kf_atk_tensu2.png）：
~~~text
The character on the left half of the frame, facing RIGHT, wings open into cannons and fire two parallel crimson beams forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_tensu2.png（16:9）：可直接沿用 kf_atk_tensu2.png。

**守方片** def_tensu2_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.31 tensu3 — 天樞 形態 III 零（敵方・mecha・路線圖 S8）

交付檔案：
- public/assets_src/tensu3/ref_tensu3.png
- public/grok_assets/portrait_tensu3.png
- public/grok_assets/sd_tensu3_idle.png
- public/grok_assets/atk_tensu3_pulse.mp4
- public/grok_assets/atk_tensu3_reset.mp4
- public/grok_assets/def_tensu3_hit.mp4

**參考主圖** ref_tensu3.png（1:1）：
~~~text
SD chibi super robot, 2-head-tall proportions, divine AI mecha, almost transparent black-and-white glitch body, cracked halo, void sphere in chest, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_tensu3.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of divine AI mecha, almost transparent black-and-white glitch body, cracked halo, void sphere in chest, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_tensu3_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_tensu3.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_tensu3_pulse.mp4（圖生影 5～6 s，首幀＝kf_atk_tensu3.png）：
~~~text
The character on the left half of the frame, facing RIGHT, void sphere pulses and a black-white shockwave expands forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_tensu3_reset.mp4（圖生影 5～6 s，首幀＝kf_atk_tensu3.png）：
~~~text
The character on the left half of the frame, facing RIGHT, raises arms, a countdown ring of glitch light forms and collapses inward, dark energy gathering; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_tensu3.png（16:9）：可直接沿用 kf_atk_tensu3.png。

**守方片** def_tensu3_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and debris, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.32 bosha — 星骸巨獸（敵方・monster・新增）

交付檔案：
- public/assets_src/bosha/ref_bosha.png
- public/grok_assets/portrait_bosha.png
- public/grok_assets/sd_bosha_idle.png
- public/grok_assets/atk_bosha_stomp.mp4
- public/grok_assets/atk_bosha_storm.mp4
- public/grok_assets/def_bosha_hit.mp4

**參考主圖** ref_bosha.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, giant many-limbed beast made of data fragments and star debris, glowing starlight cracks, glitching edges, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_bosha.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of giant many-limbed beast made of data fragments and star debris, glowing starlight cracks, glitching edges, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_bosha_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_bosha.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_bosha_stomp.mp4（圖生影 5～6 s，首幀＝kf_atk_bosha.png）：
~~~text
The character on the left half of the frame, facing RIGHT, rears up and slams its limbs forward, star debris flying; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_bosha_storm.mp4（圖生影 5～6 s，首幀＝kf_atk_bosha.png）：
~~~text
The character on the left half of the frame, facing RIGHT, shakes its body and hurls a storm of glowing fragments forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_bosha.png（16:9）：可直接沿用 kf_atk_bosha.png。

**守方片** def_bosha_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

### 3.33 bosou — 母巢（敵方・biomech・新增）

交付檔案：
- public/assets_src/bosou/ref_bosou.png
- public/grok_assets/portrait_bosou.png
- public/grok_assets/sd_bosou_idle.png
- public/grok_assets/atk_bosou_hatch.mp4
- public/grok_assets/atk_bosou_acidrain.mp4
- public/grok_assets/def_bosou_hit.mp4

**參考主圖** ref_bosou.png（1:1）：
~~~text
SD chibi creature, 2-head-tall proportions, huge stationary hive, pulsing flesh mixed with metal shell, multiple hatching openings, purple veins, facing RIGHT, full body, centered, plain flat light grey background, SRW sprite style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**頭像（怪物頭部特寫）** portrait_bosou.png（1:1 生成 → 裁 512×410）：
~~~text
Close-up head portrait of huge stationary hive, pulsing flesh mixed with metal shell, multiple hatching openings, purple veins, head facing slightly right, dark dramatic background, anime monster design, clean cel shading, no text, no letters, no watermark, no logo
~~~

**SD 地圖立繪** sd_bosou_idle.png（以參考主圖圖生圖，去背後 768×768 透明）：
~~~text
Same character as the reference image, identical design and colors, SD chibi, full body, facing RIGHT, idle battle stance, plain flat light grey background for easy cutout, no text, no letters, no watermark, no logo
~~~

**攻方片首幀** kf_atk_bosou.png（16:9，圖生圖，參考主圖）：
~~~text
Same character as the reference image, SD chibi, full body, standing on the left half of a wide 16:9 frame, facing RIGHT, ready stance, empty space on the RIGHT side (direction of attack), deep space background with a blue planet Earth horizon along the bottom edge and stars, cinematic anime mecha battle animation style, clean cel shading, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_bosou_hatch.mp4（圖生影 5～6 s，首幀＝kf_atk_bosou.png）：
~~~text
The character on the left half of the frame, facing RIGHT, hatching openings burst open and a swarm of small bugs flies forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**攻方片** atk_bosou_acidrain.mp4（圖生影 5～6 s，首幀＝kf_atk_bosou.png）：
~~~text
The character on the left half of the frame, facing RIGHT, top vents open and spray an arc of acid forward; the attack travels toward the RIGHT and exits the RIGHT edge of the frame around 4 seconds. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

**守方片首幀** kf_def_bosou.png（16:9）：可直接沿用 kf_atk_bosou.png。

**守方片** def_bosou_hit.mp4（圖生影 5～6 s）：
~~~text
The character on the left half of the frame, facing RIGHT, idles for about 1 second, then is struck from the right at about 1.2 seconds: impact flash, sparks and glowing fragments, it recoils away from the right, smoke, then recovers to its stance by about 3.5 seconds and holds still. Camera static, side view, character keeps facing RIGHT, background unchanged, no text, no letters, no watermark, no logo
~~~

---

## 4. 場景、物件與演出素材

| 檔名 | 類型 | 提示詞 |
|---|---|---|
| bg_tactics_ice.jpg | 16:9 圖 | Arctic ocean at night under green aurora, shattered ice floes and dark water, distant futuristic harbor city lights, evacuation ships, cold blue palette, top-down 3/4 view suitable as a tactics map background, no characters, no text, highly detailed anime game background |
| bg_tactics_storm.jpg | 16:9 圖 | High-altitude power plant platform above a stormy ocean at night, two tall lightning towers at north and south, dark thunderclouds, lightning bolts, rain, steel deck panels, 3/4 top-down tactics map background, no characters, no text |
| bg_tactics_canyon.jpg | 16:9 圖 | Rocky canyon entrance to an underground mecha factory, huge steel blast gates on the left side, glowing reactor core building on the right side, sandbags and steel barricades, dusk orange light, smoke, 3/4 top-down tactics map background, no characters, no text |
| bg_tactics_moon.jpg | 16:9 圖 | Far side of the moon, grey regolith with deep glowing purple chasm cracks in the center, two alien resonance reactor towers on the left side, glowing blue crystals, black starry sky with planet Earth hanging above, 3/4 top-down tactics map background, no characters, no text |
| bg_tactics_corridor.jpg | 16:9 圖 | Orbital fortress outer ring corridor in space, white and gold metal floor with crumbling holes, conveyor belts with glowing arrows, broken giant angel-wing statues, starfield and planet curve beyond, 3/4 top-down tactics map background, no characters, no text |
| bg_tactics_core.jpg | 16:9 圖 | Digital void sanctuary at the core of an AI, deep navy space with flowing white data streams, floating fragments of circuitry, hundreds of small warm orange spark lights drifting, a giant white ring structure in the distance, 3/4 top-down tactics map background, no characters, no text |
| obj_ark.png | 1:1 透明 | Isometric white and blue futuristic icebreaker ship with glowing deck lights, game prop sprite, plain flat background, no text |
| obj_tower.png / obj_tower_captured.png | 1:1 透明 | Isometric tall lightning power tower with crackling coils, game prop sprite, plain flat background / same tower glowing friendly blue |
| obj_gate.png | 1:1 透明 | Isometric huge steel blast gate set into rock, red warning lights, game prop sprite, plain flat background |
| obj_barricade.png / obj_barricade_broken.png | 1:1 透明 | Isometric steel barricade with yellow-black hazard stripes and sandbags, game prop sprite, plain flat background / same barricade destroyed into twisted rubble, smoke wisps |
| obj_factory_core.png | 1:1 透明 | Isometric glowing blue reactor core tower with pipes, sci-fi factory prop sprite, plain flat background |
| obj_reactor.png / obj_reactor_broken.png | 1:1 透明 | Isometric alien resonance reactor tower with pulsing purple core, sci-fi prop sprite, plain flat background / same reactor shattered, flickering |
| obj_debris.png | 1:1 透明 | Isometric floating cluster of broken data-crystal debris with faint white glitch glow, game prop sprite, plain flat background |
| portrait_obsidian_kai_pilot.png / portrait_inferno_kai_pilot.png | 頭像 512×410 | 以現有 portrait_obsidian_pilot.png / portrait_inferno_pilot.png 為參考圖生圖：Same pilot, now corrupted and revived by an AI, cracks of purple energy across the face and suit, glowing purple eyes, dark background, bust shot facing slightly right, SRW portrait style, no text |
| combo_gai_gou.mp4 | 圖生影 6 s（首幀＝斷嶽與金剛並排在右半邊、面向左） | Two chibi super robots side by side on the right half facing LEFT, the red one raises a giant sword while the heavy blue one charges it with golden energy 1-3s, then both dash LEFT together and the giant glowing sword slashes off the LEFT edge at 4.5s, golden shockwave, camera static, no text |
| combo_cutin_split.png | 16:9 圖 | Anime split-screen cut-in frame template, two diagonal panels with speed lines, gold and blue, empty panels for portraits, no text |
| form_change.mp4 | 圖生影 5 s（首幀＝天樞形態 I 置中） | The divine AI mecha shatters into white light and reassembles into a new form, camera static, centered, no text |
| finale_dawn_strike.mp4 | 圖生影 10 s（首幀＝五機面向左排成 V 字，背後朝陽） | Five chibi super robots in a V formation on the right half facing LEFT, their auras merge into one giant golden-orange beam of light 2-6s, the beam sweeps LEFT off-frame at 7s, white-out flash and sunrise, camera slowly pushes in, no text |
| ending_sunrise.jpg | 16:9 圖 | Five small mecha silhouettes standing on a ruined orbital ring watching sunrise over Earth, warm orange light, hopeful, anime key visual, no text |

背景與物件最後轉成 1600×900 JPG（背景）或 512×512 透明 PNG（物件）。

---

## 5. 配音表（由配音大師錄製，Build 不需要做）

- 配音一律請**配音大師**交件，附 Whisper 讀音比對＋F0 驗證；**男性角色必須是男聲**（曾發生男性外觀配到女聲）。角色之間**不共用語音**，新雜兵不得借用赫鴉的檔。
- 怪物不說話：只要吼聲／叫聲 SFX（可由配音大師或音效庫提供），下表以「吼聲」標示。
- 語音只在戰鬥 cut-in 播放；地圖上選取／移動不講話。
- 交件後跑 tools/qa/normalize_voice.sh 轉成 −16.4 LUFS，長度寫進 VOICE_LEN。
- 每台至少：武器①喊招、武器②喊招、受擊、格擋、閃避（共 5 句）。

| 檔名 | 角色 | 日文 | 中文字幕 | 上限 | 聲線／F0 |
|---|---|---|---|---|---|
| akebono_feather.mp3 | 唯 | 光の羽よ、届いて！ | 光之羽啊，傳達過去！ | 1.6s | 少女 220–280 Hz |
| akebono_aurora.mp3 | 唯 | みんな、今治します！ | 大家，我馬上治療！ | 1.6s | 同上 |
| akebono_hit_taken.mp3 | 唯 | きゃっ…まだ、平気です！ | 呀…我、還撐得住！ | 1.3s | 同上 |
| akebono_guard.mp3 | 唯 | 守りの光を！ | 守護之光！ | 1.2s | 同上 |
| akebono_evade.mp3 | 唯 | 見えてます！ | 我看得見！ | 1.0s | 同上 |
| hayate_dive.mp3 | 颯真 | 疾隼、突撃ぃ！ | 疾隼，突擊！ | 1.4s | 爽朗青年男 125–150 Hz |
| hayate_windblade.mp3 | 颯真 | 風よ、斬り裂け！ | 風啊，斬裂吧！ | 1.5s | 同上 |
| hayate_hit_taken.mp3 | 颯真 | うわっ、やるな！ | 哇，有兩下子！ | 1.2s | 同上 |
| hayate_guard.mp3 | 颯真 | この程度か！ | 就這點程度！ | 1.1s | 同上 |
| hayate_evade.mp3 | 颯真 | 遅すぎだぜ！ | 太慢了！ | 1.0s | 同上 |
| kuroshio_torpedo.mp3 | 汐里 | 全魚雷、発射！ | 全魚雷，發射！ | 1.5s | 成熟女聲 190–230 Hz |
| kuroshio_anchor.mp3 | 汐里 | 沈め、深海の錨！ | 沉下去吧，深海之錨！ | 1.8s | 同上 |
| kuroshio_hit_taken.mp3 | 汐里 | くっ…この程度で！ | 唔…這點程度！ | 1.3s | 同上 |
| kuroshio_guard.mp3 | 汐里 | 受け止める！ | 我接住了！ | 1.0s | 同上 |
| kuroshio_evade.mp3 | 汐里 | 甘いな！ | 太天真了！ | 1.0s | 同上 |
| garuga_charge.mp3 | 牙爾加 | （低吼→衝撞咆哮） | （吼聲） | 1.5s | 怪物吼聲，無台詞 |
| garuga_breath.mp3 | 牙爾加 | （吸氣→噴火咆哮） | （吼聲） | 1.8s | 同上 |
| garuga_hit_taken / _guard / _evade.mp3 | 牙爾加 | （痛吼／低吼／短吼） | — | ≤1.2s | 同上 |
| homura_dualblade.mp3 | 焔 | 燃えろ！紅蓮華乱れ斬り！ | 燃燒吧！紅蓮華亂舞斬！ | 2.0s | 豪邁男聲 110–135 Hz |
| homura_lionroar.mp3 | 焔 | 獅子よ、吠えろ！ | 獅子啊，咆哮吧！ | 1.5s | 同上 |
| homura_hit_taken.mp3 | 焔 | ぐあっ…まだまだ！ | 唔啊…還早呢！ | 1.4s | 同上 |
| homura_guard.mp3 | 焔 | 受けた！ | 接下了！ | 0.9s | 同上 |
| homura_evade.mp3 | 焔 | 見切った！ | 看穿了！ | 1.0s | 同上 |
| noa_starbeam.mp3 | 諾瓦 | 星の詠、届け。 | 星之詠，傳達吧。 | 1.5s | 中性偏女 AI 聲 200–230 Hz，帶輕微合成感（不同於澪、天樞） |
| noa_gravityring.mp3 | 諾瓦 | 重力星環、展開。 | 重力星環，展開。 | 1.6s | 同上 |
| noa_hit_taken.mp3 | 諾瓦 | 損傷、軽微。 | 損傷，輕微。 | 1.2s | 同上 |
| noa_guard.mp3 | 諾瓦 | 防御、実行。 | 防禦，執行。 | 1.1s | 同上 |
| noa_evade.mp3 | 諾瓦 | 予測、完了。 | 預測，完成。 | 1.1s | 同上 |
| rintou_frostlance.mp3 | 凜冬 | 凍てつけ！霜刃突き！ | 凍結吧！霜刃突刺！ | 1.8s | 冷峻男 105–125 Hz |
| rintou_icespear.mp3 | 凜冬 | 貫け、極寒の氷槍！ | 貫穿吧，極寒冰槍！ | 2.0s | 同上 |
| rintou_hit_taken.mp3 | 凜冬 | ぐっ…この私に傷を！ | 唔…竟敢傷我！ | 1.4s | 同上 |
| rintou_guard.mp3 | 凜冬 | 氷壁は砕けぬ！ | 冰壁不會碎！ | 1.3s | 同上 |
| rintou_awaken.mp3 | 凜冬 | 氷獄結界、展開！ | 冰獄結界，展開！ | 2.4s | 同上 |
| frostfang_claw / _shard / _hit / _guard / _evade | 霜牙獵兵 | 獲物確認！／凍てつけ！／ぐあっ！／防御！／遅い！ | 確認獵物！／凍結吧！／嘎啊！／防禦！／太慢了！ | ≤1.6s | 機械濾波男 120–150 Hz |
| shiden_plasmablade.mp3 | 雷堂 | 甘いぞ！電磁斬！ | 太天真了！電磁斬！ | 1.8s | 沙啞中年男 95–115 Hz |
| shiden_thunder.mp3 | 雷堂 | 天よ裂けろ！雷神落とし！ | 天空裂開吧！雷神落擊！ | 2.0s | 同上 |
| shiden_hit_taken.mp3 | 雷堂 | ぬう…腕を上げたな！ | 唔…本事見長了！ | 1.4s | 同上 |
| shiden_guard.mp3 | 雷堂 | 読めているぞ！ | 早就看穿了！ | 1.2s | 同上 |
| shiden_evade.mp3 | 雷堂 | 遅い！ | 太慢！ | 0.9s | 同上 |
| raihayabusa_* ×5 | 雷隼 | 電子音：ロック／発射／被弾／防御／回避 | 鎖定／發射／中彈／防禦／迴避 | ≤1.2s | 電子合成音效 |
| siegegun_fire / _shotgun / _hit / _guard / _evade | 破城重砲 | 砲撃開始！／散弾、撃て！／被弾！／装甲で受ける！／回避！ | 開始砲擊！／霰彈，發射！／中彈！／用裝甲擋！／迴避！ | ≤1.5s | 中年男低音 110–130 Hz |
| houzan_fist.mp3 | 崩山 | 砕けろォ！震地拳！ | 粉碎吧！震地重拳！ | 1.8s | 粗獷低沉男 85–105 Hz |
| houzan_cannon.mp3 | 崩山 | 跡形もなく消えろ！滅城砲！ | 消失得無影無蹤！滅城巨砲！ | 2.2s | 同上 |
| houzan_hit_taken.mp3 | 崩山 | 効かんなァ！ | 不痛不癢！ | 1.2s | 同上 |
| houzan_guard.mp3 | 崩山 | 鉄壁よ！ | 鐵壁！ | 1.0s | 同上 |
| houzan_regen.mp3 | 崩山 | まだまだァ！ | 還早得很！ | 1.2s | 同上 |
| hakugei_broadside / _ram / _hit / _guard / _evade | 白鯨艦長 | 全砲門、開け！／鯨落とし！／損傷報告！／防御展開！／面舵！ | 全砲門，開火！／鯨落！／損傷回報！／展開防禦！／右轉舵！ | ≤1.6s | 冷淡男聲 100–120 Hz＋艦內廣播濾鏡 |
| voidguard_* ×5 | 虛空守衛 | 侵入者排除／発射／損傷／防御態勢／回避 | 排除入侵者／發射／損傷／防禦態勢／迴避 | ≤1.4s | 冰冷女性系統音 190–220 Hz |
| abyss_* ×5 | 阿比斯 | 咆哮（裂爪／坍縮／受擊／防禦／召喚） | （咆哮） | ≤2.0s | 怪獸失真低吼 70–90 Hz |
| judgeeye_* ×5 | 審判之眼 | 電子音 | — | ≤1.0s | 電子合成 |
| metatron_wing.mp3 | 梅塔特隆 | 裁きの羽を受けよ。 | 承受審判之羽吧。 | 1.8s | 中性空靈男 130–150 Hz＋殘響 |
| metatron_halo.mp3 | 梅塔特隆 | 天罰の光輪、顕現。 | 天罰光輪，顯現。 | 2.0s | 同上 |
| metatron_hit_taken / _guard / _evade | 梅塔特隆 | 無駄だ／愚かな／遅い | 沒用的／愚蠢／太慢 | ≤1.2s | 同上 |
| angelweapon_* ×5 | 天使兵器 | 排除します／浄化／損傷／防御／回避 | 排除／淨化／損傷／防禦／迴避 | ≤1.3s | 無機質合成聲 |
| tensu_beam / _cross / _slash / _rowcannon / _pulse / _form2 / _form3 / _hit_taken / _guard / _evade | 天樞 | 見路線圖 §8 配音表 | 同左 | ≤2.4s | 冷靜女性系統音 180–210 Hz |
| hyoga / hyokaku / raikurage / arashiryuu / ganchu / tsukigumo / kuuhachi / getsuei / kurogane / shokushu / bosha / bosou：<id>_atk1 / _atk2 / _hit / _guard / _evade | 怪物 | 吼聲、嘶鳴、電擊嗡鳴、蟲鳴（無台詞） | （吼聲） | ≤1.8s | 怪物／怪獸 SFX，每個物種音色不同 |
| support_attack_<ally> / support_defend_<ally> / counter_<ally> | 所有我方（含新 6 名） | 援護する！／私が受ける！／反撃だ！ 等各自一句 | 我來援護！／我來擋！／反擊！ | ≤1.0s | 各自本人聲線 |

---

## 6. 製作規則

1. **生成工具**：圖片與影片一律用**使用者自己的 Grok Imagine 帳號**（grok.com/imagine，共用 box 瀏覽器中已登入的 Hl2dm 帳號）。**不要用 bot 自己的 GenerateImage / GenerateVideo 額度**。靜態圖若 Grok 失敗，可用 GPT 圖像（Codex 或即夢）作為備援；影片仍以 Grok Imagine 圖生影為主。
2. **一致性**：每個單位先做參考主圖 ref_<id>.png，存到 public/assets_src/<id>/；之後 SD 立繪、首幀都用它做圖生圖參考，影片再用首幀圖生影。頭像用 ref_<id>_pilot.png。每批完成後把同一單位的頭像、SD、攻方片、守方片截圖排成一列，確認是同一個角色。
3. **去背**：SD 立繪與物件用 rembg（tools/qa/sd_v3.py）去背，輸出透明 PNG；檢查邊緣沒有殘留背景、沒有缺肢。
4. **朝向**：我方一律面向左、敵方一律面向右（SD、攻方片、守方片都一樣）。若生成結果反向，優先重生；只有 SD 立繪在確認是左右對稱設計時才可水平翻轉。
5. **QA 清單（每個檔案）**：
   - 朝向正確；角色完整入鏡、沒被裁掉。
   - 沒有文字、字幕、浮水印、標誌。
   - 駕駛員性別與設定一致（外觀）；頭像與 SD 配色一致。
   - 影片：攻方片的攻擊確實飛出正確一側的邊緣；守方片前段有待機、被打方向正確、結尾回到站姿（方便切 guard / evade 窗）；沒有鏡頭亂晃或變形。
   - 規格：影片 1280×544 H.264 yuv420p faststart、音軌 −20 dB；頭像 512×410；SD 768×768 透明。
   - 檔名完全符合本文件。
6. **審圖**：每批做一張拼圖（contact sheet），交 Claude 及／或 Gemini 審，目標 **8/10 以上**；不到就重生或修正後再審。
7. **測試靜音**：任何自動化瀏覽器測試都要 --mute-audio；測完關掉自己開的伺服器（process group）。
8. **不要動使用者電腦**，也不要碰其上的 7866 / 8765 / 8199 / 8088 埠；所有工作在 box 上進行。
9. **不覆蓋既有素材**：不要改動或刪除 public/grok_assets 中現有檔案。
10. 單檔 < 95 MB；不要提交任何本機絕對路徑或金鑰。

---

## 7. 批次順序、交件位置與進度標記

### 7.1 批次

| 批次 | 內容 | 單位數 |
|---|---|---|
| A | 第 3 關：akebono、rintou、frostfang、hyoga、hyokaku；bg_tactics_ice、obj_ark | 5 |
| B | 第 4 關：hayate、kuroshio、shiden、raihayabusa、raikurage、arashiryuu；bg_tactics_storm、obj_tower×2 | 6 |
| C | 第 5 關：garuga、homura、houzan、siegegun、ganchu、hakugei；bg_tactics_canyon、路障／工廠／閘門物件 | 6 |
| D | 第 6 關：abyss、voidguard、tsukigumo、kuuhachi、getsuei、bosou；bg_tactics_moon、反應爐物件、合體片 | 6 |
| E | 第 7 關：noa、metatron、judgeeye、kurogane、shokushu；黑曜改／紅蓮改頭像；bg_tactics_corridor | 5 |
| F | 第 8 關：tensu1、tensu2、tensu3、angelweapon、bosha；bg_tactics_core、obj_debris、形態轉換、終局片、結局圖 | 5 |

每批流程：參考主圖 → 頭像＋SD → 首幀 → 攻方片×2＋守方片 → 轉檔／去背 → QA 清單 → 拼圖送審 → 更新 manifest 與下方進度表 → commit & push。

### 7.2 交件位置

- 成品：public/grok_assets/（程式實際讀取的資料夾，檔名見 §1、§3）。
- 參考主圖與原始下載：public/assets_src/<id>/。
- 清單：public/grok_assets/assets_manifest.json（本 repo 已放好初始版本，所有項目 status 為 todo）。每完成一個檔案就更新對應項目：

~~~json
{
  "version": 1,
  "units": {
    "akebono": {
      "side": "ally",
      "files": {
        "ref": { "path": "assets_src/akebono/ref_akebono.png", "status": "todo" },
        "portrait": { "path": "grok_assets/portrait_akebono_pilot.png", "status": "todo" },
        "sd": { "path": "grok_assets/sd_akebono_idle.png", "status": "todo" },
        "atk_feather": { "path": "grok_assets/atk_akebono_feather.mp4", "status": "todo", "vStart": null, "vCut": null },
        "atk_aurora": { "path": "grok_assets/atk_akebono_aurora.mp4", "status": "todo", "vStart": null, "vCut": null },
        "def_hit": { "path": "grok_assets/def_akebono_hit.mp4", "status": "todo", "vImpact": null }
      },
      "review": null
    }
  }
}
~~~

- status 可用：todo / generated / processed / approved / rejected。review 填審圖分數，例如 "claude 8.5"。
- vStart / vCut / vImpact：Build 看片後填建議秒數（可留 null，由接程式的人決定）。
- 路徑相對於 public/。

### 7.3 進度表（Build 每完成一項就把 ☐ 改成 ☑，並註明審圖分數）

| 批次 | id | 參考 | 頭像 | SD | 攻① | 攻② | 守 | 審圖 |
|---|---|---|---|---|---|---|---|---|
| A | akebono | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| A | rintou | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| A | frostfang | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| A | hyoga | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| A | hyokaku | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| B | hayate | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| B | kuroshio | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| B | shiden | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| B | raihayabusa | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| B | raikurage | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| B | arashiryuu | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| C | garuga | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| C | homura | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| C | houzan | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| C | siegegun | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| C | ganchu | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| C | hakugei | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| D | abyss | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| D | voidguard | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| D | tsukigumo | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| D | kuuhachi | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| D | getsuei | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| D | bosou | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| E | noa | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| E | metatron | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| E | judgeeye | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| E | kurogane | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| E | shokushu | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| F | tensu1 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| F | tensu2 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| F | tensu3 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| F | angelweapon | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| F | bosha | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |

場景與物件：bg_tactics_ice ☐ bg_tactics_storm ☐ bg_tactics_canyon ☐ bg_tactics_moon ☐ bg_tactics_corridor ☐ bg_tactics_core ☐ obj_ark ☐ obj_tower ☐ obj_tower_captured ☐ obj_gate ☐ obj_barricade ☐ obj_barricade_broken ☐ obj_factory_core ☐ obj_reactor ☐ obj_reactor_broken ☐ obj_debris ☐ portrait_obsidian_kai_pilot ☐ portrait_inferno_kai_pilot ☐ combo_gai_gou ☐ combo_cutin_split ☐ form_change ☐ finale_dawn_strike ☐ ending_sunrise ☐

