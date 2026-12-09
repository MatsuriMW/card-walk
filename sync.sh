#!/bin/zsh
# 维护者用：src/ 为唯一源码正本。改完跑这个：
#   跑单测并构建 main.js → 拷进主库 .obsidian/plugins/card-walk/，有改动就把版本号加一（manifest.json、versions.json，主库一起改），
#   再提交、推送。推送后 GitHub Actions 按 Obsidian 的格式发 Release。
# 用法：./sync.sh "改了什么"      说明里某一行的末尾写 #minor / #major 升大版本（1.0.3 → 1.1.0 / 2.0.0）
set -e
R="${0:A:h}"
MSG="${1:-同步}"
cd "$R"

DST="${CARD_WALK_DST:-${CARD_WALK_SRC:-$HOME/Library/Mobile Documents/iCloud~md~obsidian/Documents/马自立/.obsidian/plugins/card-walk}}"
npm run lint
npm test
npm run build
mkdir -p "$DST"
cp "$R/main.js" "$R/styles.css" "$DST/"

if ! git diff --quiet HEAD -- main.js styles.css 2>/dev/null || [ -n "$(git status --porcelain main.js styles.css)" ]; then
  python3 - "$MSG" "$DST/manifest.json" <<'PY'
import json, re, sys
msg, vault_manifest = sys.argv[1], sys.argv[2]
m = json.load(open("manifest.json"))
major, minor, patch = (int(x) for x in m["version"].split("."))
if re.search(r"#major\s*$", msg, re.M): major, minor, patch = major + 1, 0, 0
elif re.search(r"#minor\s*$", msg, re.M): minor, patch = minor + 1, 0
else: patch += 1
m["version"] = f"{major}.{minor}.{patch}"
text = json.dumps(m, indent=2, ensure_ascii=False) + "\n"
open("manifest.json", "w").write(text)
open(vault_manifest, "w").write(text)
v = json.load(open("versions.json"))
v[m["version"]] = m["minAppVersion"]
open("versions.json", "w").write(json.dumps(v, indent=2) + "\n")
p = json.load(open("package.json"))
p["version"] = m["version"]
open("package.json", "w").write(json.dumps(p, indent=2) + "\n")
print("版本号 →", m["version"])
PY
else
  cp "$R/manifest.json" "$DST/manifest.json"
fi

python3 "$HOME/claude/obsidian-plugins/redact.py" "$R" --check
git add -A
git diff --cached --quiet && { echo "没有改动"; exit 0; }
git commit -q -m "$MSG"
git push -q
echo "已推送：$(git log -1 --format='%h %s')"
