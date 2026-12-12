"""Card data for Kinfire Delve: Callous' Lab, transcribed from Kris's scans.
Run:  python3 scripts/cards_callous_lab.py   -> writes data/callous-lab.json and data/cards.json

Icon words used in text, rewards and penalties:
  delve, retreat, draw, discard, heal, damage, exhaust, recover, lantern, special,
  light, dark, fire (Roland), arrow (Valora)
A reward/penalty is [amount, icon], ["special"], or null for "-".
Colors: red, green, blue, white, black.
"""
import json, os
BOX = "callous-lab"
IMG = f"images/{BOX}"

def well(slug, name, kind, ctype, color, diff, reward, penalty, text, copies=1, flavor=None):
    c = dict(id=f"{BOX}/well/{slug}", box=BOX, category="well", kind=kind, name=name,
             copies=copies, image=f"{IMG}/well/{slug}.webp", back=f"{IMG}/well/_back.webp",
             text=text)
    if kind == "challenge":
        c.update(challengeType=ctype, color=color, difficulty=diff, reward=reward, penalty=penalty)
    if flavor: c["flavor"] = flavor
    return c

D = lambda n: [n, "delve"]; R = lambda n: [n, "retreat"]; DMG = lambda n: [n, "damage"]
DIS = lambda n: [n, "discard"]; EX = lambda n: [n, "exhaust"]; HEAL = lambda n: [n, "heal"]
SP = ["special"]; LAN = [1, "lantern"]

