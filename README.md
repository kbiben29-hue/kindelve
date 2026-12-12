# Kinfire Delve cards

Card images and data for **Kinfire Delve**, scanned from my own copy.
Callous' Lab is done; Vainglory's Grotto and Scorn's Stockade can go in the same layout.

## What's here

| Path | Contents |
|---|---|
| `data/callous-lab.json` | Callous' Lab sorted by type (Well, Masters, gauntlet, Exhausted, Seekers, skills) |
| `data/cards.json` | Every card in one flat list |
| `images/callous-lab/<type>/<card>.webp` | Card images: 750×1048, straightened, rounded corners (transparent) |
| `rules/rules.md` | Rules reference for the game engine |
| `rules/callous-lab-rulebook.pdf` | Official rulebook |
| `scripts/` | Card data, plus the script that crops and rounds the scans |

### Fronts and backs

Every card entry has `image` (front) and `back`.

- **Well cards** all share one back (`images/callous-lab/well/_back.webp`, not scanned yet).
- **Masters** all share the Callous "Seeking a Cure" back. That side is facedown during the game, and its text is in effect then.
- **Gauntlet cards** have different backs; each back shows a vulnerability once the card is flipped.
  - "0001" (red) → Vulnerable: red
  - "0002" (green) → Vulnerable: green
- **Exhausted cards** share one back.
- **Seekers**: the character card back is alternate art; skills share a portrait back per Seeker.

### Copies

Each Well card design is stored once, and `copies` says how many are in the deck (57 in total).
For example, Husk comes in three colors with 3 copies each, and Resonant Stone has 4 copies.

### Icon words in card text

`{delve} {retreat} {draw} {discard} {heal} {damage} {exhaust} {recover} {lantern} {special} {light} {dark} {fire} {arrow}`

A reward or penalty is `[amount, "icon"]`, `["special"]`, or `null` (shown as "-" on the card).
Master penalties are written as `["dark", …]` because they only happen if you roll Darkness.

## Still missing (Callous' Lab)

- Well card back
- Both lantern backs (Roland, Valora)
- Fronts of 2 gauntlet cards (the ones whose backs are "Vulnerable: blue" and "...but all things come to an end.")

## Credits

Kinfire Delve is by Incredible Dream Studios (design by Kevin Wilson). This repo is for personal use and isn't affiliated with them.
