# Kinfire Delve — rules reference

Written from the official Callous' Lab rulebook (`callous-lab-rulebook.pdf`).
The core rules are the same in Vainglory's Grotto, Scorn's Stockade and
Callous' Lab; only the cards differ.

## Basics

- 1–2 players per box, co-op. Mix Seekers from 2+ boxes for up to 4 players.
- Goal: get through the Well deck, then beat the Well Master in the final gauntlet.
- Health (H) is one shared pool on a d10: start at **10** (hard mode **8**).
  At 0 the Seekers lose. Healing can never go above the starting value.

## Components (per box)

| Item | Count | Notes |
|---|---|---|
| Master cards | 3 | One picked at random, facedown; the other 2 go back unseen |
| Well cards | 57 | Events and challenges |
| Gauntlet cards | 4 | Used only in the final gauntlet. **Both sides matter**: the flipped side may show a Master vulnerability |
| Exhausted cards | 6 | Always bad |
| Seeker character cards | 2 | Back is alternate art |
| Kinfire lantern cards | 2 | One per Seeker. Facedown = uncharged, faceup = charged |
| Seeker skill cards | 36 | 18 per Seeker |
| Skill dice | 3 | Red / green / blue / white (Light) faces |
| Light and Darkness die | 1 | Light (k) matches every color, Darkness (n) matches none |
| Progress tokens | 28 × 1, 10 × 3 | |
| Health tracker | 1 | d10 |

## Colors

- Red = power, green = finesse, blue = wisdom.
- A skill can be played as an action only on a challenge of its color.
- Two-color skills: either color. White skills: any one color. Declare the color when it's ambiguous.
- Black (Master) = matches nothing until a vulnerability is revealed.

## Setup

1. Sort the cards by type.
2. Shuffle the 3 Masters, put 1 facedown in the center. Return the other 2 unseen.
3. Put progress tokens and dice in reach.
4. Each player takes a Seeker: character card faceup, lantern facedown, 18-card skill deck shuffled.
   Hand size: 1 Seeker **8**, 2 Seekers **7**, 3 Seekers **6**, 4 Seekers **5**.
