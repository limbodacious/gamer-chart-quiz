# What kind of gamer are you?

A one-page quiz built on an old /v/ (4chan video game board) chart. The chart sorts 225 games into a grid: 15 rows for what kind of game or gamer it is, and 15 columns for why people play it. Tap the games you've played, press Results, and the page says which row and column you lean toward, with a bar chart of each.

- Works offline as one file: open `index.html` in any browser.
- Your picks are saved in your browser. **Copy link to my results** puts them in the link (after `#p=`), so a friend who opens it sees your results.
- Five of the chart's labels were slurs or crude words; they are renamed here. See `GLOSSARY.md` for what every label means.
- No cover art, only titles. Game names belong to their owners.

## Files

| File | What it is |
|---|---|
| `index.html` | The quiz. Generated: don't edit it by hand |
| `src/template.html` | The page's layout, style and code |
| `data/games.csv` | The 225 games: `row, column, title, confidence` (one row per grid cell) |
| `data/make_csv.py` | Writes `games.csv` from the hand transcription |
| `data/glossary.json` | What each label means |
| `build.py` | Puts the data into the template and writes `index.html` and `GLOSSARY.md` |
| `GLOSSARY.md` | Every label in plain words |

## Change something

1. Edit `data/make_csv.py` (a game), `data/glossary.json` (a meaning) or `src/template.html` (the page).
2. Run `python data/make_csv.py` (only if you changed a game), then `python build.py`.
3. Open `index.html` to check.

## Data notes

- Titles were read from the image by hand. 210 are high confidence, 11 medium, 4 unidentified (shown with "(?)").
- Source: posted on X by @Everice15 on 2026-12-14, who said it came from /v/ "like 2022". It can't be older than mid-2023: it includes *Super Mario Bros. Wonder*, whose box art was first shown in June 2023.
