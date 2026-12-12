/* Kinfire Delve — browser game (Callous' Lab).
 * Step 1: setup + one full turn (exhaust, event or challenge attempt, refill, pass).
 * Step 2: skill card abilities, Seeker powers (True Friend, Guardian From Afar), boost bonuses.
 * Step 3: challenge + Exhausted card text, special rewards/penalties, bold always-on text.
 * Step 4: the final gauntlet (Callous faceup, 4 gauntlet cards, vulnerabilities, Master challenge, win).
 */
(() => {
'use strict';

const $ = s => document.querySelector(s);
const COLORS = ['red', 'green', 'blue'];
const HAND_SIZE = { 1: 8, 2: 7, 3: 6, 4: 5 };

let DATA = null, DICE = null;
let S = null;              // game state
let uidCounter = 0;

// ---------- helpers ----------
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = arr => arr[Math.floor(Math.random() * arr.length)];
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const ICON = { delve: '▼ delve', retreat: '▲ retreat', draw: 'draw', discard: 'discard', heal: 'health', damage: 'damage',
  exhaust: 'exhaustion', recover: 'recover exhaustion', lantern: 'charge lantern', special: 'special' };
const fmtEffect = e => !e ? 'nothing' : e[0] === 'special' ? 'special (see card)' :
  e[0] === 'dark' ? `on Darkness: ${fmtEffect(e[1])}` :
  e[1] === 'lantern' ? 'charge your lantern' :
  e[1] === 'heal' ? `regain ${e[0]} health` :
  e[1] === 'damage' ? `suffer ${e[0]} damage` :
  e[1] === 'exhaust' ? `suffer ${e[0]} exhaustion` : `${e[0]} ${ICON[e[1]] || e[1]}`;
const fmtText = t => (t || '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\{(\w+)\}/g, (_, w) => `<i>[${w}]</i>`);
const slug = c => c && c.id ? c.id.split('/').pop() : '';
const fmtDiff = d => d === Infinity ? '∞' : d;

// ---------- cards in play ----------
/* Faceup Well/gauntlet slots whose card has this slug. */
const inPlay = s => S.slots.filter(x => x && !x.flipped && slug(x.card) === s);
const countInPlay = s => inPlay(s).length;
const exhaustedIn = s => S.exhaustedInPlay.filter(e => slug(e) === s).length;
const exhaustedCard = s => S.exhaustedInPlay.find(e => slug(e) === s);
/* The Master as a slot-like object, so attempts can treat it like a Well slot. */
function masterSlot() {
  return { master: true, card: S.master.card,
    get progress() { return S.master.progress; }, set progress(v) { S.master.progress = v; } };
}
const getSlot = i => i === 'M' ? masterSlot() : S.slots[i];

/* Difficulty after Triplets, Resonant Stone and the Master's text. */
function difficulty(s) {
  const c = s.card, sl = slug(c);
  if (s.master) {
    let d = c.difficulty;
    if (sl === 'the-art-of-war') d += 5 * S.slots.filter(x => x && x.gauntlet && !x.flipped).length;
    if (sl === 'mental-landscape') d += 5 * S.exhaustedInPlay.length;
    return d;
  }
  if (c.difficulty == null) return Infinity;            // "0002" can't be completed
  let d = c.difficulty;
  if (sl === 'the-triplets') d += 7 * Math.max(0, countInPlay('the-triplets') - 1);
  d -= countInPlay('resonant-stone') - (sl === 'resonant-stone' ? 1 : 0);
  return Math.max(0, d);
}
/* Guardian: progress can't be added to any non-"Guardian" challenge. */
const progressBlocked = s => !s.master && countInPlay('guardian') > 0 && slug(s.card) !== 'guardian';
/* Failed Experiment and "0001" can't be discarded; facedown gauntlet cards are out of play. */
const canDiscard = s => !!s && !s.flipped && !['failed-experiment', '0001'].includes(slug(s.card));
const immortalityActive = () => S.bottomReached && countInPlay('immortality') > 0;
function vulnerableColors() {
  const out = [];
  S.slots.forEach(s => { if (s && s.gauntlet && s.flipped) { const m = (s.card.backText || '').match(/vulnerable to (\w+)/i); if (m) out.push(m[1].toLowerCase()); } });
  return out;
}
const masterAttemptable = () => S.bottomReached && S.slots.some(s => s && s.gauntlet && s.flipped);

/* Text for "special" rewards and penalties. */
function rewardText(c, r) {
  if (!r || r[0] !== 'special') return fmtEffect(r);
  switch (slug(c)) {
    case 'cryptic-device': return 'charge your lantern, and you may discard one other challenge';
    case 'extraction-room': return 'delve 3 and add 2 progress to Callous';
    default: return c.backText ? 'flip it over' : 'see card';
  }
}
function penaltyText(c) {
  const p = c.penalty;
  if (!p || p[0] !== 'special') return fmtEffect(p);
  switch (slug(c)) {
    case 'exquisite-bloom': return 'discard 1 card for every progress it still needs';
    case 'extraction-room': return 'remove 1 progress from Callous, +1 for each Husk in play';
    case 'the-lifeform': return 'suffer damage equal to your action\'s value (10 with no action)';
    default: return 'see card';
  }
}

function cardEl(src, opts = {}) {
  const c = el('div', 'card' + (opts.cls ? ' ' + opts.cls : ''));
  const img = el('img'); img.src = src; img.alt = opts.alt || ''; img.draggable = false; img.loading = 'lazy';
  c.appendChild(img);
  if (opts.badge != null) c.appendChild(el('div', 'badge', opts.badge));
  if (opts.count != null) c.appendChild(el('div', 'count', opts.count));
  if (opts.onClick) { c.classList.add('clickable'); c.addEventListener('click', e => { e.stopPropagation(); opts.onClick(); }); }
  return c;
}

// ---------- load ----------
async function load() {
  [DATA, DICE] = await Promise.all([
    fetch('data/callous-lab.json').then(r => r.json()),
    fetch('data/dice.json').then(r => r.json()),
  ]);
  buildSetup();
}

// ---------- setup screen ----------
const picked = new Set();
function buildSetup() {
  const wrap = $('#seekerPick'); wrap.innerHTML = '';
  DATA.seekers.forEach(sk => {
    const c = cardEl(sk.back, { alt: sk.name, onClick: () => {
      picked.has(sk.id) ? picked.delete(sk.id) : picked.add(sk.id);
      c.classList.toggle('sel', picked.has(sk.id));
      $('#startBtn').disabled = picked.size === 0;
    }});
    wrap.appendChild(c);
  });
  $('#startBtn').onclick = () => newGame({
    seekers: DATA.seekers.filter(s => picked.has(s.id)),
    firstGame: $('#optFirst').checked, hard: $('#optHard').checked, quick: $('#optQuick').checked,
  });
}

async function newGame(opt) {
  const maxH = opt.hard ? 8 : 10;
  const handSize = HAND_SIZE[opt.seekers.length];
  S = {
    opt, handSize, maxHealth: maxH, health: maxH,
    seekers: opt.seekers.map(sk => ({
      def: sk, key: sk.id.split('/').pop(),
      lanternCharged: false,
      deck: shuffle(DATA.skills.filter(s => s.seeker === sk.id.split('/').pop()).map(s => ({ ...s, uid: ++uidCounter }))),
      hand: [], discard: [],
    })),
    active: 0, turn: 1,
    wellDeck: [], wellDiscard: [], completed: [], aside: [],
    slots: [null, null, null, null],
    master: { card: rnd(DATA.masters.filter(m => m.category === 'master')), back: DATA.masters.find(m => m.category === 'master-back'),
      faceup: false, progress: 10 },
    exhaustedDeck: shuffle(DATA.exhausted.map(e => ({ ...e, uid: ++uidCounter }))),
    exhaustedInPlay: [],
    bottomReached: false, immortalityEnd: false,
    phase: 'start', exhaustedThisTurn: false, prevent: 0, played: [], attempt: null, choose: null,
    log: [],
  };
  // Well deck with copies
  let well = [];
  DATA.well.forEach(w => { for (let i = 0; i < (w.copies || 1); i++) well.push({ ...w, uid: ++uidCounter }); });
  shuffle(well);
  if (opt.firstGame) {
    const ids = DATA.firstGameWell.map(x => 'callous-lab/well/' + x);
    ids.forEach((id, i) => {
      const idx = well.findIndex(w => w.id === id);
      S.slots[i] = { card: well.splice(idx, 1)[0], progress: 0 };
    });
  } else {
    for (let i = 0; i < 4; i++) S.slots[i] = { card: well.shift(), progress: 0 };
  }
  S.wellDeck = well;
  S.wellDiscard = S.wellDeck.splice(0, opt.quick ? 13 : 3);
  S.seekers.forEach(sk => draw(sk, handSize));
  log(`Setup: ${S.seekers.map(s => s.def.name).join(' & ')} enter Callous' Lab. Hand size ${handSize}.`);
  for (let i = 0; i < 4; i++) enterPlay(i);
  $('#setup').classList.add('hidden'); $('#game').classList.remove('hidden');
  sizeBoard();
  render();
  if (opt.quick) { damage(2); await exhaust(1); }
  startTurn();
}

// ---------- core effects ----------
function log(msg) { S.log.push(msg); if (S.log.length > 60) S.log.shift(); }
function seeker() { return S.seekers[S.active]; }

function draw(sk, n) {
  for (let i = 0; i < n; i++) {
    if (!sk.deck.length) {
      if (!sk.discard.length) return;
      sk.deck = shuffle(sk.discard); sk.discard = [];
      log(`${sk.def.name} shuffles the discard pile into a new deck.`);
    }
    sk.hand.push(sk.deck.shift());
  }
}
/* source: the card dealing the damage (Laboratory doesn't double its own). */
function damage(n, unpreventable, source) {
  if (n <= 0 || S.phase === 'over') return;
  if (countInPlay('laboratory') && slug(source) !== 'laboratory') { n *= 2; log(`Laboratory doubles the damage to ${n}.`); }
  if (!unpreventable && S.prevent > 0) {
    const p = Math.min(S.prevent, n); S.prevent -= p; n -= p;
    log(`Ignore ${p} damage.`);
    if (n <= 0) return;
  }
  const angry = exhaustedIn('callous-grows-angry');
  if (angry) { n += angry; log(`Callous Grows Angry: ${angry} extra damage.`); }
  S.health = Math.max(0, S.health - n);
  log(`Suffer ${n} damage (health ${S.health}).`);
  if (S.health <= 0) lose('Your health reached 0.');
}
function heal(n) { S.health = Math.min(S.maxHealth, S.health + n); log(`Regain ${n} health (health ${S.health}).`); }
function delve(n) {
  if (S.bottomReached) return;
  const moved = S.wellDeck.splice(0, n); S.wellDiscard.push(...moved);
  log(`Delve ${moved.length}: Well deck ${S.wellDeck.length}.`);
}
function retreat(n) {
  if (S.bottomReached) return;
  const moved = S.wellDiscard.splice(Math.max(0, S.wellDiscard.length - n)); S.wellDeck.push(...moved.reverse());
  log(`Retreat ${moved.length}: Well deck ${S.wellDeck.length}.`);
}
async function exhaust(n) {
  for (let i = 0; i < n; i++) {
    if (S.phase === 'over' || !S.exhaustedDeck.length) return;
    if (countInPlay('closing-gateway')) { lose('You gained exhaustion while Closing Gateway was in play.'); return; }
    const e = S.exhaustedDeck.shift(); S.exhaustedInPlay.push(e);
    log(`Exhausted card enters play: ${e.name}.`);
    await onExhaustedEnters(e);
  }
}
/* Drained, Life Leeched Away and Looming Doom act once, then go back into the deck. */
async function onExhaustedEnters(e) {
  const sl = slug(e), b = S.bottomReached;
  render();
  await info(e, `<b>Exhausted: ${e.name}</b><br>${fmtText(e.text)}`);
  if (sl === 'drained') addMasterProgress(-(b ? 5 : 1));
  else if (sl === 'life-leeched-away') addMasterProgress(-(b ? 10 : 2));
  else if (sl === 'looming-doom') { if (b) damage(2, false, e); else log('Looming Doom: not at the bottom of the Well yet.'); }
  else return;
  S.exhaustedInPlay = S.exhaustedInPlay.filter(x => x.uid !== e.uid);
  S.exhaustedDeck.push(e); shuffle(S.exhaustedDeck);
  log(`${e.name} is shuffled back into the Exhausted deck.`);
  render();
}
function recover(n) {
  for (let i = 0; i < n && S.exhaustedInPlay.length; i++) {
    const e = S.exhaustedInPlay.pop(); S.exhaustedDeck.push(e); shuffle(S.exhaustedDeck);
    log(`Recover: ${e.name} returns to the Exhausted deck.`);
  }
}
function recoverCard(e) {
  S.exhaustedInPlay = S.exhaustedInPlay.filter(x => x.uid !== e.uid);
  S.exhaustedDeck.push(e); shuffle(S.exhaustedDeck);
  log(`Recover: ${e.name} returns to the Exhausted deck.`);
}
const fires = pile => pile.filter(c => c.effectIcon === 'fire').length;
const arrows = pile => pile.filter(c => c.effectIcon === 'arrow').length;
const chType = card => (card && card.challengeType || '').toLowerCase();
const challengeSlots = () => S.slots.map((s, j) => s && !s.flipped && s.card.kind === 'challenge' ? j : -1).filter(j => j >= 0);
function discardCards(sk, cards) {
  const ids = new Set(cards.map(c => c.uid));
  sk.hand = sk.hand.filter(c => !ids.has(c.uid));
  sk.discard.push(...cards);
}
function takePlayed(card) { S.played = S.played.filter(p => p.card.uid !== card.uid); }
function shuffleDiscardIn(sk) { sk.deck.push(...sk.discard); sk.discard = []; shuffle(sk.deck); }

/* Every discard from a hand goes through here: Callous Grows Bored (1 extra card)
 * and The Anomaly (1 damage per card discarded). */
async function discardFromHand(sk, cards) {
  if (!cards.length || S.phase === 'over') return;
  discardCards(sk, cards);
  let n = cards.length;
  for (let k = 0; k < exhaustedIn('callous-grows-bored'); k++) {
    if (!sk.hand.length) {
      if (countInPlay('hypnotic-eye')) { lose('Hypnotic Eye: you had to discard more cards than you had in hand.'); return; }
      break;
    }
    const [c] = await pickCards(handItems(sk.hand), { text: '<b>Callous Grows Bored</b>: tap 1 extra card to discard.' });
    discardCards(sk, [c]); n++;
    log(`Callous Grows Bored: ${sk.def.name} discards ${c.name} too.`);
  }
  if (countInPlay('the-anomaly')) {
    const an = inPlay('the-anomaly')[0].card;
    log(`The Anomaly: suffer 1 damage per card discarded (${n}).`);
    damage(n, false, an);
    if (S.phase !== 'over') await info(an, `<b>The Anomaly</b>: you discarded ${n} card${n > 1 ? 's' : ''} from your hand and suffer ${n} damage.`);
  }
  render();
}

/* "When this challenge enters play" effects, plus Callous' Cipher's 2 progress. Sync. */
function enterPlay(i) {
  const s = S.slots[i];
  if (!s || s.card.kind !== 'challenge') return;
  const c = s.card, sl = slug(c);
  if (S.cipherDone && chType(c) !== 'combat' && !progressBlocked(s)) { s.progress += 2; log(`Callous' Cipher: ${c.name} enters with 2 progress.`); }
  if (/^husk/.test(sl)) { log(`${c.name} enters play: remove 1 progress from Callous.`); addMasterProgress(-1); }
  if (sl === 'hungry-chest' && !progressBlocked(s)) {
    let moved = 0;
    S.slots.forEach((o, j) => { if (o && j !== i && !o.flipped && o.progress > 0) { o.progress--; moved++; } });
    if (S.master.progress > 0) { moved++; addMasterProgress(-1); }
    s.progress += moved;
    log(`Hungry Chest takes 1 progress from every other card (${moved}).`);
  }
}

/* Discard a challenge by an effect. Returns true if it actually left play. */
async function discardChallenge(i) {
  const s = S.slots[i];
  if (!s || S.phase === 'over') return false;
  const c = s.card, sl = slug(c);
  if (!canDiscard(s)) { log(`${c.name} cannot be discarded.`); await info(c, `<b>${c.name}</b> cannot be discarded.`); return false; }
  if (s.gauntlet) {
    s.flipped = true; s.progress = 0;
    log(`${c.name} is discarded and flips over: ${c.backText}`);
    render();
    await info({ image: c.back }, `<b>${c.name}</b> is discarded, so it flips over.<br><b>${c.backText}</b>`);
    await checkAutoComplete();
    return true;
  }
  if (sl === 'the-gigant') {
    log('The Gigant would be discarded: add 5 progress instead.');
    await info(c, '<b>The Gigant</b> would be discarded, so you add 5 progress to it instead.');
    await addProgress(i, 5);
    return false;
  }
  if (sl === 'crystal-brute') {
    const sk = seeker();
    log(`Crystal Brute would be discarded: ${sk.def.name} discards their hand instead.`);
    await info(c, '<b>Crystal Brute</b> would be discarded, so you discard your hand instead.');
    await discardFromHand(sk, [...sk.hand]);
    return false;
  }
  S.slots[i] = null; S.wellDiscard.push(c);
  log(`${c.name} is discarded.`);
  render();
  if (sl === 'the-gravesite') { lose('The Gravesite was discarded.'); return true; }
  const fe = inPlay('failed-experiment');
  if (fe.length) {
    log(`Failed Experiment: suffer ${2 * fe.length} damage.`);
    damage(2 * fe.length, false, fe[0].card);
    if (S.phase !== 'over') await info(fe[0].card, `<b>Failed Experiment</b>: another challenge was discarded, so you suffer ${2 * fe.length} damage.`);
  }
  await checkAutoComplete();
  return true;
}

/* Complete a slot (Well card, gauntlet card or the Master 'M').
 * o: reward (override), head, breakdown, note, dice. */
async function completeSlot(i, o = {}) {
  const s = getSlot(i);
  if (!s || S.phase === 'over') return;
  const c = s.card, sl = slug(c), sk = seeker();
  if (s.master) return winGame();
  const head = o.head || `<b>${c.name} is completed!</b>`;
  const body = o.breakdown ? ` ${o.breakdown}` : '';
  if (s.gauntlet) {
    s.flipped = true; s.progress = 0;
    log(`${c.name} is completed and flips over: ${c.backText}`);
    render();
    await info({ image: c.back }, `${head}${body}<br>It flips over: <b>${c.backText}</b>`, o.dice);
    await checkAutoComplete();
    return;
  }
  const excess = s.progress - difficulty(s);
  const reward = o.reward || c.reward;
  S.slots[i] = null;
  (sl === 'callous-cipher' ? S.aside : S.completed).push(c);
  log(`${c.name} is completed! Reward: ${rewardText(c, reward)}.`);
  render();
  await info(c, `${head}${body}<br>${o.breakdown ? '' : sk.def.name + ' takes the reward: '}Reward: ${rewardText(c, reward)}${o.note || ''}`, o.dice);
  if (reward && reward[0] === 'special') {
    if (sl === 'cryptic-device') {
      sk.lanternCharged = true; log(`${sk.def.name}'s lantern is charged.`);
      const j = await pickChallenge(challengeSlots().filter(x => canDiscard(S.slots[x])), '<b>Cryptic Device</b>: you may tap another challenge to discard it.', 'Skip');
      if (j != null) await discardChallenge(j);
    } else if (sl === 'extraction-room') { delve(3); addMasterProgress(2); }
  } else await applyEffect(reward, c);
  if (S.phase === 'over') return;
  if (sl === 'callous-cipher') {
    S.cipherDone = true;
    await info(c, "<b>Callous' Cipher</b> is set aside. From now on every non-Combat challenge enters play with 2 progress.");
  } else if (sl === 'planetarium' && excess > 0) {
    draw(sk, excess); log(`Planetarium: draw ${excess} for excess progress.`);
    await info(c, `<b>Planetarium</b>: ${excess} excess progress, so ${sk.def.name} draws ${excess}.`);
  } else if (sl === 'the-gravesite') { addMasterProgress(2); }
  await checkAutoComplete();
}

/* Progress reaching difficulty outside an attempt completes the card right away
 * (difficulty can drop when Triplets/Resonant Stones leave or gauntlet cards flip). */
async function checkAutoComplete() {
  let again = true;
  while (again && S.phase !== 'over') {
    again = false;
    for (let i = 0; i < 4; i++) {
      const s = S.slots[i];
      if (!s || s.flipped || s.card.kind !== 'challenge') continue;
      if (S.attempt && S.attempt.slot === i && S.attempt.step !== 'resolved') continue;
      if (s.progress >= difficulty(s)) { await completeSlot(i); again = true; break; }
    }
  }
  if (S.phase === 'over' || !S.bottomReached || immortalityActive()) return;
  if (S.attempt && S.attempt.slot === 'M' && S.attempt.step !== 'resolved') return;
  if (S.master.progress >= difficulty(masterSlot())) {
    log('Callous has enough progress to be defeated.');
    winGame();
  }
}

/* Add progress to a Well slot. If it reaches the difficulty outside an
 * attempt, it's completed right away and the active Seeker takes the reward. */
async function addProgress(i, n, force) {
  const slot = S.slots[i];
  if (!slot || slot.flipped || n <= 0 || S.phase === 'over') return;
  if (!force && progressBlocked(slot)) { log(`Guardian: no progress can be added to ${slot.card.name}.`); render(); return; }
  slot.progress += n;
  log(`Add ${n} progress to ${slot.card.name} (${slot.progress}/${fmtDiff(difficulty(slot))}).`);
  const beingAttempted = S.attempt && S.attempt.slot === i && S.attempt.step !== 'resolved';
  if (slot.card.kind === 'challenge' && !beingAttempted && slot.progress >= difficulty(slot)) await completeSlot(i);
  render();
}

/* Tap-to-choose overlay. items: [{img, value, label?, badge?}].
 * opts: text, min (1), max (1), skip (button label or null), confirm.
 * With max 1, tapping a card chooses it. Resolves to the chosen values ([] = skipped). */
function pickCards(items, opts) {
  const min = opts.min ?? 1, max = opts.max ?? 1;
  return new Promise(res => showOverlay(o => {
    const chosen = new Set();
    const finish = vals => { hideOverlay(); res(vals); render(); };
    o.appendChild(el('div', 'msg', opts.text));
    const row = el('div', 'cardrow' + (items.length > 4 ? ' many' : ''));
    const btns = el('div', 'btnrow');
    let confirm = null;
    const upd = () => { if (confirm) { confirm.disabled = chosen.size < min; confirm.textContent = `${opts.confirm || 'Done'} (${chosen.size})`; } };
    items.forEach((it, i) => {
      const c = cardEl(it.img, { cls: 'playable', badge: it.badge, count: it.label, onClick: () => {
        if (max === 1) return finish([it.value]);
        if (chosen.has(i)) chosen.delete(i); else if (chosen.size < max) chosen.add(i);
        c.classList.toggle('picked', chosen.has(i)); upd();
      }});
      row.appendChild(c);
    });
    o.appendChild(row);
    if (max > 1) { confirm = el('button', '', ''); confirm.onclick = () => finish(items.filter((_, i) => chosen.has(i)).map(x => x.value)); btns.appendChild(confirm); }
    if (opts.skip) { const s = el('button', '', opts.skip); s.onclick = () => finish([]); btns.appendChild(s); }
    upd();
    if (btns.children.length) o.appendChild(btns);
  }));
}
const handItems = cards => cards.map(c => ({ img: c.image, value: c }));
async function pickChallenge(targets, text, skip) {
  if (!targets.length) return null;
  const r = await pickCards(targets.map(j => ({ img: S.slots[j].card.image, value: j, badge: S.slots[j].progress || null })), { text, skip });
  return r.length ? r[0] : null;
}
/* "You may charge your lantern or recover 1 exhaustion": tap the lantern or an Exhausted card. */
async function pickLanternOrRecover(sk, text) {
  const items = [];
  if (!sk.lanternCharged) items.push({ img: sk.def.lantern.image, value: 'lantern', label: 'Charge' });
  S.exhaustedInPlay.forEach(e => items.push({ img: e.image, value: e, label: 'Recover' }));
  if (!items.length) return null;
  const r = await pickCards(items, { text, skip: 'Skip' });
  return r.length ? r[0] : null;
}
function applyLanternOrRecover(sk, choice) {
  if (choice === 'lantern') { sk.lanternCharged = true; log(`${sk.def.name}'s lantern is charged.`); }
  else recoverCard(choice);
}

// ---------- Seeker powers ----------
/* Roland, True Friend: each time he boosts with a {fire}, the boosted Seeker may draw a card. */
async function trueFriend(booster) {
  if (S.seekers[booster].key !== 'roland') return;
  const t = seeker();
  if (!t.deck.length && !t.discard.length) return;
  const r = await pickCards([{ img: t.def.skillBack, value: 1, label: 'Draw 1' }],
    { text: `<b>True Friend</b>: ${t.def.name} may draw a card. Tap the deck to draw.`, skip: 'Skip' });
  if (r.length) { draw(t, 1); log(`True Friend: ${t.def.name} draws 1.`); }
}
/* Valora, Guardian From Afar: each {arrow} she plays as an action or boost may
 * add 1 progress to a challenge not being attempted. */
async function guardianFromAfar(player, isAction) {
  if (S.seekers[player].key !== 'valora' || S.phase === 'over') return;
  const a = S.attempt;
  const j = await pickChallenge(challengeSlots().filter(x => x !== a.slot),
    '<b>Guardian From Afar</b>: tap a challenge to add 1 progress to it.', 'Skip');
  if (j == null) return;
  if (isAction) a.guardian = S.slots[j].card.uid;
  await addProgress(j, 1);
}

function addMasterProgress(n) {
  S.master.progress = Math.max(0, S.master.progress + n);
  log(`${n >= 0 ? 'Add' : 'Remove'} ${Math.abs(n)} progress ${n >= 0 ? 'to' : 'from'} Callous (${S.master.progress}).`);
  if (!S.bottomReached && S.master.progress <= 0) lose('All progress was removed from Callous before the bottom of the Well.');
}

/* Apply a reward/penalty array. Returns a promise (discard needs a choice). */
async function applyEffect(e, card) {
  if (!e || S.phase === 'over') return;
  if (e[0] === 'special') return;     // specials are handled by completeSlot / applyPenalty
  const [n, kind] = e;
  const sk = seeker();
  switch (kind) {
    case 'delve': delve(n); break;
    case 'retreat': retreat(n); break;
    case 'heal': heal(n); break;
    case 'damage': damage(n, false, card); break;
    case 'draw': draw(sk, n); log(`${sk.def.name} draws ${n}.`); break;
    case 'exhaust': await exhaust(n); break;
    case 'recover': recover(n); break;
    case 'lantern': sk.lanternCharged = true; log(`${sk.def.name}'s lantern is charged.`); break;
    case 'discard': await chooseDiscard(sk, n); break;
  }
}

/* Discard n cards of your choice (tap them). Hypnotic Eye: too few cards = lose. */
async function chooseDiscard(sk, n) {
  if (n <= 0 || S.phase === 'over') return;
  if (n > sk.hand.length && countInPlay('hypnotic-eye')) { lose(`Hypnotic Eye: you had to discard ${n} but had ${sk.hand.length} in hand.`); return; }
  if (sk.hand.length <= n) {
    log(`${sk.def.name} discards their whole hand (${sk.hand.length}).`);
    return discardFromHand(sk, [...sk.hand]);
  }
  const picks = await pickCards(handItems(sk.hand), { text: `Tap ${n} card${n > 1 ? 's' : ''} to discard.`, min: n, max: n, confirm: 'Discard' });
  log(`${sk.def.name} discards ${picks.map(c => c.name).join(', ')}.`);
  await discardFromHand(sk, picks);
}

function lose(why) {
  if (S.phase === 'over') return;
  S.phase = 'over'; log('Defeat: ' + why);
  render();
  showOverlay(o => {
    o.appendChild(cardEl(S.master.back.image));
    o.appendChild(el('div', 'msg', `<b>Defeat.</b> ${why}`));
    const b = el('button', 'big', 'New game'); b.onclick = () => location.reload(); o.appendChild(b);
  });
}

function winGame(how) {
  if (S.phase === 'over') return;
  S.phase = 'over'; log('Victory!');
  render();
  const ach = [];
  if (S.bottomReached && S.slots.every(s => s && s.flipped)) ach.push('"...But All Things Come to an End." (all 4 gauntlet cards facedown)');
  if (['callous-grows-bored', 'callous-grows-angry', 'give-me-your-essence'].every(x => exhaustedIn(x))) ach.push('Take a Chill Pill, Dude');
  if (how === 'immortality') ach.push('Immortality Ended');
  if (S.completed.some(c => slug(c) === 'the-gigant') && S.seekers.some(sk => sk.key === 'valora')) ach.push('Timberrrrr!');
  showOverlay(o => {
    o.classList.add('win');
    o.appendChild(el('h2', 'wintitle', 'Victory!'));
    o.appendChild(cardEl((S.master.faceup ? S.master.card : S.master.back).image));
    const why = how === 'immortality' ? "Immortality's End: Callous had 13 or more progress at the bottom of the Well."
      : `${S.master.card.name} is beaten. Callous is defeated and the Seekers return to Guildmaster Leera in triumph.`;
    o.appendChild(el('div', 'msg', `${why}<br>Turn ${S.turn} · health ${S.health}/${S.maxHealth}${ach.length ? '<br><br><b>Achievements</b><br>' + ach.join('<br>') : ''}`));
    const b = el('button', 'big', 'New game'); b.onclick = () => location.reload(); o.appendChild(b);
  });
}

// ---------- turn flow ----------
function startTurn() {
  if (S.phase === 'over') return;
  S.phase = 'start'; S.exhaustedThisTurn = false; S.played = []; S.attempt = null; S.prevent = 0;
  render();
}

async function doExhaust() {
  const sk = seeker();
  S.exhaustedThisTurn = true;
  log(`${sk.def.name} exhausts.`);
  if (sk.hand.length) await discardFromHand(sk, [...sk.hand]);
  await exhaust(1);
  if (S.phase === 'over') return;
  draw(sk, S.handSize);
  log(`${sk.def.name} draws a new hand.`);
  render();
}

async function chooseWell(i) {
  const slot = S.slots[i], sk = seeker();
  if (!slot || slot.flipped) return;
  if (slot.card.kind === 'event') { await resolveEvent(i); if (S.phase !== 'over') await endTurn(); return; }
  S.phase = 'attempt';
  S.attempt = { slot: i, card: slot.card, step: 'action', action: null, actionValue: 0, mods: [], boosts: [], noRoll: false, dice: null, guardian: null };
  log(`${sk.def.name} attempts ${slot.card.name}.`);
  const sl = slug(slot.card);
  if (sl === '0003') { S.attempt.noRoll = true; log('"0003": don\'t roll for this attempt.'); }
  if (sl === 'inky-morass' && sk.hand.length) {
    S.attempt.step = 'busy'; render();
    const [c] = await pickCards(handItems(sk.hand), { text: '<b>Inky Morass</b>: you must first discard a card. Tap one.' });
    log(`Inky Morass: ${sk.def.name} discards ${c.name}.`);
    await discardFromHand(sk, [c]);
    if (S.phase === 'over') return;
    S.attempt.step = 'action';
  }
  render();
}

/* Attempt the Master. With 2+ vulnerabilities, tap a flipped gauntlet card to declare its color. */
async function chooseMaster() {
  const vul = [...new Set(vulnerableColors())];
  S.phase = 'attempt';
  const a = S.attempt = { slot: 'M', card: S.master.card, color: null, step: 'busy', action: null, actionValue: 0, mods: [], boosts: [], noRoll: false, dice: null, guardian: null };
  render();
  if (vul.length > 1) {
    const items = S.slots.filter(s => s && s.gauntlet && s.flipped && /vulnerable/i.test(s.card.backText))
      .map(s => ({ img: s.card.back, value: s.card.backText.match(/vulnerable to (\w+)/i)[1].toLowerCase() }));
    const [c] = await pickCards(items, { text: `<b>${S.master.card.name}</b>: Callous is vulnerable to ${vul.join(' and ')}. Tap a card to declare that color. Skills, boosts and dice must all match it.` });
    a.color = c;
  } else a.color = vul[0] || 'black';
  log(`${seeker().def.name} attempts Callous (${S.master.card.name}) as ${a.color}.`);
  a.step = 'action';
  render();
}

async function resolveEvent(i) {
  const card = S.slots[i].card;
  log(`${seeker().def.name} resolves event: ${card.name}.`);
  const slug = card.id.split('/').pop();
  if (slug === 'immortalitys-end') {
    addMasterProgress(2); S.aside.push(card); S.slots[i] = null; S.immortalityEnd = true;
    await info(card, 'Added 2 progress to Callous and set this card aside.');
  } else if (slug === 'the-healing-pool') {
    heal(3); S.wellDiscard.push(card); S.slots[i] = null;
    addMasterProgress(-2);
    if (S.phase !== 'over') await info(card, 'Regained 3 health and removed 2 progress from Callous.');
  } else if (slug === 'stolen-essence') {
    S.wellDiscard.push(card); S.slots[i] = null;
    const targets = challengeSlots().filter(j => canDiscard(S.slots[j]));
    if (targets.length) {
      const j = await pickChallenge(targets, '<b>Stolen Essence</b>: tap a challenge to discard.');
      const t = S.slots[j].card;
      const gone = await discardChallenge(j);
      if (gone && /^husk/.test(slug(t)) && S.phase !== 'over') {
        const sk = seeker();
        await discardFromHand(sk, [...sk.hand]);
        if (S.phase === 'over') return;
        draw(sk, S.handSize);
        log(`Stolen Essence: ${sk.def.name} draws a new hand without gaining exhaustion.`);
        await info(card, `${t.name} was a Husk: you discard your hand and draw a new one without gaining exhaustion.`);
      }
    }
  } else {
    S.wellDiscard.push(card); S.slots[i] = null;
    await info(card, 'This event is not automated yet. Follow its text yourself.');
  }
}

function pickWellCard(targets, text) {
  return new Promise(res => { S.pick = { targets, text, res: j => { S.pick = null; res(j); } }; render(); });
}

// ---------- attempt ----------
const attemptCard = () => S.attempt.card;   // stays known after the card leaves its slot
const challengeColor = () => S.attempt.color || S.attempt.card.color;
const matchColors = (colors, c) => c !== 'black' && (colors || []).some(x => x === c || x === 'white');
const canBeAction = card => card.value != null;            // Compassionate can't be an action
const boostHasIcon = (card, icon) => (card.boost.bonus || '').includes(`{${icon}}`);
const actionName = () => S.attempt && S.attempt.action && !S.attempt.action.lantern ? S.attempt.action.card.name : '';

/* Boost value including "+3 vs. Trap" style bonuses. */
function boostValue(card, ch) {
  let v = card.boost.value || 0;
  const m = (card.boost.bonus || '').match(/\+(\d+)\s*vs\.?\s*(\w+)/i);
  if (m && chType(ch) === m[2].toLowerCase()) v += +m[1];
  return v;
}

/* Action ability text that changes the value or the attempt when played. */
async function onActionPlayed(card) {
  const sk = seeker(), a = S.attempt, slot = getSlot(a.slot), ch = slot.card, type = chType(ch);
  let v = card.value || 0;
  const mods = [];
  switch (card.name) {
    case "A Scholar's Heart": if (type === 'combat') { v -= 2; mods.push('−2 vs. Combat'); } break;
    case 'Trailblazer': if (slot.progress > 0) { v -= 4; mods.push('−4, challenge has progress'); } break;
    case 'Shot to the Knee': { const n = arrows(sk.hand); v += n; mods.push(`+${n} for arrows in hand`); break; }
    case 'Well-Timed Blow': { const n = fires(sk.discard); v += n; a.noRoll = true; mods.push(`+${n} for fire in discard, no roll`); break; }
    case 'Sharp Eyes': a.noRoll = true; mods.push('no roll'); break;
    case 'Stout Build': S.prevent++; mods.push('ignore 1 damage this turn'); break;
    case 'Honed Reflexes': if (type === 'trap') { S.prevent++; mods.push('ignore 1 damage (Trap)'); } break;
    case 'Firebolt': {
      const fc = sk.hand.filter(c => c.effectIcon === 'fire');
      if (fc.length) {
        const picks = await pickCards(handItems(fc), { text: '<b>Firebolt</b>: tap fire cards to discard. +2 for each.', min: 0, max: fc.length, confirm: 'Discard' });
        await discardFromHand(sk, picks); v += 2 * picks.length;
        if (picks.length) { mods.push(`+${2 * picks.length} for ${picks.length} fire discarded`); log(`Firebolt: discard ${picks.length} fire.`); }
      }
      break;
    }
    case 'Lucky Beard Comb': mods.push('value set before rolling'); break;
  }
  if (card.effectIcon === 'arrow' && sk.hand.some(c => c.name === "Valora's Bow")) { v += 1; mods.push("+1 Valora's Bow"); }
  a.actionValue = Math.max(0, v);
  a.mods = mods;
}

async function playAction(card) {
  const sk = seeker(), a = S.attempt;
  sk.hand = sk.hand.filter(c => c.uid !== card.uid);
  a.action = { card, owner: S.active };
  S.played.push({ card, owner: S.active });
  a.step = 'busy'; render();
  await onActionPlayed(card);
  log(`Action: ${card.name} (+${a.actionValue}${a.mods.length ? ', ' + a.mods.join(', ') : ''}).`);
  if (card.effectIcon === 'arrow') await guardianFromAfar(S.active, true);
  if (S.phase === 'over') return;
  a.step = 'boost';
  render();
}

async function playLantern(x) {
  const sk = seeker(), a = S.attempt, L = sk.def.lantern;
  let v;
  a.step = 'busy'; render();
  if (sk.key === 'roland') {
    if (sk.hand.length) {
      const picks = await pickCards(handItems(sk.hand), { text: '<b>Purity</b>: before this action, tap any cards to discard. +1 per fire in your discard pile.', min: 0, max: sk.hand.length, confirm: 'Discard' });
      await discardFromHand(sk, picks);
      if (picks.length) log(`Purity: discard ${picks.length}.`);
      if (S.phase === 'over') return;
    }
    const f = fires(sk.discard);
    v = 5 + f;
    log(`Action: lantern ${L.name} (5 + ${f} fire in discard = +${v}).`);
  } else { v = x; a.noRoll = true; log(`Action: lantern ${L.name} (X = ${x}, no roll).`); }
  a.action = { lantern: true, card: L, owner: S.active };
  a.actionValue = v; a.mods = [];
  a.step = 'boost';
  render();
}

function boostSources() {
  // solo: your own hand; two-handed: the other Seeker's hand
  return S.seekers.length === 1 ? [S.active] : S.seekers.map((_, i) => i).filter(i => i !== S.active);
}
async function playBoost(card, owner) {
  const sk = S.seekers[owner], a = S.attempt;
  sk.hand = sk.hand.filter(c => c.uid !== card.uid);
  const value = boostValue(card, attemptCard());
  a.boosts.push({ card, owner, value });
  S.played.push({ card, owner });
  log(`Boost from ${sk.def.name}: ${card.name} (+${value}).`);
  a.step = 'busy'; render();
  if (boostHasIcon(card, 'fire')) await trueFriend(owner);
  if (boostHasIcon(card, 'arrow')) await guardianFromAfar(owner, false);
  if (S.phase === 'over') return;
  if (a.boosts.length >= 2) return toRollStep();
  a.step = 'boost';
  render();
}
function finishBoosts() { toRollStep(); }
function skipAction() { const a = S.attempt; a.mods = []; log('No action.'); if (a.noRoll) return resolveAttempt(); a.step = 'roll'; render(); }

/* "Before rolling" effects, then roll or resolve. */
async function toRollStep() {
  const a = S.attempt, sk = seeker();
  if (actionName() === 'Lucky Beard Comb' && !a.combDone) {
    a.combDone = true; a.step = 'busy'; render();
    if (!sk.deck.length && sk.discard.length) { sk.deck = shuffle(sk.discard); sk.discard = []; }
    const top = sk.deck.shift();
    if (top) {
      sk.discard.push(top);
      const v = (top.value || 0) + (top.effectIcon === 'fire' ? 2 : 0);
      a.actionValue = v; a.mods = [`= ${top.name}${top.effectIcon === 'fire' ? ' +2 fire' : ''}`];
      log(`Lucky Beard Comb discards ${top.name}: value ${v}.`);
      await info(top, `<b>Lucky Beard Comb</b> discards ${top.name} from your deck.<br>Action value: <b>${v}</b>`);
    } else { a.actionValue = 0; a.mods = ['no card to discard']; }
  }
  if (a.noRoll) return resolveAttempt();
  a.step = 'roll';
  render();
}

/* Eyes of the Huntress: discard from hand before a roll to skip it. */
async function useEyes(card, owner) {
  const sk = S.seekers[owner];
  S.attempt.step = 'busy';
  log(`${sk.def.name} discards Eyes of the Huntress to skip the roll.`);
  await discardFromHand(sk, [card]);
  if (S.phase === 'over') return;
  S.attempt.noRoll = true; S.attempt.mods = [...(S.attempt.mods || []), 'roll skipped (Eyes of the Huntress)'];
  resolveAttempt();
}

/* 3D dice: each die is a cube with its 6 face images. It tumbles, then lands on the rolled face. */
const CUBE_SIDES = ['front', 'back', 'right', 'left', 'top', 'bottom'];
const CUBE_LAND = [[0, 0], [0, 180], [0, -90], [0, 90], [-90, 0], [90, 0]];   // [rotX, rotY] that shows each side
function animateDice(rolls, col) {
  return new Promise(res => {
    const stage = el('div', 'dicestage');
    const row = el('div', 'dicestage-row');
    stage.appendChild(row);
    const cubes = rolls.map((r, n) => {
      const wrap = el('div', 'die3d-wrap');
      wrap.style.animationDelay = `${n * 60}ms`;
      const cube = el('div', 'die3d');
      r.faces.forEach((f, k) => { const side = el('div', 'face ' + CUBE_SIDES[k]); side.style.backgroundImage = `url(${f.image})`; cube.appendChild(side); });
      // start at a random tumble
      cube.style.transform = `rotateX(${Math.random() * 360}deg) rotateY(${Math.random() * 360}deg) rotateZ(${Math.random() * 360}deg)`;
      wrap.appendChild(cube); row.appendChild(wrap);
      return { wrap, cube, r };
    });
    document.body.appendChild(stage);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      cubes.forEach(({ cube, r }, n) => {
        const [x, y] = CUBE_LAND[r.idx];
        const sx = 360 * (2 + Math.floor(Math.random() * 2)) * (Math.random() < .5 ? 1 : -1);
        const sy = 360 * (2 + Math.floor(Math.random() * 2)) * (Math.random() < .5 ? 1 : -1);
        cube.style.transitionDelay = `${n * 60}ms`;
        cube.style.transform = `rotateX(${x + sx}deg) rotateY(${y + sy}deg) rotateZ(0deg)`;
      });
    }));
    setTimeout(() => {
      cubes.forEach(({ wrap, r }) => { const f = r.faces[r.idx]; if (f.matches ? f.matches.includes(col) : f.result === col) wrap.classList.add('hit'); });
    }, 1350);
    let done = false;
    const finish = () => { if (done) return; done = true; stage.remove(); res(); };
    stage.addEventListener('click', finish);
    setTimeout(finish, 2100);
  });
}