5. Set the 4 gauntlet cards aside.
6. Shuffle the 6 Exhausted cards facedown.
7. Shuffle the 57 Well cards and deal 4 faceup around the Master (one per side).
   - First game (Callous' Lab): use The Triplets, Callous' Cipher, Inky Morass and Planetarium instead.
8. Discard the top **3** Well cards facedown to start the Well discard pile.
9. Health at 10 (or 8 for hard mode).
10. Pick a first player; play goes clockwise (to the left).

## A turn

1. **Optional, start of turn: exhaust.** *Required* if your hand is empty.
   Discard your hand, put the top Exhausted card into play faceup, draw a new hand (hand size above).
   You still take your turn.
2. **Pick one of the 4 Well cards.**
   - **Event:** do its instructions in order. Events only fire when chosen, unless their text says otherwise.
   - **Challenge:** attempt it (below).
3. **Refill** the Well cards around the Master back to 4 from the Well deck.
4. Discard every skill played this turn (yours to your discard pile, boosts to their owners' piles).
5. Play passes left.

There is no normal draw step. You only get new cards by exhausting or from card effects.

## Attempting a challenge

1. **Action (optional):** play 1 skill (or your charged lantern) that matches the challenge color.
   It adds progress equal to its value, and its ability text applies.
   No action → skip to step 3 (no action means no boosts).
2. **Boosts (up to 2 total):** other Seekers may play skills as boosts, using only the
   bottom bar (boost value + boost color, which can differ from the action color).
   Ignore boost cards' ability text. You can't boost yourself unless playing solo
   (solo: up to 2 boosts on your own action).
3. **Roll all 4 dice** (unless told not to). +1 progress per die matching the challenge color;
   k matches everything, n matches nothing. A re-roll always means all 4 dice.
4. **Resolve:** add all progress as tokens.
   - Total on the card (including leftover progress from earlier turns) ≥ difficulty → **complete**:
     take the reward, return the tokens, put the card facedown in the *completed* pile (not the Well discard).
   - Otherwise → **fail**: take the penalty. The card stays and its progress stays.
   - If progress ever reaches difficulty outside an attempt, it's completed right away and the
     active Seeker takes the reward.

### Challenge card parts

Name, type (Combat, Obstacle, Puzzle, Trap), difficulty, color, reward, penalty,
story text (italic, no effect), abilities. **Bold** ability text applies the whole
time the card is in play, not just during an attempt.

### Skill card parts

Name, value, color, story text, ability (as an action only), boost bar
(boost value + boost color, sometimes with a bonus vs. a challenge type), Seeker effect icons.

### Lantern

Starts facedown. Charged (flipped faceup) by rewards or skill effects.
When charged, you can use it instead of a skill as your action; it can be boosted.
After it resolves, flip it facedown instead of discarding it.

## Exhausted cards

While in play, their text applies, and some can make you lose.
They stay until an effect discards them; a discarded one is shuffled back into the Exhausted deck.

## Running out of skill cards

When you need to draw from an empty skill deck, shuffle your discard pile into a new deck.
If both are empty, you can't draw.

## The Well Master and the final gauntlet

- Until the bottom of the Well, the Master stays facedown, but **its ability is in effect**.
- "Attach to the Master" = tuck under the Master card. Attached cards may matter in the final gauntlet.
- **Bottom of the Well:** when a refill needs a Well card and the deck is empty.
  Remove the remaining Well cards around the Master (discard their progress), flip the Master
  faceup, and put the 4 gauntlet cards faceup, one on each side.
- The Master is a **black** challenge: nothing matches it (not even white/k).
  It can't be attempted while all 4 gauntlet cards are faceup.
- Completing a gauntlet card flips it facedown instead of discarding it. Its back may make the
  Master vulnerable to a color ("Master is now vulnerable to green actions").
- When the Master is vulnerable to more than one color, declare one color before attempting;
  skills, boosts and dice must all match that color.
- During the final gauntlet: ignore delve (>) and retreat (<) effects.
- Gauntlet cards can be discarded by effects (treat them as completed: flip facedown).
  The Master can **never** be discarded by an effect.
- Failing the Master: for most Masters you take the penalty only if you also rolled **n** on the
  Light and Darkness die. Read each Master's text.

## Winning and losing

- **Win:** complete the Master's challenge.
- **Lose:** health hits 0, or an effect (usually an Exhausted card) says you lose.

## Variants

- **Hard mode:** start at 8 H.
- **Quick game:** discard 13 Well cards (not 3) during setup, then take 2 damage and 1 exhaustion.
- **Mix boxes:** any Seekers from 2+ Delve boxes against any Master, up to 4 players.

## Icon reference

| Icon | Name | Effect |
|---|---|---|
| X > | Delve downwards | Discard X cards from the top of the Well deck facedown into the Well discard |
| X < | Retreat upwards | Move X cards from the top of the Well discard to the bottom of the Well deck |
| X (card) | Draw | Draw X from your skill deck |
| −X (card) | Discard | Discard X of your choice from hand (or your whole hand if you have fewer) |
| X H | Regain health | +X health, up to the starting value |
| X D | Damage | −X health; 0 or less = lose |
| −1 E | Recover exhaustion | Discard 1 Exhausted card in play; shuffle it back into the Exhausted deck |
| X E | Suffer exhaustion | Put X Exhausted cards into play |
| Lantern | Charge | Flip your lantern faceup |
| Starburst | Special | See the card text |
| Seeker icons | Effect icons | Triggers for specific Seekers' cards |
| k / n | Light / Darkness | Results on the Light and Darkness die |

Some "rewards" are really penalties. Read every card.

## Callous' Lab achievements

**Simple**
- Speciman Acquired: complete "The Anomaly".
- At Last! I've Perfected the Cure!: lose with a set of 3 of Scorn's Exhausted cards in play.
- It Was Better Than Cats...: lose due to "Hypnotic Eye".

**Tricky**
- Death Comes For Us All: lose by discarding "The Gravesite".
- It's Got Electrolytes: discard a "Husk" using "Stolen Essence".
- Timberrrrr!: defeat "The Gigant" (bonus: with Valora's "Master Tracker").

**Difficult**
- "...But All Things Come to an End.": defeat Callous with all 4 gauntlet cards facedown.
- Take a Chill Pill, Dude: win with "Callous Grows Bored", "Callous Grows Angry" and "Give Me Your Essence!" in play.
- So Much for the Seashells: complete "Sapience Test".

**Unlikely**
- My Ears Are Still Ringing: fail a challenge 3+ times in one turn due to copies of "Resonant Stone".
- Immortality Ended: win due to "Immortality's End".
- Don't Forget to Drink Your...: complete "Callous's Cipher".