WELL = [
 well("callous-cipher","Callous' Cipher","challenge","Puzzle","blue",14,D(4),None,
      "If completed, set this challenge aside. **Once this challenge is completed, all non-COMBAT challenges enter play with 2 progress on them.**"),
 well("closing-gateway","Closing Gateway","challenge","Puzzle","green",8,D(4),DIS(1),
      "**If you gain any {exhaust}, lose the game.**",copies=2),
 well("cryptic-device","Cryptic Device","challenge","Puzzle","blue",7,SP,DMG(1),
      "When completed, {lantern} and you may discard one other challenge of your choice.",copies=2),
 well("crystal-brute","Crystal Brute","challenge","Combat","red",8,D(3),DMG(2),
      "If this challenge would be discarded during your turn, discard your hand instead.",copies=2),
 well("exquisite-bloom","Exquisite Bloom","challenge","Trap","red",8,D(5),SP,
      "If failed, discard 1 card for every progress this challenge still needs to be completed."),
 well("extraction-room","Extraction Room","challenge","Obstacle","green",8,SP,SP,
      "If failed, remove 1 progress from Callous, plus 1 extra progress for each \"Husk\" in play. If completed, 3{delve} and add 2 progress to Callous.",copies=3),
 well("failed-experiment","Failed Experiment","challenge","Combat","green",7,D(2),DMG(1),
      "This challenge cannot be discarded. **Each time another challenge is discarded, suffer 2{damage}.**",copies=3),
 well("guardian","Guardian","challenge","Combat","blue",8,D(5),DMG(1),
      "**Progress cannot be added to any non-\"Guardian\" challenge.**",copies=3),
 well("hungry-chest","Hungry Chest","challenge","Trap","red",5,None,None,
      "**When this challenge enters play, move 1 progress from every other card to it.**",copies=3),
 well("husk-blue","Husk","challenge","Combat","blue",7,D(3),DMG(1),
      "**When this challenge enters play, remove 1 progress from Callous.**",copies=3),
 well("husk-green","Husk","challenge","Combat","green",7,D(3),DMG(1),
      "**When this challenge enters play, remove 1 progress from Callous.**",copies=3),
 well("husk-red","Husk","challenge","Combat","red",7,D(3),DMG(1),
      "**When this challenge enters play, remove 1 progress from Callous.**",copies=3),
 well("hypnotic-eye","Hypnotic Eye","challenge","Trap","blue",8,D(3),DIS(1),
      "**If you must discard more cards than you have in hand, lose the game.**"),
 well("immortalitys-end","Immortality's End","event",None,None,None,None,None,
      "Add 2 progress to Callous and set this card aside. **If there are 13 or more progress on Callous when you reach the bottom of the Well, you win the game.**"),
 well("inky-morass","Inky Morass","challenge","Trap","red",9,D(5),None,
      "When you attempt this challenge, you must first discard a card."),
 well("laboratory","Laboratory","challenge","Obstacle","red",6,D(1),DMG(4),
      "**Any {damage} you suffer from other sources is doubled.**"),
 well("library","Library","challenge","Obstacle","blue",12,EX(2),D(2),
      "**Add 2 progress to this challenge at the end of each turn, regardless of other game effects.**"),
 well("meditation-room","Meditation Room","challenge","Obstacle","blue",7,HEAL(3),EX(1),""),
 well("mental-parasite","Mental Parasite","challenge","Trap","blue",8,D(3),DIS(2),
      "**Each time you roll {dark}, discard a card.**",copies=2),
 well("observer","Observer","challenge","Combat","blue",6,D(1),R(6),
      "**Each time a challenge is failed, discard it.**",copies=3),
 well("planetarium","Planetarium","challenge","Obstacle","green",7,D(2),DMG(1),
      "If completed, draw 1 card for every excess progress on this challenge."),
 well("resonant-stone","Resonant Stone","challenge","Puzzle","red",8,D(3),DMG(1),
      "**All other challenges gain -1 difficulty. If you fail any other challenge, fail it one extra time.**",copies=4),
 well("sapience-test","Sapience Test","challenge","Puzzle","blue",13,D(13),DIS(3),
      "If failed, you may discard this challenge instead of suffering its penalty."),
 well("seeking-orbs","Seeking Orbs","challenge","Trap","green",11,D(5),DMG(1),
      "**Each time you fail another challenge and roll {dark}, suffer 1{damage} from this challenge.**"),
 well("stolen-essence","Stolen Essence","event",None,None,None,None,None,
      "Discard this card and a challenge. If it is a \"Husk\" discard your hand and draw a new hand without gaining an {exhaust}.",copies=2),
 well("the-anomaly","The Anomaly","challenge","Combat","black",5,D(8),None,
      "You may not attempt this challenge. **Suffer 1{damage} for each card you discard from your hand.**"),
 well("the-gigant","The Gigant","challenge","Combat","red",20,D(12),DMG(1),
      "If this challenge would be discarded, instead add 5 progress to it."),
 well("the-gravesite","The Gravesite","challenge","Obstacle","red",7,D(2),DMG(2),
      "If completed, add 2 progress to Callous. If discarded, lose the game."),
 well("the-healing-pool","The Healing Pool","event",None,None,None,None,None,
      "Regain 3{heal}, then remove 2 progress from Callous and discard this card."),
 well("the-lifeform","The Lifeform","challenge","Combat","green",7,LAN,SP,
      "If failed, suffer {damage} equal to the value of the action you played (10{damage} if you did not play an action)."),
 well("the-triplets","The Triplets","challenge","Combat","green",7,D(4),DMG(1),
      "**Every other copy of \"The Triplets\" gains +7 difficulty.**",copies=3),
]
assert sum(c["copies"] for c in WELL) == 57

MB = f"{IMG}/master/callous-seeking-a-cure.webp"
MASTERS = [
 dict(id=f"{BOX}/master/callous-seeking-a-cure", category="master-back", name="Callous", subtitle="Seeking a Cure",
      image=MB, text="Place 10 progress on Callous at the start of the game. If it is removed from him before you reach the bottom of the Well, lose the game.",
      note="Shared back of all 3 Master cards. Its text is in effect while the Master is facedown."),
 dict(id=f"{BOX}/master/the-art-of-war", category="master", name="The Art of War", code="MAS-KD3-0042",
      challengeType="Combat", color="black", difficulty=20, penalty=["dark", DMG(1)],
      text="+5 difficulty for every faceup gauntlet card.", image=f"{IMG}/master/the-art-of-war.webp", back=MB),
 dict(id=f"{BOX}/master/battle-of-wits", category="master", name="Battle of Wits", code="MAS-KD3-0041",
      challengeType="Puzzle", color="black", difficulty=25, penalty=["dark", SP],
      text="If you fail and roll {dark}, discard a card at random from your hand and suffer {damage} equal to its value.",
      image=f"{IMG}/master/battle-of-wits.webp", back=MB),
 dict(id=f"{BOX}/master/mental-landscape", category="master", name="Mental Landscape", code="MAS-KD3-0043",
      challengeType="Trap", color="black", difficulty=30, penalty=["dark", DIS(1)],
      text="+5 difficulty per {exhaust} card in play.", image=f"{IMG}/master/mental-landscape.webp", back=MB),
]