async function rollDice() {
  const a = S.attempt, col = challengeColor();
  if (a.step === 'rolling') return;
  const rolls = [];
  for (let i = 0; i < DICE.dice.skill.count; i++) rolls.push({ faces: DICE.dice.skill.faces, idx: Math.floor(Math.random() * 6) });
  rolls.push({ faces: DICE.dice['light-dark'].faces, idx: Math.floor(Math.random() * 6) });
  a.step = 'rolling';
  render();
  await animateDice(rolls, col);
  a.dice = rolls.map(r => r.faces[r.idx]).map(f => ({ ...f, hit: f.matches ? f.matches.includes(col) : f.result === col }));
  render();
  setTimeout(async () => {
    await afterRoll();
    if (S.phase === 'over') return;
    if (!a.rerolled && actionName() === 'Well-Traveled' && chType(attemptCard()) === 'obstacle') { a.step = 'reroll'; render(); }
    else resolveAttempt();
  }, 150);
}
/* Roll triggers: "...but all things come to an end." and Mental Parasite. */
async function afterRoll() {
  const a = S.attempt, col = challengeColor();
  const imm = S.slots.find(s => s && s.gauntlet && s.flipped && slug(s.card) === 'immortality');
  if (imm && !a.dice.slice(0, 3).some(d => d.result === col)) {
    imm.flipped = false; imm.progress = 0;
    log('None of the 3 skill dice matched: Immortality turns faceup again.');
    render();
    await info(imm.card, `None of the 3 skill dice matched ${col}, so <b>Immortality</b> turns faceup again. You can't defeat Callous while it's faceup.`, a.dice);
  }
  if (a.dice.some(d => d.result === 'dark')) {
    for (let k = 0; k < countInPlay('mental-parasite') && S.phase !== 'over'; k++) {
      log('Mental Parasite: you rolled Darkness, discard a card.');
      await info(inPlay('mental-parasite')[0].card, '<b>Mental Parasite</b>: you rolled Darkness, so you discard a card.', a.dice);
      await chooseDiscard(seeker(), 1);
    }
  }
}
function reroll() { S.attempt.rerolled = true; log('Well-Traveled: re-roll all 4 dice.'); rollDice(); }

