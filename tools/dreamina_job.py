"""Create + approve + run + wait + download one Dreamina node. Usage:
dj.py image|video KEY TITLE X Y PROMPT_FILE [--ref node:ID ...] [--extra FLAG VALUE ...]"""
import json, subprocess, sys, uuid
from pathlib import Path
import os
EXE = os.environ.get("DREAMINA_CLI", "dreamina-canvas")
ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / "dreamina_state.json"; OUT = ROOT / "public" / "dreamina_assets"
def cli(*a, ok=True):
    p = subprocess.run([EXE, "--format", "json", "--non-interactive", *a], capture_output=True, text=True, encoding="utf-8")
    d = json.loads(p.stdout)
    if ok and not d.get("ok"): raise SystemExit("CLI error: " + json.dumps(d, ensure_ascii=False)[:1500])
    return d.get("data", d)
kind, key, title, x, y, pf = sys.argv[1:7]; rest = sys.argv[7:]
refs, extra = [], []
i = 0
while i < len(rest):
    if rest[i] == "--ref": refs += ["--ref", rest[i+1]]; i += 2
    else: extra += [rest[i]]; i += 1
state = json.loads(STATE.read_text(encoding="utf-8")); pid = state["canvasId"]
bucket = state["images" if kind == "image" else "videos"]; rec = bucket.setdefault(key, {})
def save():
    cur = json.loads(STATE.read_text(encoding="utf-8"))
    cur["images" if kind == "image" else "videos"][key] = rec
    STATE.write_text(json.dumps(cur, ensure_ascii=False, indent=2), encoding="utf-8")
def adopt():
    """Record lost? Re-attach to the node already on the canvas (matched by exact title) instead of paying twice."""
    import time
    f = cli("node", "find", "--project-id", pid, "--name", title, "--type", kind)
    hits = [n for n in (f.get("nodes") or f.get("items") or []) if n.get("title") == title]
    if not hits: return False
    nid = hits[-1]["nodeId"]; rec["nodeId"] = nid; rec["submitted"] = True; rec["adopted"] = True
    for _ in range(140):
        n = cli("node", "show", "--project-id", pid, "--node-id", nid)["nodes"][0]["node"]
        if n.get("status") == "success":
            rid = n["resources"][0]["resourceId"]; ext = ".png" if kind == "image" else ".mp4"; dest = OUT / (key + ext)
            if dest.exists(): dest.unlink()
            cli("resource", "download", rid, "--project-id", pid, "--output", str(dest))
            rec.update(selectedResourceId=rid, localFile=key + ext, runState="succeeded"); save()
            print(f"[done/adopted] {key} node={nid} file={rec['localFile']}"); raise SystemExit(0)
        if n.get("status") in ("failed", "canceled"): raise SystemExit(f"[adopted node {nid} ended {n.get('status')}] not resubmitting automatically")
        time.sleep(15)
    raise SystemExit("still running: " + nid)
if not rec.get("nodeId"): adopt()
if not rec.get("nodeId"):
    r = cli("node", "create", kind, "--project-id", pid, "--title", title, "--prompt", Path(pf).read_text(encoding="utf-8").strip(),
            "--x", x, "--y", y, *extra, *refs)
    rec["nodeId"] = (r.get("node") or {}).get("nodeId") or r.get("nodeId"); rec["submitId"] = str(uuid.uuid4()); save()
nid = rec["nodeId"]
if rec.get("runState") != "succeeded":
    if not rec.get("submitted"):
        q = cli("node", "quote", "--project-id", pid, "--node-id", nid); cost = q["totalMaxCredits"]
        print(f"[quote] {key}: {cost} credits", flush=True)
        args = ["node", "run", "--project-id", pid, "--node-id", nid, "--submit-id", rec["submitId"]]
        if q.get("confirmationRequired"):
            c = cli("--yes", "node", "confirm", "--project-id", pid, "--node-id", nid, "--credit-ceiling", str(cost))
            args += ["--credit-token", c["creditConfirmationToken"]]
        cli(*args); rec["submitted"] = True; rec["maxCredits"] = cost; save()
    w = cli("operation", "wait", rec["submitId"], "--project-id", pid, "--timeout", "9m")
    if w.get("state") != "succeeded": raise SystemExit("not finished: " + json.dumps(w, ensure_ascii=False)[:800])
    rid = w["resources"][0]["resourceId"]; ext = ".png" if kind == "image" else ".mp4"; dest = OUT / (key + ext)
    if dest.exists(): dest.unlink()
    cli("resource", "download", rid, "--project-id", pid, "--output", str(dest))
    rec.update(selectedResourceId=rid, localFile=key + ext, runState="succeeded"); save()
print(f"[done] {key} node={nid} file={rec['localFile']}")