GB = f"{IMG}/gauntlet"
GAUNTLET = [
 dict(id=f"{BOX}/gauntlet/0001", category="gauntlet", name="\"0001\"", code="MAS-KD3-0107", challengeType="Combat",
      color="red", difficulty=9, reward=SP, penalty=DMG(1),
      text="This challenge cannot be discarded. If you complete this challenge, flip it over.",
      image=f"{GB}/0001.webp", back=f"{GB}/vulnerable-red.webp",
      backText="Callous is now vulnerable to red actions."),
 dict(id=f"{BOX}/gauntlet/0002", category="gauntlet", name="\"0002\"", code="MAS-KD3-0108", challengeType="Combat",
      color="green", difficulty=None, difficultyText="∞", reward=None, penalty=EX(2),
      text="This challenge cannot be completed. If you discard this challenge, flip it over.",
      image=f"{GB}/0002.webp", back=f"{GB}/vulnerable-green.webp",
      backText="Callous is now vulnerable to green actions."),
 dict(id=f"{BOX}/gauntlet/0003", category="gauntlet", name="\"0003\"", code="MAS-KD3-0109", challengeType="Combat",
      color="blue", difficulty=9, reward=SP, penalty=DIS(3),
      text="When attempting this challenge, don't roll. If you complete or discard this challenge, flip it over.",
      image=f"{GB}/0003.webp", back=f"{GB}/vulnerable-blue.webp",
      backText="Callous is now vulnerable to blue actions."),
 dict(id=f"{BOX}/gauntlet/immortality", category="gauntlet", name="Immortality", code="MAS-KD3-0110", challengeType="Combat",
      color="green", difficulty=10, reward=SP, penalty=DMG(1),
      text="**You cannot complete Callous' challenge and win the game.** If you complete or discard this challenge, flip it over.",
      image=f"{GB}/immortality.webp", back=f"{GB}/but-all-things-come-to-an-end.webp",
      backText="When rolling, if none of the 3 skill dice match the challenge's color, turn this card faceup."),
]

EB = f"{IMG}/exhausted/exhausted-back.webp"
def exh(slug, name, code, text):
    return dict(id=f"{BOX}/exhausted/{slug}", category="exhausted", name=name, code=code, text=text,
                image=f"{IMG}/exhausted/{slug}.webp", back=EB)
EXHAUSTED = [
 exh("callous-grows-angry","Callous Grows Angry","MAS-KD3-0105","Each time you suffer 1 or more {damage}, suffer 1 extra {damage}."),
 exh("callous-grows-bored","Callous Grows Bored","MAS-KD3-0104","Each time you discard 1 or more cards from your hand, discard 1 extra card."),
 exh("drained","Drained","MAS-KD3-0101","Remove 1 progress from Callous (5 if you've reached the bottom of the Well), then shuffle this card back into the Exhausted deck."),
 exh("give-me-your-essence","Give Me Your Essence!","MAS-KD3-0106","At the end of each turn, either suffer 1{damage} or remove 1 progress from Callous."),
 exh("life-leeched-away","Life Leeched Away","MAS-KD3-0102","Remove 2 progress from Callous (10 if you've reached the bottom of the Well), then shuffle this card back into the Exhausted deck."),
 exh("looming-doom","Looming Doom","MAS-KD3-0103","If you've reached the bottom of the Well, suffer 2{damage}. Then, shuffle this card back into the Exhausted deck."),
]

def skill(seeker, slug, name, value, colors, icon, text, boost, boostColors, boostBonus=None):
    s = dict(id=f"{BOX}/{seeker}/{slug}", category="skill", seeker=seeker, name=name, value=value,
             colors=colors, effectIcon=icon, text=text,
             boost=dict(value=boost, colors=boostColors, bonus=boostBonus),
             image=f"{IMG}/seekers/{seeker}/{slug}.webp", back=f"{IMG}/seekers/{seeker}-skill-back.webp")
    return s