async function resolveAttempt() {
  const a = S.attempt;
  if (!a || a.step === 'resolved' || S.phase === 'over') return;
  const slot = getSlot(a.slot), card = slot.card, type = chType(card), name = actionName();
  const diceHits = a.dice ? a.dice.filter(d => d.hit).length : 0;
  const boostTotal = a.boosts.reduce((s, b) => s + b.value, 0);
  let gained = a.actionValue + boostTotal + diceHits;
  const blocked = progressBlocked(slot);
  if (blocked) gained = 0;
  slot.progress += gained;
  const diff = difficulty(slot);
  const immortal = slot.master && immortalityActive();
  const done = slot.progress >= diff && !immortal;
  a.step = 'resolved';
  render();
  const parts = [];
  if (a.action) parts.push(`${a.action.card.name} +${a.actionValue}${a.mods && a.mods.length ? ` (${a.mods.join(', ')})` : ''}`);
  a.boosts.forEach(b => parts.push(`boost ${b.card.name} +${b.value}`));
  if (a.dice) parts.push(`dice +${diceHits}`);
  let breakdown = `${parts.join(', ') || 'nothing'} → <b>${slot.progress} / ${fmtDiff(diff)}</b>`;
  if (blocked) breakdown += '<br>Guardian: no progress can be added to this challenge.';
  if (done) {
    let reward = card.reward;
    let note = '';
    if (name === 'Master Tracker' && type === 'combat' && reward && reward[1] === 'delve') {
      reward = [reward[0] * 2, 'delve']; note = '<br>Master Tracker doubles the delve.';
    }
    await completeSlot(a.slot, { reward, note, breakdown, head: '<b>Complete!</b>', dice: a.dice });
    if (S.phase === 'over') return;
  } else if (slot.master) {
    await failMaster(breakdown, immortal && slot.progress >= diff);
  } else if (name === 'Meteor Throw' && type === 'combat') {
    log(`Failed ${card.name}; Meteor Throw discards it without its penalty.`);
    await info(card, `<b>Failed.</b> ${breakdown}<br>Meteor Throw: the Combat is discarded and you ignore its penalty.`, a.dice);
    await discardChallenge(a.slot);
  } else {
    const ignore = name === 'Hammer and Tongs' || (name === 'Capture Rune' && type === 'combat');
    const times = 1 + countInPlay('resonant-stone') - (slug(card) === 'resonant-stone' ? 1 : 0);
    log(`Failed ${card.name} (${slot.progress}/${fmtDiff(diff)}).${ignore ? ` ${name} ignores the penalty.` : ` Penalty: ${penaltyText(card)}.`}`);
    await info(card, `<b>Failed.</b> ${breakdown}<br>${ignore ? `${name}: you ignore the penalty (${penaltyText(card)}).` : `Penalty: ${penaltyText(card)}`}` +
      `${times > 1 ? `<br>Resonant Stone: you fail it ${times} times.` : ''}<br><span class="tap">The progress stays on the card.</span>`, a.dice);
    for (let k = 0; k < times && S.phase !== 'over'; k++) {
      if (!S.slots[a.slot] || S.slots[a.slot].card.uid !== card.uid) break;   // discarded by Sapience Test
      await failOnce(a.slot, card, ignore, k > 0);
    }
    if (S.phase !== 'over' && countInPlay('observer') && S.slots[a.slot] && S.slots[a.slot].card.uid === card.uid) {
      log(`Observer: ${card.name} was failed, so it is discarded.`);
      await info(inPlay('observer')[0].card, `<b>Observer</b>: ${card.name} was failed, so it is discarded.`);
      await discardChallenge(a.slot);
    }
  }
  if (S.phase === 'over') return;
  await afterAction();
  if (S.phase !== 'over') await endTurn();
}

