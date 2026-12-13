# Kinfire Delve cards

Card images and data for **Kinfire Delve**, scanned from my own copy.
Callous' Lab is done; Vainglory's Grotto and Scorn's Stockade can go in the same layout.

## What's here

| Path | Contents |
|---|---|
| `data/callous-lab.json` | Callous' Lab sorted by type (Well, Masters, gauntlet, Exhausted, Seekers, skills) |
| `data/cards.json` | Every card in one flat list |
| `images/callous-lab/<type>/<card>.webp` | Card images: 1500×2096 (upscaled and cleaned with `scripts/enhance_images.py`), straightened, rounded corners (transparent) |
| `data/dice.json` | The dice: 3 skill dice (2 red triangles, 2 blue squares, 2 green diamonds each), the Light and Darkness die (3 Light, 3 Darkness), the d10 health tracker, progress tokens |
| `images/dice/` | One image per die face, plus the health die and a progress token |
| `rules/rules.md` | Rules reference for the game engine |
| `rules/callous-lab-rulebook.pdf` | Official rulebook |
| `scripts/` | Card data, plus the script that crops and rounds the scans |

### Fronts and backs

Every card entry has `image` (front) and `back`.

- **Well cards** all share one back (`images/callous-lab/well/_back.webp`).
- **Masters** all share the Callous "Seeking a Cure" back. That side is facedown during the game, and its text is in effect then.
- **Gauntlet cards** have different backs, and the back is what you see once the card is flipped.
  - "0001" (red) → Vulnerable: red
  - "0002" (green) → Vulnerable: green
  - "Immortality" (green) → "...but all things come to an end."
  - "0003" (blue) → Vulnerable: blue
- **Exhausted cards** share one back.
- **Seekers**: the character card back is alternate art, the lantern has its own back (uncharged side), and each Seeker's skills share a portrait back.

### Copies

Each Well card design is stored once, and `copies` says how many are in the deck (57 in total).
For example, Husk comes in three colors with 3 copies each, and Resonant Stone has 4 copies.

### Icon words in card text

`{delve} {retreat} {draw} {discard} {heal} {damage} {exhaust} {recover} {lantern} {special} {light} {dark} {fire} {arrow}`

A reward or penalty is `[amount, "icon"]`, `["special"]`, or `null` (shown as "-" on the card).
Master penalties are written as `["dark", …]` because they only happen if you roll Darkness.

## Credits

Kinfire Delve is by Incredible Dream Studios (design by Kevin Wilson). This repo is for personal use and isn't affiliated with them.

## Browser game

`index.html` (with `css/` and `js/game.js`) is a playable browser game built from this data.
Play it on GitHub Pages (Settings → Pages → Deploy from branch `main`, folder `/ (root)`),
or locally with `python3 -m http.server` in this folder and open http://localhost:8000.

Done so far: setup (solo or two-handed, first-game Well, hard mode, quick game) and a full turn —
optional/forced exhaust, pick a Well card, the three events, challenge attempts with action
(skill or lantern), up to 2 boosts, dice, reward/penalty icons, refill and passing the turn.

Skill cards: all 36 abilities work (value changes, no-roll, draws, discards, top-of-deck,
damage prevention, penalty ignoring, re-rolls, "after this action" effects, and the
"discard at the start of a turn" / "discard before a roll" cards from hand).
Choices are made by tapping cards. Boost bonuses count: "+3 vs. Trap" etc. and the
(+fire)/(+arrow) icons. Seeker powers: Roland's True Friend, Valora's Guardian From Afar,
and Roland's Purity lantern discard.

Challenge cards: every Well challenge's text works, including the bold always-on text
(Guardian, Laboratory, Resonant Stone, Triplets, Failed Experiment, Observer, Seeking Orbs,
Mental Parasite, Library, The Anomaly, Closing Gateway, Hypnotic Eye…), "enters play" effects
(Husks, Hungry Chest, Callous' Cipher), "if discarded" effects (Gigant, Crystal Brute, Gravesite)
and the special rewards/penalties (Cryptic Device, Extraction Room, Exquisite Bloom, The Lifeform,
Sapience Test). Difficulty shown in the card zoom is the live value.

Exhausted cards: all 6 work. Drained, Life Leeched Away and Looming Doom resolve and shuffle back;
if they empty Callous before the bottom of the Well, you lose.

Final gauntlet: at the bottom of the Well, Callous flips faceup with the 4 gauntlet cards around
him. Completing (or discarding) a gauntlet card flips it; its back can make Callous vulnerable to a
color. Tap Callous to attempt him (tap a flipped card to declare a color when he has more than one
vulnerability). His penalty only happens on Darkness. The progress left on Callous counts toward
his difficulty. Immortality blocks the win while faceup, and its back flips it up again on a roll
with no matching skill dice. Win screen shows the achievements you earned.

Testing: add `?debug` to the URL to get `window.KD` (game state and a few engine functions).

Not tracked yet: the achievements that happen mid-game or on a loss (only win-screen ones show).