def r(*a, **k): return skill("roland", *a, **k)
def v(*a, **k): return skill("valora", *a, **k)
ROLAND = [
 r("a-scholars-heart","A Scholar's Heart",4,["white"],None,"-2 if attempting a COMBAT.",2,["white"]),
 r("bookworm","Bookworm",3,["blue"],None,"",1,["white"],"+3 vs. Puzzle"),
 r("fireball","Fireball",5,["red"],"fire","After this action, suffer 1{damage} (which can't be prevented) and shuffle this card back into your deck.",2,["white"],"(+{fire})"),
 r("firebolt","Firebolt",2,["red"],"fire","+2 for each {fire} you discard.",1,["white"],"(+{fire})"),
 r("foxfire","Foxfire",2,["blue"],"fire","After this action, draw a card. Each Seeker that boosted this action draws 1 card per card they used to boost this action.",1,["white"],"(+{fire})"),
 r("generous","Generous",2,["white"],None,"After this action, discard any number of cards and choose a Seeker. That Seeker draws as many cards as you discarded.",1,["white"]),
 r("hammer-and-tongs","Hammer and Tongs",3,["blue","green"],"fire","If you fail a challenge, ignore its penalty.",1,["white"],"(+{fire})"),
 r("hot-blooded","Hot-Blooded",4,["green","red"],"fire","After this action, you may {lantern} or -1{exhaust} by shuffling your discard pile (not including this card) back into your deck.",2,["white"],"(+{fire})"),
 r("ingenious","Ingenious",3,["white"],None,"After this action, choose a card from your hand (if you have any left) and place it on top of your deck.",1,["white"],"+3 vs. Trap"),
 r("leech-charm","Leech Charm",2,["blue"],"fire","Discard at the start of any turn to add 1 progress to a challenge of your choice for each {fire} in your discard pile.",1,["white"],"(+{fire})"),
 r("loyal-and-true","Loyal and True",2,["blue"],None,"After this action, unless your hand is empty, you may return this card to your hand.",1,["white"]),
 r("lucky-beard-comb","Lucky Beard Comb",0,["green","red"],None,"Before rolling, discard the top card of your deck. This card's value is equal to that of the discarded card's value, +2 if it is a {fire}.",1,["white"]),
 r("master-of-magic","Master of Magic",2,["blue","green"],"fire","Discard at the start of any turn to search your deck for a card and add it to your hand. Then shuffle your deck.",2,["white"],"(+{fire})"),
 r("meteor-throw","Meteor Throw",3,["red","blue"],"fire","If you fail a COMBAT, discard it without suffering its penalty.",2,["white"],"(+{fire})"),
 r("reluctant-veteran","Reluctant Veteran",3,["red"],None,"",1,["white"],"+3 vs. Obstacle"),
 r("stout-build","Stout Build",2,["red"],None,"Ignore 1{damage} you suffer this turn.",1,["white"]),
 r("test-of-mettle","Test of Mettle",1,["blue"],"fire","After this action, choose another challenge and add 1 progress to it for every {fire} in your discard pile.",1,["white"],"(+{fire})"),
 r("well-timed-blow","Well-Timed Blow",0,["blue","green"],None,"Don't roll this turn. +1 per {fire} in your discard pile.",1,["white"]),
]
VALORA = [
 v("acid-arrow","Acid Arrow",1,["blue","green"],"arrow","After this action, place 2 extra progress on the challenge you chose for the \"Guardian From Afar\" ability.",1,["blue"],"(+{arrow})"),
 v("calm-diplomat","Calm Diplomat",3,["green"],None,"Discard at the start of any turn to discard a challenge with no progress on it.",2,["green"]),
 v("capture-rune","Capture Rune",3,["blue"],"arrow","If you fail a COMBAT, ignore the penalty.",1,["blue"],"(+{arrow})"),
 v("compassionate","Compassionate",None,["white"],None,"Can't be played as an action.",4,["white"]),
 v("eyes-of-the-huntress","Eyes of the Huntress",2,["red","blue"],"arrow","Discard before any Seeker rolls to skip that roll.",1,["blue"],"(+{arrow})"),
 v("fleet-arrow","Fleet Arrow",2,["green"],"arrow","After this action, draw 2 cards.",1,["green"],"(+{arrow})"),
 v("honed-reflexes","Honed Reflexes",2,["green"],None,"If attempting a TRAP, ignore 1{damage}.",1,["green"]),
 v("master-tracker","Master Tracker",0,["red"],None,"If you complete a COMBAT, double any {delve} you receive from it as a reward.",1,["red"]),
 v("noble-education","Noble Education",3,["blue","green"],None,"After this action, you may either draw a card or move up to 2 progress from any card to a challenge.",2,["blue","green"]),
 v("quick-shot","Quick Shot",2,["green"],"arrow","After this action, if you have any {arrow} left in your hand, you may return this card to your hand.",1,["green"],"(+{arrow})"),
 v("sharp-eyes","Sharp Eyes",2,["green","red"],"arrow","Don't roll this turn.",1,["green","red"],"(+{arrow})"),
 v("shot-to-the-knee","Shot to the Knee",2,["red"],"arrow","+1 for each {arrow} in your hand.",1,["red","blue"],"(+{arrow})"),
 v("solid-shot","Solid Shot",4,["red"],"arrow","",3,["red"],"(+{arrow})"),
 v("splatter-arrow","Splatter Arrow",4,["green","red"],"arrow","After this action, suffer 1{damage} for each time it was boosted.",2,["green","red"],"(+{arrow})"),
 v("standing-tall","Standing Tall",3,["white"],None,"After this action, if it was not boosted, you may {lantern} or -1{exhaust}.",3,["white"]),
 v("trailblazer","Trailblazer",4,["red"],None,"-4 if attempting a challenge with progress on it.",0,["black"]),
 v("valoras-bow","Valora's Bow",2,["green"],None,"If this card is in your hand, add +1 to the value of any {arrow} you play as an action.",2,["green"]),
 v("well-traveled","Well-Traveled",2,["white"],None,"If attempting an OBSTACLE, you may re-roll once for free.",1,["white"]),
]
assert len(ROLAND) == 18 and len(VALORA) == 18