/* One failure of a Well/gauntlet challenge (Resonant Stone can make it happen again). */
async function failOnce(i, card, ignore, extra) {
  const a = S.attempt, dark = a.dice && a.dice.some(d => d.result === 'dark');
  if (extra) log(`Resonant Stone: ${card.name} fails one extra time.`);
  if (!ignore) {
    if (slug(card) === 'sapience-test') {
      const r = await pickCards([{ img: card.image, value: 1, label: 'Discard it' }],
        { text: `<b>Sapience Test</b>${extra ? ' (extra fail)' : ''}: tap it to discard it instead of the penalty (${penaltyText(card)}).`, skip: 'Take the penalty' });
      if (r.length) await discardChallenge(i);
      else await applyPenalty(card, i);
    } else {
      if (extra) await info(card, `<b>Resonant Stone</b>: ${card.name} fails one extra time.<br>Penalty: ${penaltyText(card)}`);
      await applyPenalty(card, i);
    }
  }
  if (dark && S.phase !== 'over') {
    for (const orb of inPlay('seeking-orbs')) {
      if (orb.card.uid === card.uid || S.phase === 'over') continue;
      log('Seeking Orbs: you failed another challenge and rolled Darkness: suffer 1 damage.');
      damage(1, false, orb.card);
      if (S.phase !== 'over') await info(orb.card, '<b>Seeking Orbs</b>: you failed another challenge and rolled Darkness, so you suffer 1 damage.');
    }
  }
}

