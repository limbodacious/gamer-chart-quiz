"""make_csv.py - writes data/games.csv (225 rows, one per chart cell) from the hand transcription below.
Usage: python data/make_csv.py   (run from the project folder). 2026-12-14. Why: one source of truth for the quiz."""
import csv, pathlib
COLS = ["Soul","Core","Pilled","Kino","Spicy","Fun","Cringe","Reddit","Slop","Nostalgia","Ludo","Humor","Trash","Cute","FOTM"]
ROWS = {
"Artificial": "Dark Souls III|Armored Core|Factorio|Noita|Sexchess|Zachtronics Solitaire Collection|Needy Streamer Overload~m|YIIK: A Postmodern RPG|WarioWare|Hypnospace Outlaw|El Shaddai: Ascension of the Metatron|Cory in the House|Yurukill: The Calumniation Games|Pragmata|MultiVersus",
"Fake": "R-Type Final 2|Ed, Edd n Eddy (game)~m|Metal Gear Solid 2: Sons of Liberty|Metal Gear Solid V: The Phantom Pain|Street Fighter 6|Dota 2|Star Citizen|Mother 3|Bleach: Dark Souls|Warhammer 40,000: Boltgun|Mass Effect 3|Jackbox Games|War Thunder|Fire Emblem Awakening|Fall Guys",
"Forced": "Super Mario Bros. Wonder|Crisis Core: Final Fantasy VII|The Binding of Isaac: Rebirth|Ghost of Tsushima|Helltaker|Doom Eternal|Cat Girl Without Salad: Amuse-Bouche|High on Life|Horizon Zero Dawn|Mario & Luigi: Superstar Saga + Bowser's Minions|Vanquish|The Last Hero of Nostalgaia|Artifact|Oneirism~m|Shovel Knight",
"Cringe": "Shadow the Hedgehog|Battleborn|Anonymous;Agony~m|DmC: Devil May Cry|Summertime Saga|Splatoon|Forspoken|Borderlands 3|Watch Dogs 2|Robot Unicorn Attack|Sonic R|Tony Hawk's Underground 2|Redfall|Little Witch Nobeta|Baldi's Basics Plus",
"Honest": "Dark Souls|Pooh's Home Run Derby|Peggle Deluxe|Cave Story|Leisure Suit Larry: Magna Cum Laude|Tetris|Five Nights at Freddy's|Deep Rock Galactic|Halo Wars|RollerCoaster Tycoon 2|Rain World|Barkley, Shut Up and Jam: Gaiden|Unidentified pixel game (pink figure in a doorway)~l|Avalon Code|Transformice",
"Kino": "Black Souls|Kino's Journey II (Kino no Tabi II)|Lobotomy Corporation|The Movies|Phantasmagoria: A Puzzle of Flesh|Castlevania: Symphony of the Night|Stranger of Paradise: Final Fantasy Origin|Persona 4 Golden|Assassin's Creed IV: Black Flag|The Legend of Zelda: Majora's Mask|Dragon's Dogma: Dark Arisen|Way of the Samurai 2|Kane & Lynch 2: Dog Days|Made in Abyss: Binary Star Falling into Darkness|A /v/ chart (joke cell)~m",
"Ludo": "Sekiro: Shadows Die Twice|Vampire: The Masquerade - Bloodlines|killer7|UnderRail|Sengoku Rance|Devil May Cry|BlazBlue|Portal 2|Death Stranding|Arcanum: Of Steamworks and Magick Obscura|Star Wars: Knights of the Old Republic|God Hand|Cruelty Squad|Unidentified Japanese anime collage game~l|My Summer Car",
"Liminal": "Bloodborne|Yume Nikki|Unidentified game (orange logo)~l|Fear & Hunger|Haydee|Superhot|The Beginner's Guide|Liminal Space (game)~m|Far Cry 3|The Elder Scrolls II: Daggerfall|F.E.A.R.|The Stanley Parable|Big Rigs: Over the Road Racing|The Citadel|MyHouse.wad (Doom mod)",
"Trans-coded": "Celeste|Fallout: New Vegas|Dragon Age: Inquisition|NieR Replicant|NEET Girl Date Night|Ultrakill|Revolution 60|Omori|Final Fantasy XIV Online|Gimmick!|Rondo Duo~m|Goodbye Volcano High|Gone Home|A Hat in Time|Guilty Gear Strive",
"Mainstream": "Fable|FIFA 22|The Last of Us Part II|Grand Theft Auto V|Fate/Grand Order|Overwatch|Saints Row (2022)|God of War (2018)|The Legend of Zelda: Tears of the Kingdom|Pokemon Red|Gears of War|Uncharted: Drake's Fortune|RAID: Shadow Legends|Recettear|Untitled Goose Game",
"Zoomer": "Friday Night Funkin'|Among Us|Roblox|Metal Gear Rising: Revengeance|Neon White|Rocket League|Cyberpunk 2077|Apex Legends|Valorant|Minecraft|Undertale|VRChat|Fortnite|Genshin Impact|Pokemon Go",
"Boomer": "Age of Empires II|Quake III Arena|Return to Castle Wolfenstein|Command & Conquer|Looking for Love (in Several Wrong Places)|Sonic the Hedgehog 2|Omikron: The Nomad Soul|Doom (1993)|Daikatana|Pong|Half-Life|The Mystery of the Druids|E.T. the Extra-Terrestrial (Atari)|True Love|Tamagotchi",
"Weeb": "Persona 3|Touhou: Embodiment of Scarlet Devil|Cotton: Fantastic Night Dreams|Shin Megami Tensei III: Nocturne|Super Robot Taisen OG Saga: Endless Frontier~m|Nioh 2|Kingdom Hearts|Doki Doki Literature Club|Hyperdimension Neptunia Re;Birth1|Final Fantasy VII|Yakuza|Xenoblade Chronicles 2|NieR: Automata|Etrian Odyssey III: The Drowned City|Idol Showdown",
"Based": "Max Payne|I Have No Mouth, and I Must Scream|E.Y.E: Divine Cybermancy|Deus Ex|Dungeon Keeper~m|The Wonderful 101|Wario: Master of Disguise|Dwarf Fortress|Tyrone vs Cops|Super Mario 64|Metal Gear Solid 3: Snake Eater|Postal 2|Hatred|Bernd und das Raetsel um Unteralterbach~m|Baba Is You",
"Grug": "Bonk's Adventure|The Croods: Prehistoric Party!|Unidentified pixel game (man with a hoe)~l|Joe & Mac|Rocko's Quest|Dino Den~m|ARK: Survival Evolved|Conan Exiles|Far Cry Primal|Adventure Island|Caveman Craig|7 Grand Dad|The Flintstones: Dino Lost in Bedrock|Sakuna: Of Rice and Ruin|Valheim",
}
CONF = {"": "high", "m": "medium", "l": "low"}
out = pathlib.Path(__file__).with_name("games.csv")
with out.open("w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["row", "column", "title", "confidence"])
    for r, cells in ROWS.items():
        cells = cells.split("|"); assert len(cells) == 15, (r, len(cells))
        for c, cell in zip(COLS, cells):
            t, _, k = cell.partition("~"); w.writerow([r, c, t, CONF[k]])
print("rows written:", 15 * len(ROWS))
