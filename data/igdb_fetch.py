"""igdb_fetch.py - looks up all 225 chart games on IGDB and writes data/igdb.json plus data/igdb-review.md.
Usage: python data/igdb_fetch.py            (needs IGDB_CLIENT_ID and IGDB_CLIENT_SECRET in .env)
       python data/igdb_fetch.py --only 12 40   (re-fetch some cell numbers)
Keeps: IGDB id, name, first release year, genres, platforms, developer, link and cover image id.
Also prints the newest release date among exact matches: the earliest the chart can exist.
2026-12-14. Why: one script, not an agent, for the part that is right or wrong; the igdb-matcher agent handles doubtful rows."""
import csv, json, pathlib, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

root = pathlib.Path(__file__).resolve().parent.parent
OUT, REVIEW = root / "data/igdb.json", root / "data/igdb-review.md"
SKIP = re.compile(r"^(Unidentified|A /v/ chart)", re.I)
FIELDS = ("name,slug,url,first_release_date,genres.name,themes.name,platforms.abbreviation,"
          "involved_companies.company.name,involved_companies.developer,total_rating_count,cover.image_id")

def env():
    if not (root / ".env").exists(): sys.exit("No .env yet: copy .env.example to .env and fill in the Twitch app's ID and secret.")
    vals = {}
    for line in (root / ".env").read_text(encoding="utf-8").splitlines():
        k, _, v = line.partition("=")
        if k.strip() and not k.startswith("#"): vals[k.strip()] = v.strip()
    if not vals.get("IGDB_CLIENT_ID") or not vals.get("IGDB_CLIENT_SECRET"):
        sys.exit("Fill IGDB_CLIENT_ID and IGDB_CLIENT_SECRET in .env (see .env.example).")
    return vals["IGDB_CLIENT_ID"], vals["IGDB_CLIENT_SECRET"]

def token(cid, secret):
    q = urllib.parse.urlencode({"client_id": cid, "client_secret": secret, "grant_type": "client_credentials"})
    with urllib.request.urlopen(urllib.request.Request("https://id.twitch.tv/oauth2/token?" + q, method="POST"), timeout=30) as r:
        return json.load(r)["access_token"]

def query(cid, tok, body):
    req = urllib.request.Request("https://api.igdb.com/v4/games", data=body.encode(), method="POST",
                                 headers={"Client-ID": cid, "Authorization": "Bearer " + tok, "Accept": "application/json"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(1 + attempt); continue
            raise
    raise RuntimeError("IGDB kept rate-limiting")

def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\((game|atari|doom mod|\d{4})\)", "", s)
    return re.sub(r"[^a-z0-9]+", " ", s).strip()

def slim(g):
    devs = [c["company"]["name"] for c in g.get("involved_companies", []) if c.get("developer") and "company" in c]
    ts = g.get("first_release_date")
    return {"igdb_id": g["id"], "name": g["name"], "url": g.get("url"),
            "released": datetime.fromtimestamp(ts, timezone.utc).date().isoformat() if ts else None,
            "genres": [x["name"] for x in g.get("genres", [])], "themes": [x["name"] for x in g.get("themes", [])],
            "platforms": [x.get("abbreviation") for x in g.get("platforms", []) if x.get("abbreviation")],
            "developer": devs[:2], "popularity": g.get("total_rating_count", 0),
            "cover": (g.get("cover") or {}).get("image_id")}

def main():
    cid, secret = env(); tok = token(cid, secret)
    games = list(csv.DictReader((root / "data/games.csv").open(encoding="utf-8")))
    only = {int(x) for x in sys.argv[sys.argv.index("--only") + 1:]} if "--only" in sys.argv else None
    out = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() and only else {}
    for i, g in enumerate(games):
        if only is not None and i not in only: continue
        rec = {"cell": i, "row": g["row"], "column": g["column"], "title": g["title"], "confidence": g["confidence"]}
        if SKIP.match(g["title"]):
            rec.update(match="skip"); out[str(i)] = rec; continue
        search = re.sub(r"\s*\((game|atari|doom mod)\)", "", g["title"], flags=re.I).replace('"', "")
        hits = query(cid, tok, f'search "{search}"; fields {FIELDS}; limit 8;')
        time.sleep(0.26)  # IGDB allows 4 requests a second
        cands = [slim(h) for h in hits]
        exact = [c for c in cands if norm(c["name"]) == norm(g["title"])]
        if exact:
            pick = max(exact, key=lambda c: c["popularity"]); rec.update(match="exact", **pick)
        elif cands:
            rec.update(match="review", **cands[0])
        else:
            rec.update(match="none")
        rec["candidates"] = [{k: c[k] for k in ("igdb_id", "name", "released")} for c in cands if c["igdb_id"] != rec.get("igdb_id")][:5]
        out[str(i)] = rec
        print(f"{i:3} {rec['match']:6} {g['title']} -> {rec.get('name', '')}")
    # Hand-picked fixes from data/igdb-overrides.json (set by the igdb-matcher agent): {"<cell>": <igdb_id or null>}
    ov_path = root / "data/igdb-overrides.json"
    overrides = json.loads(ov_path.read_text(encoding="utf-8")) if ov_path.exists() else {}
    for cell, igdb_id in overrides.items():
        if cell not in out or (only is not None and int(cell) not in only): continue
        if igdb_id is None:
            rec = out[cell]
            out[cell] = {key: rec[key] for key in ("cell", "row", "column", "title", "confidence")}
            out[cell].update(match="null", candidates=[])
            continue
        hits = query(cid, tok, f"where id = {int(igdb_id)}; fields {FIELDS};")
        time.sleep(0.26)
        if not hits: sys.exit(f"Override for cell {cell}: IGDB id {igdb_id} not found")
        out[cell].update(match="override", **slim(hits[0]))
        out[cell]["candidates"] = [c for c in out[cell]["candidates"] if c["igdb_id"] != igdb_id]
    OUT.write_text(json.dumps(dict(sorted(out.items(), key=lambda kv: int(kv[0]))), ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")

    recs = list(out.values())
    lines = ["# IGDB matches to check", "", "Generated by `data/igdb_fetch.py`. `review` = no exact name match, so the first search hit was taken; `none` = nothing found. Fix a row by setting `igdb_id` in `data/igdb-overrides.json` (the igdb-matcher agent does this).", "",
             "| Cell | Row | Column | Chart title | Picked | Released | Match |", "|---|---|---|---|---|---|---|"]
    for r in recs:
        if r["match"] in ("review", "none"):
            lines.append(f"| {r['cell']} | {r['row']} | {r['column']} | {r['title']} | {r.get('name', '')} | {r.get('released') or ''} | {r['match']} |")
    dated = [r for r in recs if r["match"] == "exact" and r.get("released")]
    newest = sorted(dated, key=lambda r: r["released"])[-5:]
    lines += ["", "## Earliest the chart can exist", "", "Newest releases among exact matches (an unreleased game in the chart may only have been announced: check these by hand):", ""]
    lines += [f"- {r['released']}: {r['name']} (cell {r['cell']})" for r in reversed(newest)]
    REVIEW.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    counts = {m: sum(r["match"] == m for r in recs) for m in ("exact", "override", "null", "review", "none", "skip")}
    print("done:", counts, "| newest exact release:", newest[-1]["released"] if newest else None)

if __name__ == "__main__":
    main()