async function applyPenalty(card, i) {
  const p = card.penalty, sk = seeker(), a = S.attempt;
  if (!p || S.phase === 'over') return;
  if (p[0] !== 'special') return applyEffect(p, card);
  const s = S.slots[i];
  switch (slug(card)) {
    case 'exquisite-bloom': {
      const need = s ? Math.max(0, difficulty(s) - s.progress) : 0;
      log(`Exquisite Bloom: discard ${need} (progress still needed).`);
      await chooseDiscard(sk, need);
      break;
    }
    case 'extraction-room': {
      const husks = S.slots.filter(x => x && !x.flipped && /^husk/.test(slug(x.card))).length;
      log(`Extraction Room: remove ${1 + husks} progress from Callous.`);
      addMasterProgress(-(1 + husks));
      break;
    }
    case 'the-lifeform': {
      const v = a && a.action ? a.actionValue : 10;
      log(`The Lifeform: suffer ${v} damage.`);
      damage(v, false, card);
      break;
    }
  }
}

/* Failing the Master: its penalty only happens if the Light and Darkness die shows Darkness. */
async function failMaster(breakdown, blockedByImmortality) {
  const a = S.attempt, m = S.master.card, sk = seeker();
  const dark = a.dice && a.dice.some(d => d.result === 'dark');
  const why = blockedByImmortality ? '<br><b>Immortality</b> is faceup: you cannot complete Callous\' challenge yet. The progress stays.' : '';
  log(`Failed ${m.name} (${S.master.progress}/${difficulty(masterSlot())}).${dark ? ' Darkness!' : ' No Darkness: no penalty.'}`);
  const pen = m.penalty[1][0] === 'special' ? 'a random card is discarded from your hand and you suffer damage equal to its value' : fmtEffect(m.penalty[1]);
  await info(m, `<b>Not yet.</b> ${breakdown}${why}<br>${dark ? `You rolled Darkness: ${pen}.` : 'No Darkness rolled, so no penalty.'}`, a.dice);
  if (!dark) return;
  if (slug(m) === 'battle-of-wits') {
    if (!sk.hand.length) { log('Battle of Wits: no cards in hand.'); return; }
    const c = rnd(sk.hand);
    log(`Battle of Wits: ${c.name} is discarded at random (value ${c.value ?? 0}).`);
    await info(c, `<b>Battle of Wits</b>: ${c.name} is discarded at random. You suffer ${c.value ?? 0} damage.`);
    await discardFromHand(sk, [c]);
    damage(c.value || 0, false, m);
  } else await applyEffect(m.penalty[1], m);
}

