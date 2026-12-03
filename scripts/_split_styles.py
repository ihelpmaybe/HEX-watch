"""Split src/styles.css into styles/{base,chrome,panels,stakes}.css on rule boundaries."""
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "src"
src = root / "styles.css"
text = src.read_text(encoding="utf-8")
if text.lstrip().startswith("@import") and "styles/base" in text:
    raise SystemExit("already split")

lines = text.splitlines(keepends=True)
cuts = [
    ("styles/base.css", 1, 696),
    ("styles/chrome.css", 697, 1399),
    ("styles/panels.css", 1400, 2094),
    ("styles/stakes.css", 2095, len(lines)),
]
(root / "styles").mkdir(exist_ok=True)
for name, a, b in cuts:
    chunk = "".join(lines[a - 1 : b])
    first = next((ln for ln in chunk.splitlines() if ln.strip()), "")
    if first.startswith((" ", "\t")) and not first.lstrip().startswith(("/*", "*")):
        raise SystemExit(f"{name} mid-rule: {first!r}")
    (root / name).write_text(f"/* from styles.css L{a}-{b} */\n" + chunk, encoding="utf-8")
    print(name, len(chunk.splitlines()), first[:50])

src.write_text(
    "\n".join(
        [
            '@import url("./styles/base.css");',
            '@import url("./styles/chrome.css");',
            '@import url("./styles/panels.css");',
            '@import url("./styles/stakes.css");',
            "",
        ]
    ),
    encoding="utf-8",
)
print("ok")
