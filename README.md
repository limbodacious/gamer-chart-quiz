# What kind of gamer are you?

A one-page quiz built on an old /v/ (4chan video game board) chart. Its 15 rows describe kinds of games or gamers, and its 15 columns describe why people play. Tap the games you've played, press Results, and the page says which row and column you lean toward, with a bar chart of each.

- Open `index.html` with `assets/` beside it. Choose **Rows** or **Columns**. Each page shows the label and its meaning. Click or tap games to mark them played. Jump between groups or search by title. Your browser saves the direction, position and picks.
- After five picks, **Results** shows a reaction for each leading row and column, or a tie. The small grid maps your picks. **Change my picks** lets you return to the same page or switch direction and start at the first group with all picks intact.
- On the results chart, hover, tap or use the arrow keys for a larger cover, title, year, genre, studio, platforms and IGDB link where available. Click a cell to keep its details in place while moving to the link. Green checks mark played games. On larger screens **Fit chart** shows all 15 rows together.
- On row 6 or column 15, open the glowing **Original chart** tile before leaving that page. It stays checked until **Start over**. The results chart also offers **View original chart**. The original image contains five crude or offensive labels. The quiz and explorer use the renamed labels in `GLOSSARY.md`.
- **Share my results** or **Copy link to my results** puts picks after `#p=`. The 225 positions stay in the same order for older links. The miniature never counts as a pick. Kino and FOTM each have 14 playable entries.
- The quiz works offline. Covers have static placeholders while loading. If an IGDB image fails, the matching artwork from the local chart takes its place.

## Files

| File | What it is |
|---|---|
| `index.html` | The quiz. Generated: don't edit it by hand |
| `assets/` | Original chart, Chimata portrait and Youmaen art. Keep this folder next to the page |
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
3. Run `npm.cmd test` for HTML validation and phone and desktop browser checks. Open `index.html` to review the page.

## Data notes

- The 225 positions contain 224 playable entries and a miniature of the chart. The transcription has 216 high-confidence readings and 9 medium-confidence readings. Some illustrations represent a series or publisher. For example, the Jackbox Games logo uses the first Jackbox Party Pack as a representative title.
- 221 entries have IGDB records and cover IDs. The remaining three use local art. Youmaen uses the larger matching reference image. Rondo Duo and Bernd use the artwork in the chart itself. See `data/igdb-overrides-notes.md` for the title and edition choices.
- The start page shows the top-left corner of `assets/chart.jpg`, including the original “Charts?” caption and Chimata Tenkyuu from [Touhou 18, Unconnected Marketeers](https://ameblo.jp/iceblue-hs/entry-12687408627.html). The caption editor is unknown. The separate [400 × 512 portrait from THBWiki](https://upload.thbwiki.cc/c/cd/%E5%A4%A9%E5%BC%93%E5%8D%83%E4%BA%A6%EF%BC%88%E8%99%B9%E9%BE%99%E6%B4%9E%E7%AB%8B%E7%BB%98%EF%BC%89.png) is kept for reference.
- Third-party artwork belongs to its respective owners. The repository's MIT license covers the quiz code.
- Source: posted on X by @Everice15 on 2026-12-14, who said it came from /v/ "like 2022". It can't be older than mid-2023: it includes *Super Mario Bros. Wonder*, whose box art was first shown in June 2023.