/* "After this action" ability text. */
async function afterAction() {
  const a = S.attempt;
  if (S.phase === 'over' || !a.action || a.action.lantern) return;
  const card = a.action.card, sk = seeker();
  render();
  switch (card.name) {
    case 'Fireball':
      takePlayed(card); sk.deck.push(card); shuffle(sk.deck);
      log('Fireball: suffer 1 damage (can\'t be prevented) and shuffle it back into the deck.');
      damage(1, true);
      if (S.phase !== 'over') await info(card, '<b>Fireball</b>: you suffer 1 damage and shuffle it back into your deck.');
      break;
    case 'Foxfire': {
      draw(sk, 1);
      const per = {}; a.boosts.forEach(b => per[b.owner] = (per[b.owner] || 0) + 1);
      const lines = [`${sk.def.name} draws 1.`];
      Object.entries(per).forEach(([o, n]) => { draw(S.seekers[o], n); lines.push(`${S.seekers[o].def.name} draws ${n} for boosting.`); });
      log('Foxfire: ' + lines.join(' '));
      await info(card, `<b>Foxfire</b>: ${lines.join('<br>')}`);
      break;
    }
    case 'Fleet Arrow': draw(sk, 2); log('Fleet Arrow: draw 2.'); await info(card, '<b>Fleet Arrow</b>: you draw 2 cards.'); break;
    case 'Generous': {
      if (!sk.hand.length) break;
      const picks = await pickCards(handItems(sk.hand), { text: '<b>Generous</b>: tap any cards to discard. Then choose a Seeker to draw that many.', min: 0, max: sk.hand.length, confirm: 'Discard' });
      if (!picks.length) break;
      await discardFromHand(sk, picks);
      if (S.phase === 'over') break;
      let t = 0;
      if (S.seekers.length > 1) {
        const r = await pickCards(S.seekers.map((s, i) => ({ img: s.def.image, value: i })), { text: `<b>Generous</b>: tap the Seeker who draws ${picks.length}.` });
        t = r[0];
      }
      draw(S.seekers[t], picks.length);
      log(`Generous: discard ${picks.length}; ${S.seekers[t].def.name} draws ${picks.length}.`);
      break;
    }
    case 'Hot-Blooded': {
      const c = await pickLanternOrRecover(sk, '<b>Hot-Blooded</b>: shuffle your discard pile into your deck to charge your lantern or recover an Exhausted card. Tap one, or skip.');
      if (c) { shuffleDiscardIn(sk); log('Hot-Blooded: shuffle the discard pile into the deck.'); applyLanternOrRecover(sk, c); }
      break;
    }
    case 'Standing Tall': {
      if (a.boosts.length) break;
      const c = await pickLanternOrRecover(sk, '<b>Standing Tall</b> (not boosted): charge your lantern or recover an Exhausted card. Tap one, or skip.');
      if (c) applyLanternOrRecover(sk, c);
      break;
    }
    case 'Ingenious': {
      if (!sk.hand.length) break;
      const [c] = await pickCards(handItems(sk.hand), { text: '<b>Ingenious</b>: tap a card from your hand to put on top of your deck.' });
      sk.hand = sk.hand.filter(x => x.uid !== c.uid); sk.deck.unshift(c);
      log(`Ingenious: ${c.name} goes on top of the deck.`);
      break;
    }
    case 'Loyal and True':
    case 'Quick Shot': {
      if (!sk.hand.length) break;
      if (card.name === 'Quick Shot' && !arrows(sk.hand)) break;
      const r = await pickCards([{ img: card.image, value: 1, label: 'Return' }], { text: `<b>${card.name}</b>: tap it to return it to your hand.`, skip: 'Skip' });
      if (r.length) { takePlayed(card); sk.hand.push(card); log(`${card.name} returns to the hand.`); }
      break;
    }
    case 'Test of Mettle': {
      const n = fires(sk.discard);
      const j = await pickChallenge(challengeSlots().filter(x => x !== a.slot), `<b>Test of Mettle</b>: tap another challenge to add ${n} progress (fire in your discard pile).`, n ? null : 'Continue');
      if (j != null) await addProgress(j, n);
      break;
    }
    case 'Acid Arrow': {
      const j = S.slots.findIndex(s => s && s.card.uid === a.guardian);
      if (j >= 0) { log('Acid Arrow: 2 extra progress.'); await addProgress(j, 2); await info(S.slots[j] ? S.slots[j].card : null, `<b>Acid Arrow</b>: 2 extra progress on the Guardian From Afar challenge.`); }
      break;
    }
    case 'Noble Education': {
      const items = [];
      if (sk.deck.length || sk.discard.length) items.push({ img: sk.def.skillBack, value: 'draw', label: 'Draw 1' });
      S.slots.forEach((s, j) => { if (s && s.progress > 0) items.push({ img: s.card.image, value: j, badge: s.progress, label: 'Move from' }); });
      if (S.master.progress > 0) items.push({ img: (S.master.faceup ? S.master.card : S.master.back).image, value: 'master', badge: S.master.progress, label: 'Move from' });
      if (!items.length) break;
      const r = await pickCards(items, { text: '<b>Noble Education</b>: tap your deck to draw a card, or tap a card to move up to 2 progress from it to a challenge.', skip: 'Skip' });
      if (!r.length) break;
      if (r[0] === 'draw') { draw(sk, 1); log('Noble Education: draw 1.'); break; }
      const from = r[0];
      const j = await pickChallenge(challengeSlots().filter(x => x !== from), '<b>Noble Education</b>: tap the challenge that gets the progress.', 'Skip');
      if (j == null) break;
      const avail = from === 'master' ? S.master.progress : S.slots[from].progress;
      const n = Math.min(2, avail);
      if (from === 'master') addMasterProgress(-n); else S.slots[from].progress -= n;
      log(`Noble Education: move ${n} progress.`);
      if (S.phase !== 'over') await addProgress(j, n);
      break;
    }
    case 'Splatter Arrow':
      if (a.boosts.length) {
        log(`Splatter Arrow: suffer ${a.boosts.length} damage.`);
        damage(a.boosts.length);
        if (S.phase !== 'over') await info(card, `<b>Splatter Arrow</b>: suffer 1 damage for each boost (${a.boosts.length}).`);
      }
      break;
  }
}

/* Skills you discard from hand at the start of a turn for their ability. */
const START_ABILITIES = ['Leech Charm', 'Master of Magic', 'Calm Diplomat'];
function startAbilityReady(card, sk) {
  if (card.name === 'Leech Charm') return challengeSlots().length > 0;
  if (card.name === 'Master of Magic') return sk.deck.length > 0;
  if (card.name === 'Calm Diplomat') return challengeSlots().some(j => !S.slots[j].progress && canDiscard(S.slots[j]));
  return false;
}
async function useStartAbility(card) {
  const sk = seeker();
  log(`${sk.def.name} discards ${card.name} for its ability.`);
  await discardFromHand(sk, [card]);
  if (S.phase === 'over') return;
  if (card.name === 'Leech Charm') {
    const n = fires(sk.discard);
    const j = await pickChallenge(challengeSlots(), `<b>Leech Charm</b>: tap a challenge to add ${n} progress (fire in your discard pile).`);
    await addProgress(j, n);
  } else if (card.name === 'Master of Magic') {
    const [c] = await pickCards(handItems(sk.deck), { text: '<b>Master of Magic</b>: tap a card from your deck to add to your hand.' });
    sk.deck = sk.deck.filter(x => x.uid !== c.uid); sk.hand.push(c); shuffle(sk.deck);
    log(`Master of Magic: take ${c.name}, shuffle the deck.`);
  } else if (card.name === 'Calm Diplomat') {
    const j = await pickChallenge(challengeSlots().filter(x => !S.slots[x].progress && canDiscard(S.slots[x])), '<b>Calm Diplomat</b>: tap a challenge with no progress to discard it.');
    if (j != null) { log(`Calm Diplomat targets ${S.slots[j].card.name}.`); await discardChallenge(j); }
  }
  render();
}

