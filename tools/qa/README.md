# tools/qa — 驗證與素材處理腳本

這些是實際用來做出並驗證目前版本的腳本（已把機器上的絕對路徑改成環境變數）。

| 變數 | 預設 | 用途 |
|---|---|---|
| `STEEL_REPO` | 本 repo 根目錄 | 原始碼（vite preview 的 cwd） |
| `STEEL_PUBLISH` | `../steel-soul-grok-play` | 發佈用 Pages repo 的本機 clone（測試直接跑這份打包結果） |
| `STEEL_WORK` | `../steel_grok_gen` | 工作資料夾：原始素材、截圖、驗證輸出（不進 git） |
| `CHROME` | `/usr/bin/google-chrome` | Playwright 用的 Chrome |

| 檔案 | 用途 |
|---|---|
| `verify_v3.py mod` | 模組模式：讀 `__BATTLE_DIRECTOR__.timing()` 全表＋逐一播放新組合，檢查兩句語音都完整播完、不重疊、守方語音落在命中幀、BGM 有 duck、SFX 有響、0 JS 錯誤 0 個 404 |
| `verify_v3.py battle` | 棋盤：關卡切換、第 2 關內容、精神指令扣 SP、雙刃斬＋撤退、頭目覺醒＋十字預警＋發射、敵方回合 cut-in 語音（需 `?debug=1`） |
| `verify_v2.py` | 上一版（金剛／黑曜）完整棋盤＋模組測試，可當寫新測試的範本 |
| `proc_v3.py` | Grok Imagine 原始影片 → 1280×544 H.264 yuv420p faststart，音軌 −20 dB，背景圖/頭像縮放 |
| `sd_v3.py` | SD 二頭身去背立繪（rembg）＋朝向檢查 |
| `normalize_voice.sh` | 配音交件 → −16.4 LUFS，印出 VOICE_LEN 用的長度 |
| `norm_obs_male.py` / `gen_voices_v3_temp.py` | 舊的語音處理／暫時語音生成範例（暫時語音只能當佔位，正式一定要配音大師交件） |

所有瀏覽器測試一律 `--mute-audio`；測試完一定要把 vite preview 用 process group 關掉（腳本 finally 已處理）。
