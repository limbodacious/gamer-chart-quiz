"""build.py - builds index.html (the quiz, one self-contained file) and GLOSSARY.md
from data/games.csv, data/glossary.json and src/template.html.
Usage: python build.py   (from the project folder). 2026-12-14.
Why: the CSV and JSON stay the one source of truth; the page and glossary are generated."""
import csv, json, pathlib
root = pathlib.Path(__file__).parent
rows_csv = list(csv.DictReader((root / "data/games.csv").open(encoding="utf-8")))
rows = list(dict.fromkeys(r["row"] for r in rows_csv))
cols = list(dict.fromkeys(r["column"] for r in rows_csv))
assert len(rows_csv) == len(rows) * len(cols) == 225
games = [[r["title"], r["confidence"]] for r in rows_csv]
gl = json.loads((root / "data/glossary.json").read_text(encoding="utf-8"))
data = json.dumps({"rows": rows, "cols": cols, "games": games}, ensure_ascii=False, separators=(",", ":"))
html = (root / "src/template.html").read_text(encoding="utf-8")
assert html.count("/*DATA*/null") == 1 and html.count("/*GLOSS*/null") == 1
html = html.replace("/*DATA*/null", data).replace("/*GLOSS*/null", json.dumps({"columns": gl["columns"], "rows": gl["rows"]}, ensure_ascii=False))
(root / "index.html").write_text(html, encoding="utf-8", newline="\n")

md = ["# Glossary", "", "Every label on the chart in plain words. Five labels that were slurs or crude words on the original chart are renamed.",
      "Meanings are common 4chan usage from general knowledge, not checked against a source. \"Guess\" means the chart's reason for a group isn't clear.", ""]
for part, title in (("columns", "Columns (why people play it)"), ("rows", "Rows (what kind of game or gamer)")):
    md += [f"## {title}", "", "| Label | Meaning |", "|---|---|"]
    for k, v in gl[part].items():
        md.append(f"| {k} | {v['meaning']} |")
    md.append("")
md += ["## Other words", "", "| Word | Meaning |", "|---|---|",
       "| /v/ | 4chan's video game board. |",
       "| Charts? | The chart's corner caption. /v/ threads ask for \"charts\": grids that sort games into categories. |",
       "| Chart | Here, a grid with one label across the top and one down the side; each square answers \"which game is both?\" |", ""]
(root / "GLOSSARY.md").write_text("\n".join(md), encoding="utf-8", newline="\n")
print("built index.html", len(html), "bytes; GLOSSARY.md")