async function endTurn() {
  // discard played skills to owners' piles; lantern flips facedown
  S.played.forEach(p => S.seekers[p.owner].discard.push(p.card));
  if (S.attempt && S.attempt.action && S.attempt.action.lantern) seeker().lanternCharged = false;
  S.played = []; S.attempt = null;
  S.phase = 'end'; render();
  // Library: 2 progress at the end of each turn, whatever else is in play.
  for (let i = 0; i < 4 && S.phase !== 'over'; i++) {
    const s = S.slots[i];
    if (!s || slug(s.card) !== 'library') continue;
    s.progress += 2;
    log(`Library gains 2 progress (${s.progress}/${difficulty(s)}).`);
    if (s.progress >= difficulty(s)) await completeSlot(i);
  }
  // Give Me Your Essence!: suffer 1 damage or remove 1 progress from Callous.
  for (let k = 0; k < exhaustedIn('give-me-your-essence') && S.phase !== 'over'; k++) {
    const e = exhaustedCard('give-me-your-essence');
    const mc = S.master.faceup ? S.master.card : S.master.back;
    const [c] = await pickCards([
      { img: e.image, value: 'damage', label: 'Suffer 1 damage' },
      { img: mc.image, value: 'callous', label: 'Remove 1 progress', badge: S.master.progress },
    ], { text: `<b>Give Me Your Essence!</b> End of turn: tap one. Health ${S.health} · progress on Callous ${S.master.progress}.` });
    if (c === 'damage') { log('Give Me Your Essence!: suffer 1 damage.'); damage(1, false, e); }
    else { log('Give Me Your Essence!: remove 1 progress from Callous.'); addMasterProgress(-1); }
  }
  if (S.phase === 'over') return;
  await refill();
  if (S.phase === 'over') return;
  S.active = (S.active + 1) % S.seekers.length;
  S.turn++;
  startTurn();
}

async function refill() {
  if (S.bottomReached) return;
  for (let i = 0; i < 4; i++) {
    if (S.slots[i]) continue;
    if (!S.wellDeck.length) { await bottomOfWell(); return; }
    S.slots[i] = { card: S.wellDeck.shift(), progress: 0 };
    log(`${S.slots[i].card.name} enters the Well.`);
    enterPlay(i);
    if (S.phase === 'over') return;
  }
  await checkAutoComplete();
}

async function bottomOfWell() {
  if (S.bottomReached) return;
  S.bottomReached = true;
  log('Bottom of the Well reached.');
  if (S.immortalityEnd && S.master.progress >= 13) return winGame('immortality');
  // Remove the Well cards (and their progress), flip Callous, deal the gauntlet.
  S.slots.forEach(s => { if (s) S.wellDiscard.push(s.card); });
  S.master.faceup = true;
  S.slots = DATA.gauntlet.map(g => ({ card: { ...g, kind: 'challenge', uid: ++uidCounter }, progress: 0, gauntlet: true, flipped: false }));
  S.slots.forEach((_, i) => enterPlay(i));
  log(`Callous is revealed: ${S.master.card.name}. The final gauntlet begins.`);
  render();
  const m = S.master.card;
  await info(m, `<b>Bottom of the Well!</b> Callous turns faceup: <b>${m.name}</b>, a black ${m.challengeType} challenge.<br>` +
    `${fmtText(m.text)}<br>Difficulty now <b>${difficulty(masterSlot())}</b>; the ${S.master.progress} progress on Callous counts toward it.<br>` +
    `Complete or discard the 4 gauntlet cards to flip them. Their backs make Callous vulnerable to a color. Delve and retreat are ignored now.`);
  await checkAutoComplete();
}

// ---------- overlay ----------
function showOverlay(fill, closeOnBg = false) {
  const ov = $('#overlay'), inner = $('#overlayInner');
  inner.innerHTML = ''; inner.className = ''; fill(inner);
  ov.classList.remove('hidden');
  ov.onclick = closeOnBg ? e => { if (e.target === ov) hideOverlay(); } : null;
}
function hideOverlay() { $('#overlay').classList.add('hidden'); }

function info(card, html, dice) {
  return new Promise(res => showOverlay(o => {
    if (card) o.appendChild(cardEl(card.image, { onClick: () => { hideOverlay(); res(); } }));
    if (dice) { const r = el('div', 'dicerow'); dice.forEach(d => { const i = el('img', d.hit ? 'hit' : ''); i.src = d.image; r.appendChild(i); }); o.appendChild(r); }
    o.appendChild(el('div', 'msg', html));
    const b = el('button', '', 'Continue'); b.onclick = () => { hideOverlay(); res(); }; o.appendChild(b);
  }));
}

/* Zoom a card. If onChoose is given, tapping the big card chooses it. */
function zoom(src, lines, onChoose, chooseText) {
  showOverlay(o => {
    o.appendChild(cardEl(src, { onClick: () => { hideOverlay(); if (onChoose) onChoose(); } }));
    if (lines) o.appendChild(el('div', 'msg', lines));
    if (onChoose) o.appendChild(el('div', 'tap', chooseText || 'Tap the card to choose it'));
    else o.appendChild(el('div', 'tap', 'Tap anywhere to close'));
  }, true);
  if (!onChoose) $('#overlay').onclick = hideOverlay;
}

// ---------- rendering ----------
function sizeBoard() {
  const vw = window.innerWidth;
  document.documentElement.style.setProperty('--hw', Math.max(64, Math.min(vw / 4.6, 110)) + 'px');
  // Board cards fill whatever height is left after the top bar, prompt and hand panel.
  const game = $('#game');
  let used = 0;
  ['#topbar', '#exhaustedRow', '#prompt', '#seekerArea'].forEach(sel => used += $(sel).offsetHeight);
  const avail = game.clientHeight - used - 24;       // board padding + 2 row gaps
  const cw = Math.min((vw - 32) / 3, avail / (3 * 1048 / 750), 170);
  document.documentElement.style.setProperty('--cw', Math.max(60, cw) + 'px');
}
window.addEventListener('resize', () => { sizeBoard(); });

function render() {
  if (!S) return;
  const sk = seeker(), a = S.attempt;
  $('#healthVal').textContent = S.health;
  $('#turnLabel').textContent = `Turn ${S.turn} · ${sk.def.name}`;

  // exhausted in play
  const er = $('#exhaustedRow'); er.innerHTML = '';
  S.exhaustedInPlay.forEach(e => er.appendChild(cardEl(e.image, { onClick: () => zoom(e.image, fmtText(e.text)) })));

  // piles
  pile('#wellDeckPile', S.wellDeck.length ? DATA.well[0].back : null, `Well ${S.wellDeck.length}`,
    () => zoom(DATA.well[0].back, `Well deck: ${S.wellDeck.length}<br>Well discard: ${S.wellDiscard.length}<br>Completed: ${S.completed.length}`));
  pile('#wellDiscardPile', S.wellDiscard.length ? DATA.well[0].back : null, `Discard ${S.wellDiscard.length}`, null, 'Well discard');
  const canExhaust = S.phase === 'start' && !S.exhaustedThisTurn && !S.choose && !S.pick;
  const gateWarn = countInPlay('closing-gateway') ? '<br><b>Closing Gateway is in play: gaining exhaustion loses the game!</b>' : '';
  pile('#exhaustedPile', S.exhaustedDeck.length ? DATA.exhausted[0].back : null, `Exhausted ${S.exhaustedDeck.length}`,
    canExhaust ? () => zoom(DATA.exhausted[0].back, 'Exhaust: discard your hand, put an Exhausted card into play, and draw a new hand.' + gateWarn, doExhaust, 'Tap to exhaust') : null,
    null, canExhaust && sk.hand.length === 0);

  // master
  const mc = $('#masterCell'); mc.innerHTML = '';
  const mcard = S.master.faceup ? S.master.card : S.master.back;
  let mdesc = `${fmtText(mcard.text)}<br>Progress on Callous: <b>${S.master.progress}</b>`;
  let mcls = '', mChoose = null;
  if (S.master.faceup) {
    const vul = [...new Set(vulnerableColors())];
    mdesc = `<b>${mcard.name}</b> · black ${mcard.challengeType} · difficulty <b>${difficulty(masterSlot())}</b><br>` +
      `Penalty: ${mcard.penalty[1][0] === 'special' ? 'see card' : fmtEffect(mcard.penalty)}<br>${fmtText(mcard.text)}<br>Progress: <b>${S.master.progress}</b>` +
      `<br>Vulnerable to: <b>${vul.length ? vul.join(', ') : 'nothing yet'}</b>${immortalityActive() ? '<br><b>Immortality</b> is faceup: you can\'t complete this challenge.' : ''}`;
    if (S.phase === 'start' && !S.pick && sk.hand.length && masterAttemptable()) { mcls = 'playable'; mChoose = chooseMaster; }
    else if (!masterAttemptable()) mdesc += '<br>It can\'t be attempted while all 4 gauntlet cards are faceup.';
    if (a && a.slot === 'M') mcls = 'picked'; else if (a) mcls = 'dim';
  }
  mc.appendChild(cardEl(mcard.image, { badge: S.master.progress, cls: mcls,
    onClick: () => zoom(mcard.image, mdesc, mChoose, 'Tap the card to attempt Callous') }));

  // well slots
  document.querySelectorAll('#board .slot').forEach(cell => {
    const i = +cell.dataset.slot, slot = S.slots[i];
    cell.innerHTML = ''; cell.classList.toggle('empty', !slot);
    if (!slot) return;
    const c = slot.card;
    let cls = '', onClick;
    if (slot.flipped) {
      cell.appendChild(cardEl(c.back, { cls: a ? 'dim' : '', onClick: () => zoom(c.back, `<b>${c.name}</b> (flipped)<br>${fmtText(c.backText)}`) }));
      return;
    }
    const d = difficulty(slot);
    const desc = c.kind === 'event' ? `<b>Event</b><br>${fmtText(c.text)}` :
      `<b>${c.challengeType || ''} · ${c.color} · difficulty ${fmtDiff(d)}${d !== c.difficulty && c.difficulty != null ? ` (printed ${c.difficulty})` : ''}</b><br>Reward: ${rewardText(c, c.reward)} · Penalty: ${penaltyText(c)}<br>${fmtText(c.text)}${slot.progress ? `<br>Progress: <b>${slot.progress}</b>` : ''}`;
    const attemptable = slug(c) !== 'the-anomaly';
    if (S.pick) {
      if (S.pick.targets.includes(i)) { cls = 'playable'; onClick = () => S.pick.res(i); } else cls = 'dim';
    } else if (S.phase === 'start' && !S.choose && sk.hand.length && attemptable) {
      cls = 'playable';
      onClick = () => zoom(c.image, desc, () => chooseWell(i), c.kind === 'event' ? 'Tap the card to resolve it' : 'Tap the card to attempt it');
    } else {
      if (a && a.slot === i) cls = 'picked'; else if (a) cls = 'dim';
      onClick = () => zoom(c.image, desc);
    }
    cell.appendChild(cardEl(c.image, { cls, badge: slot.progress || null, onClick }));
  });

  // dice tray
  const dt = $('#diceTray'); dt.innerHTML = '';
  const shown = a && a.dice ? a.dice : [DICE.dice.skill.faces[0], DICE.dice.skill.faces[2], DICE.dice.skill.faces[4], DICE.dice['light-dark'].faces[0]];
  dt.className = a && a.step === 'rolling' ? 'cell rolling' : 'cell';
  shown.forEach(d => { const i = el('img', a && a.dice && d.hit ? 'hit' : ''); i.src = d.image; dt.appendChild(i); });
  if (a && a.step === 'roll') { dt.classList.add('rollable'); dt.onclick = rollDice; }
  else if (a && a.step === 'reroll') { dt.classList.add('rollable'); dt.onclick = reroll; }
  else dt.onclick = null;

  renderPrompt();
  renderSeeker();
  sizeBoard();
}

