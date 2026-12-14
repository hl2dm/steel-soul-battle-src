"""dja.py KEY TITLE X PROMPT_FILE [--ref node:ID ...]  -> public/voice/KEY.(ext)"""
import json, subprocess, sys
from pathlib import Path
import os
EXE = os.environ.get("DREAMINA_CLI", "dreamina-canvas")
ROOT = Path(__file__).resolve().parents[1]
PID = json.loads((ROOT / "dreamina_state.json").read_text(encoding="utf-8"))["canvasId"]; OUT = ROOT / "public" / "voice"; OUT.mkdir(exist_ok=True)
LOG = ROOT / ".voice_state" / (sys.argv[1] + ".json"); LOG.parent.mkdir(exist_ok=True)
key, title, x, pf = sys.argv[1:5]; rest = sys.argv[5:]
def cli(*a):
    p = subprocess.run([EXE, "--format", "json", "--non-interactive", *a], capture_output=True, text=True, encoding="utf-8")
    d = json.loads(p.stdout)
    if not d.get("ok"): raise SystemExit("CLI error: " + json.dumps(d, ensure_ascii=False)[:1500])
    return d["data"]
st = json.loads(LOG.read_text(encoding="utf-8")) if LOG.exists() else {}
if key in st and st[key].get("file"): print("[cached]", key, st[key]); raise SystemExit(0)
if key in st: raise SystemExit(f"{key} already submitted (node {st[key]}); not resubmitting")
r = cli("--yes", "node", "create", "audio", "--project-id", PID, "--title", title, "--x", x, "--y", "4900",
        "--mode", "tts", "--model", "seed_audio_v1", "--scenario", "omni-dubbing",
        "--prompt", Path(pf).read_text(encoding="utf-8").strip(), *rest,
        "--run", "--wait", "--credit-ceiling", "40", "--timeout", "8m")
st = json.loads(LOG.read_text(encoding="utf-8")) if LOG.exists() else {}
st[key] = {"raw": json.dumps(r, ensure_ascii=False)[:3000]}; LOG.write_text(json.dumps(st, ensure_ascii=False, indent=1), encoding="utf-8")
print("ok", key)
