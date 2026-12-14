# What kind of gamer are you?

A one-page quiz built on an old /v/ (4chan video game board) chart. Its 15 rows describe kinds of games or gamers, and its 15 columns describe why people play. Tap the games you've played, press Results, and the page says which row and column you lean toward, with a bar chart of each.

- Open `index.html` in any browser. The quiz works offline and shows letter placeholders when cover art is unavailable.
- Your picks are saved in your browser. **Copy link to my results** puts them in the link (after `#p=`), so a friend who opens it sees your results.
- Five of the chart's labels were slurs or crude words; they are renamed here. See `GLOSSARY.md` for what every label means.
- Game metadata and cover art come from IGDB. Cover images load from IGDB's image server.

## Files

| File | What it is |
|---|---|
| `index.html` | The quiz. Generated: don't edit it by hand |
| `src/template.html` | The page's layout, style and code |
| `data/games.csv` | The 225 chart entries with `row, column, title, confidence` (one row per grid cell) |
| `data/make_csv.py` | Writes `games.csv` from the hand transcription |
| `data/glossary.json` | What each label means |
| `data/igdb.json` | Cached IGDB matches, metadata and cover IDs |
| `build.py` | Puts the data into the template and writes `index.html` and `GLOSSARY.md` |
| `GLOSSARY.md` | Every label in plain words |

## Change something

1. Edit `data/make_csv.py` (a game), `data/glossary.json` (a meaning) or `src/template.html` (the page).
2. Run `npm ci` to install the build dependencies. Run `python data/make_csv.py` if you changed a game, then run `python build.py`.
3. Open `index.html` to check.

## Data notes

- All 225 entries are identified, with 215 high-confidence and 10 medium-confidence readings. The “Charts?” caption sits outside the grid. Kino × FOTM shows a miniature of the chart itself, directly above My Summer Car.
- Source: posted on X by @Everice15 on 2026-12-14, who said it came from /v/ "like 2022". It can't be older than mid-2023: it includes *Super Mario Bros. Wonder*, whose box art was first shown in June 2023.