function pile(sel, img, label, onClick, title, glow) {
  const p = $(sel); p.innerHTML = ''; p.classList.toggle('empty-pile', !img);
  if (img) p.appendChild(cardEl(img, { count: label, cls: glow ? 'playable' : (onClick ? '' : ''), onClick }));
  else p.appendChild(el('div', 'label', label));
}

function setPrompt(text, buttons = []) {
  $('#promptText').innerHTML = text;
  const pb = $('#promptBtns'); pb.innerHTML = '';
  buttons.forEach(([label, fn]) => { const b = el('button', 'small', label); b.onclick = fn; pb.appendChild(b); });
}

function renderPrompt() {
  const sk = seeker(), a = S.attempt;
  const logBtn = ['Log', showLog];
  if (S.phase === 'over') return setPrompt('Game over.', [logBtn]);
  if (S.pick) return setPrompt(S.pick.text);
  if (S.choose) return setPrompt(`Discard ${S.choose.need}: tap cards in your hand (${S.choose.picks.size}/${S.choose.need}).`,
    S.choose.picks.size === S.choose.need ? [['Discard these', S.choose.done]] : []);
  if (S.phase === 'start') {
    if (!sk.hand.length) return setPrompt('Your hand is empty: tap the Exhausted deck to exhaust.', [logBtn]);
    const ab = sk.hand.some(c => START_ABILITIES.includes(c.name) && startAbilityReady(c, sk)) ? ' Glowing hand cards: discard for their ability.' : '';
    const what = !S.bottomReached ? 'a Well card' : masterAttemptable() ? 'a gauntlet card or Callous' : 'a gauntlet card';
    return setPrompt((S.exhaustedThisTurn ? `Tap ${what} to choose it.` : `Tap ${what}, or tap the Exhausted deck to exhaust first.`) + ab, [logBtn]);
  }
  if (a) {
    const col = challengeColor();
    if (a.step === 'action') return setPrompt(col === 'black' ? 'Nothing matches black. Roll without an action.' : `Action: tap a ${col} (or white) skill${sk.lanternCharged ? ' or your lantern' : ''}.`, [['No action', skipAction]]);
    if (a.step === 'boost') {
      const who = S.seekers.length === 1 ? 'your hand' : S.seekers[boostSources()[0]].def.name;
      return setPrompt(`Boosts (${a.boosts.length}/2): tap a skill from ${who} whose boost bar is ${col} or white.`, [[a.noRoll ? 'Resolve' : 'Done boosting', finishBoosts]]);
    }
    if (a.step === 'roll') return setPrompt(sk.hand.some(c => c.name === 'Eyes of the Huntress') ? 'Tap the dice to roll, or tap Eyes of the Huntress to skip the roll.' : 'Tap the dice to roll.');
    if (a.step === 'reroll') return setPrompt('Well-Traveled: tap the dice to re-roll all 4 for free.', [['Keep this roll', resolveAttempt]]);
    return setPrompt('…');
  }
  setPrompt('');
}

function renderSeeker() {
  const sk = seeker(), a = S.attempt;
  const info = $('#seekerInfo'); info.innerHTML = '';
  info.appendChild(cardEl(sk.def.image, { onClick: () => zoom(sk.def.image, `<b>${sk.def.name}</b>, ${sk.def.title}<br>${fmtText(sk.def.text)}`) }));
  const L = sk.def.lantern;
  const lanternPlayable = a && a.step === 'action' && sk.lanternCharged && challengeColor() !== 'black';
  info.appendChild(cardEl(sk.lanternCharged ? L.image : L.back, { cls: lanternPlayable ? 'playable' : '',
    onClick: () => lanternPlayable ? lanternZoom() : zoom(sk.lanternCharged ? L.image : L.back, `<b>${L.name}</b> (${sk.lanternCharged ? 'charged' : 'uncharged'})<br>${fmtText(L.text)}`) }));
  info.appendChild(el('div', '', `<span class="who">${sk.def.name}</span><br>Deck ${sk.deck.length} · Discard ${sk.discard.length}`));
  if (S.seekers.length > 1) {
    const o = S.seekers[(S.active + 1) % 2];
    info.appendChild(el('div', '', `· ${o.def.name}: hand ${o.hand.length}`));
  }

  const hand = $('#hand'); hand.innerHTML = '';
  // Which hand to show: in boost step with 2 Seekers, show the booster's hand
  let owner = S.active;
  if (a && a.step === 'boost' && S.seekers.length > 1) owner = boostSources()[0];
  const hs = S.seekers[owner];
  if (owner !== S.active) hand.appendChild(el('div', 'tag', `${hs.def.name}'s hand`));
  hs.hand.forEach(card => {
    let cls = '', onClick;
    const desc = `<b>${card.name}</b> · ${card.value ?? '-'} · ${card.colors.join('/')}<br>${fmtText(card.text)}<br>Boost: +${card.boost.value} ${card.boost.colors.join('/')}${card.boost.bonus ? ' ' + fmtText(card.boost.bonus) : ''}`;
    if (S.choose) {
      cls = S.choose.picks.has(card.uid) ? 'picked' : 'playable';
      onClick = () => { const p = S.choose.picks; p.has(card.uid) ? p.delete(card.uid) : (p.size < S.choose.need && p.add(card.uid)); render(); };
    } else if (a && a.step === 'action') {
      const ok = canBeAction(card) && matchColors(card.colors, challengeColor());
      cls = ok ? 'playable' : 'dim';
      onClick = () => zoom(card.image, desc, ok ? () => playAction(card) : null, 'Tap the card to play it as your action');
    } else if (a && a.step === 'boost') {
      const ok = matchColors(card.boost.colors, challengeColor());
      cls = ok ? 'playable' : 'dim';
      onClick = () => zoom(card.image, desc, ok ? () => playBoost(card, owner) : null, `Tap the card to boost +${boostValue(card, attemptCard())}`);
    } else if (a && a.step === 'roll' && card.name === 'Eyes of the Huntress') {
      cls = 'playable';
      onClick = () => zoom(card.image, desc, () => useEyes(card, owner), 'Tap the card to discard it and skip the roll');
    } else if (S.phase === 'start' && !S.pick && START_ABILITIES.includes(card.name) && startAbilityReady(card, hs)) {
      cls = 'playable';
      onClick = () => zoom(card.image, desc, () => useStartAbility(card), 'Tap the card to discard it for its ability');
    } else onClick = () => zoom(card.image, desc);
    hand.appendChild(cardEl(card.image, { cls, onClick }));
  });
}

function lanternZoom() {
  const sk = seeker(), L = sk.def.lantern;
  if (sk.key === 'roland') return zoom(L.image, fmtText(L.text), () => playLantern(), 'Tap the card to use your lantern');
  showOverlay(o => {
    o.appendChild(cardEl(L.image));
    o.appendChild(el('div', 'msg', fmtText(L.text) + '<br>Pick X:'));
    const row = el('div', 'btnrow');
    for (let x = 0; x <= 7; x++) { const b = el('button', '', String(x)); b.onclick = () => { hideOverlay(); playLantern(x); }; row.appendChild(b); }
    o.appendChild(row);
  }, true);
}

function showLog() {
  showOverlay(o => {
    o.appendChild(el('div', 'log', S.log.slice(-25).map(l => `• ${l}`).join('<br>')));
    const b = el('button', '', 'Close'); b.onclick = hideOverlay; o.appendChild(b);
  }, true);
}

$('#menuBtn').addEventListener('click', () => showOverlay(o => {
  o.appendChild(el('div', 'msg', '<b>Menu</b>'));
  const r = el('div', 'btnrow');
  const nb = el('button', '', 'New game'); nb.onclick = () => location.reload();
  const lb = el('button', '', 'Log'); lb.onclick = showLog;
  const cb = el('button', '', 'Close'); cb.onclick = hideOverlay;
  r.append(nb, lb, cb); o.appendChild(r);
}, true));

if (/[?&]debug/.test(location.search)) window.KD = { get S() { return S; }, DATA: () => DATA, render, refill, endTurn, exhaust, bottomOfWell, discardChallenge, addProgress, difficulty, enterPlay, startTurn };

load().catch(err => { document.body.innerHTML = `<p style="padding:20px">Could not load card data: ${err}</p>`; });
})();