S = f"{IMG}/seekers"
SEEKERS = [
 dict(id=f"{BOX}/roland", category="seeker", name="Roland Wordforger", title="True Friend", code="ROL-KD3-0001",
      effectIcon="fire", text="Each time you boost with a {fire}, the boosted Seeker may draw a card.",
      image=f"{S}/roland-character.webp", back=f"{S}/roland-character-back.webp",
      lantern=dict(name="Purity", title="Fire's Cleansing", code="ROL-KD3-0002", value=5, colors=["white"],
                   text="Before this action, discard as many cards as you wish. +1 per {fire} in your discard pile.",
                   image=f"{S}/roland-lantern.webp", back=f"{S}/roland-lantern-back.webp"),
      skillBack=f"{S}/roland-skill-back.webp"),
 dict(id=f"{BOX}/valora", category="seeker", name="Valora Helmsman", title="Guardian From Afar", code="VAL-KD3-0021",
      effectIcon="arrow", text="For each {arrow} you play as an action or boost, you may add 1 progress to any challenge not currently being attempted.",
      image=f"{S}/valora-character.webp", back=f"{S}/valora-character-back.webp",
      lantern=dict(name="Snipe", title="Relentless Hunter", code="VAL-KD3-0022", value="X", colors=["white"],
                   text="Do not roll this turn. X is equal to any value from 0 to 7, your choice.",
                   image=f"{S}/valora-lantern.webp", back=f"{S}/valora-lantern-back.webp"),
      skillBack=f"{S}/valora-skill-back.webp"),
]

box = dict(box=BOX, name="Kinfire Delve: Callous' Lab", master="Callous",
           firstGameWell=["the-triplets","callous-cipher","inky-morass","planetarium"],
           well=WELL, masters=MASTERS, gauntlet=GAUNTLET, exhausted=EXHAUSTED,
           seekers=SEEKERS, skills=ROLAND + VALORA,
           missing=[])
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
json.dump(box, open(f"{root}/data/{BOX}.json","w"), indent=1, ensure_ascii=False)
flat = WELL + MASTERS + GAUNTLET + EXHAUSTED + SEEKERS + ROLAND + VALORA
json.dump(flat, open(f"{root}/data/cards.json","w"), indent=1, ensure_ascii=False)
# check every image path exists
miss = [p for c in flat for p in [c.get("image"), c.get("back"), (c.get("lantern") or {}).get("image"), (c.get("lantern") or {}).get("back"), c.get("skillBack")]
        if p and not os.path.exists(f"{root}/{p}")]
print(len(flat), "entries; missing image files:", miss)
