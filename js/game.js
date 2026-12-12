/* Kinfire Delve — browser game (Callous' Lab).
 * Step 1: setup + one full turn (exhaust, event or challenge attempt, refill, pass).
 * Step 2: skill card abilities, Seeker powers (True Friend, Guardian From Afar), boost bonuses.
 * Not automated yet: challenge/Exhausted ability text, specials, Master, final gauntlet.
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
    const c = cardEl(sk.image, { alt: sk.name, onClick: () => {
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

function newGame(opt) {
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
  if (opt.quick) { damage(2); exhaust(1); }
  $('#setup').classList.add('hidden'); $('#game').classList.remove('hidden');
  sizeBoard();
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
function damage(n, unpreventable) {
  if (n <= 0) return;
  if (!unpreventable && S.prevent > 0) {
    const p = Math.min(S.prevent, n); S.prevent -= p; n -= p;
    log(`Ignore ${p} damage.`);
    if (n <= 0) return;
  }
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
function exhaust(n) {
  for (let i = 0; i < n; i++) {
    if (!S.exhaustedDeck.length) return;
    const e = S.exhaustedDeck.shift(); S.exhaustedInPlay.push(e);
    log(`Exhausted card enters play: ${e.name}.`);
  }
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
const challengeSlots = () => S.slots.map((s, j) => s && s.card.kind === 'challenge' ? j : -1).filter(j => j >= 0);
function discardCards(sk, cards) {
  const ids = new Set(cards.map(c => c.uid));
  sk.hand = sk.hand.filter(c => !ids.has(c.uid));
  sk.discard.push(...cards);
}
function takePlayed(card) { S.played = S.played.filter(p => p.card.uid !== card.uid); }
function shuffleDiscardIn(sk) { sk.deck.push(...sk.discard); sk.discard = []; shuffle(sk.deck); }

/* Add progress to a Well slot. If it reaches the difficulty outside an
 * attempt, it's completed right away and the active Seeker takes the reward. */
async function addProgress(i, n) {
  const slot = S.slots[i];
  if (!slot || n <= 0 || S.phase === 'over') return;
  slot.progress += n;
  log(`Add ${n} progress to ${slot.card.name} (${slot.progress}/${slot.card.difficulty}).`);
  const beingAttempted = S.attempt && S.attempt.slot === i && S.attempt.step !== 'resolved';
  if (slot.card.kind === 'challenge' && !beingAttempted && slot.progress >= slot.card.difficulty) {
    S.slots[i] = null; S.completed.push(slot.card);
    log(`${slot.card.name} is completed! Reward: ${fmtEffect(slot.card.reward)}.`);
    render();
    await info(slot.card, `<b>${slot.card.name} is completed!</b><br>${seeker().def.name} takes the reward: ${fmtEffect(slot.card.reward)}`);
    await applyEffect(slot.card.reward, slot.card);
  }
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
  if (e[0] === 'special') { await info(card, `<b>Special:</b> follow the card text yourself for now.<br>${fmtText(card.text)}`); return; }
  const [n, kind] = e;
  const sk = seeker();
  switch (kind) {
    case 'delve': delve(n); break;
    case 'retreat': retreat(n); break;
    case 'heal': heal(n); break;
    case 'damage': damage(n); break;
    case 'draw': draw(sk, n); log(`${sk.def.name} draws ${n}.`); break;
    case 'exhaust': exhaust(n); break;
    case 'recover': recover(n); break;
    case 'lantern': sk.lanternCharged = true; log(`${sk.def.name}'s lantern is charged.`); break;
    case 'discard': await chooseDiscard(sk, n); break;
  }
}

function chooseDiscard(sk, n) {
  if (sk.hand.length <= n) {
    log(`${sk.def.name} discards their whole hand (${sk.hand.length}).`);
    sk.discard.push(...sk.hand); sk.hand = []; return Promise.resolve();
  }
  return new Promise(res => {
    S.choose = { need: n, picks: new Set(), done: () => {
      const keep = [];
      sk.hand.forEach(c => (S.choose.picks.has(c.uid) ? sk.discard : keep).push(c));
      sk.hand = keep; log(`${sk.def.name} discards ${n}.`);
      S.choose = null; render(); res();
    }};
    render();
  });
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

// ---------- turn flow ----------
function startTurn() {
  if (S.phase === 'over') return;
  S.phase = 'start'; S.exhaustedThisTurn = false; S.played = []; S.attempt = null; S.prevent = 0;
  render();
}

function doExhaust() {
  const sk = seeker();
  sk.discard.push(...sk.hand); sk.hand = [];
  exhaust(1);
  draw(sk, S.handSize);
  S.exhaustedThisTurn = true;
  log(`${sk.def.name} exhausts and draws a new hand.`);
  render();
}

async function chooseWell(i) {
  const slot = S.slots[i];
  if (!slot) return;
  if (slot.card.kind === 'event') { await resolveEvent(i); if (S.phase !== 'over') endTurn(); return; }
  S.phase = 'attempt';
  S.attempt = { slot: i, card: slot.card, step: 'action', action: null, actionValue: 0, mods: [], boosts: [], noRoll: false, dice: null, guardian: null };
  log(`${seeker().def.name} attempts ${slot.card.name}.`);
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
    const targets = S.slots.map((s, j) => s && s.card.kind === 'challenge' ? j : -1).filter(j => j >= 0);
    if (targets.length) {
      const j = await pickWellCard(targets, 'Stolen Essence: tap a challenge to discard.');
      const t = S.slots[j].card; S.wellDiscard.push(t); S.slots[j] = null;
      log(`Discarded ${t.name}.`);
      if (/^Husk/.test(t.name)) {
        const sk = seeker(); sk.discard.push(...sk.hand); sk.hand = []; draw(sk, S.handSize);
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
const challengeColor = () => S.attempt.card.color;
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
  const sk = seeker(), a = S.attempt, slot = S.slots[a.slot], ch = slot.card, type = chType(ch);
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
        discardCards(sk, picks); v += 2 * picks.length;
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
      discardCards(sk, picks);
      if (picks.length) log(`Purity: discard ${picks.length}.`);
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
function skipAction() { S.attempt.step = 'roll'; S.attempt.mods = []; log('No action.'); render(); }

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
function useEyes(card, owner) {
  const sk = S.seekers[owner];
  discardCards(sk, [card]);
  S.attempt.noRoll = true; S.attempt.mods = [...(S.attempt.mods || []), 'roll skipped (Eyes of the Huntress)'];
  log(`${sk.def.name} discards Eyes of the Huntress to skip the roll.`);
  resolveAttempt();
}

function rollDice() {
  const a = S.attempt, col = challengeColor();
  const faces = [];
  for (let i = 0; i < DICE.dice.skill.count; i++) faces.push(rnd(DICE.dice.skill.faces));
  faces.push(rnd(DICE.dice['light-dark'].faces));
  a.dice = faces.map(f => ({ ...f, hit: f.matches ? f.matches.includes(col) : f.result === col }));
  a.step = 'rolling';
  render();
  setTimeout(() => {
    if (!a.rerolled && actionName() === 'Well-Traveled' && chType(attemptCard()) === 'obstacle') { a.step = 'reroll'; render(); }
    else resolveAttempt();
  }, 650);
}
function reroll() { S.attempt.rerolled = true; log('Well-Traveled: re-roll all 4 dice.'); rollDice(); }

async function resolveAttempt() {
  const a = S.attempt, slot = S.slots[a.slot], card = slot.card, type = chType(card), name = actionName();
  const diceHits = a.dice ? a.dice.filter(d => d.hit).length : 0;
  const boostTotal = a.boosts.reduce((s, b) => s + b.value, 0);
  const gained = a.actionValue + boostTotal + diceHits;
  slot.progress += gained;
  const done = slot.progress >= card.difficulty;
  a.step = 'resolved';
  render();
  const parts = [];
  if (a.action) parts.push(`${a.action.card.name} +${a.actionValue}${a.mods && a.mods.length ? ` (${a.mods.join(', ')})` : ''}`);
  a.boosts.forEach(b => parts.push(`boost ${b.card.name} +${b.value}`));
  if (a.dice) parts.push(`dice +${diceHits}`);
  const breakdown = `${parts.join(', ') || 'nothing'} → <b>${slot.progress} / ${card.difficulty}</b>`;
  if (done) {
    let reward = card.reward;
    let note = '';
    if (name === 'Master Tracker' && type === 'combat' && reward && reward[1] === 'delve') {
      reward = [reward[0] * 2, 'delve']; note = '<br>Master Tracker doubles the delve.';
    }
    log(`Completed ${card.name}! Reward: ${fmtEffect(reward)}.`);
    S.slots[a.slot] = null; S.completed.push(card);
    await info(card, `<b>Complete!</b> ${breakdown}<br>Reward: ${fmtEffect(reward)}${note}`, a.dice);
    await applyEffect(reward, card);
  } else if (name === 'Meteor Throw' && type === 'combat') {
    log(`Failed ${card.name}; Meteor Throw discards it without its penalty.`);
    S.slots[a.slot] = null; S.wellDiscard.push(card);
    await info(card, `<b>Failed.</b> ${breakdown}<br>Meteor Throw: the Combat is discarded and you ignore its penalty.`, a.dice);
  } else if (name === 'Hammer and Tongs' || (name === 'Capture Rune' && type === 'combat')) {
    log(`Failed ${card.name}; ${name} ignores the penalty.`);
    await info(card, `<b>Failed.</b> ${breakdown}<br>${name}: you ignore the penalty (${fmtEffect(card.penalty)}).<br><span class="tap">The progress stays on the card.</span>`, a.dice);
  } else {
    log(`Failed ${card.name} (${slot.progress}/${card.difficulty}). Penalty: ${fmtEffect(card.penalty)}.`);
    await info(card, `<b>Failed.</b> ${breakdown}<br>Penalty: ${fmtEffect(card.penalty)}<br><span class="tap">The progress stays on the card.</span>`, a.dice);
    await applyEffect(card.penalty, card);
  }
  await afterAction();
  if (S.phase !== 'over') endTurn();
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
      discardCards(sk, picks);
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
  if (card.name === 'Calm Diplomat') return challengeSlots().some(j => !S.slots[j].progress);
  return false;
}
async function useStartAbility(card) {
  const sk = seeker();
  discardCards(sk, [card]);
  log(`${sk.def.name} discards ${card.name} for its ability.`);
  if (card.name === 'Leech Charm') {
    const n = fires(sk.discard);
    const j = await pickChallenge(challengeSlots(), `<b>Leech Charm</b>: tap a challenge to add ${n} progress (fire in your discard pile).`);
    await addProgress(j, n);
  } else if (card.name === 'Master of Magic') {
    const [c] = await pickCards(handItems(sk.deck), { text: '<b>Master of Magic</b>: tap a card from your deck to add to your hand.' });
    sk.deck = sk.deck.filter(x => x.uid !== c.uid); sk.hand.push(c); shuffle(sk.deck);
    log(`Master of Magic: take ${c.name}, shuffle the deck.`);
  } else if (card.name === 'Calm Diplomat') {
    const j = await pickChallenge(challengeSlots().filter(x => !S.slots[x].progress), '<b>Calm Diplomat</b>: tap a challenge with no progress to discard it.');
    const t = S.slots[j].card; S.wellDiscard.push(t); S.slots[j] = null;
    log(`Calm Diplomat discards ${t.name}.`);
  }
  render();
}

function endTurn() {
  // discard played skills to owners' piles; lantern flips facedown
  S.played.forEach(p => S.seekers[p.owner].discard.push(p.card));
  if (S.attempt && S.attempt.action && S.attempt.action.lantern) seeker().lanternCharged = false;
  S.played = []; S.attempt = null;
  refill();
  if (S.phase === 'over') return;
  S.active = (S.active + 1) % S.seekers.length;
  S.turn++;
  startTurn();
}

function refill() {
  for (let i = 0; i < 4; i++) {
    if (S.slots[i]) continue;
    if (!S.wellDeck.length) { bottomOfWell(); return; }
    S.slots[i] = { card: S.wellDeck.shift(), progress: 0 };
  }
}

function bottomOfWell() {
  if (S.bottomReached) return;
  S.bottomReached = true;
  log('Bottom of the Well reached.');
  if (S.immortalityEnd && S.master.progress >= 13) {
    S.phase = 'over'; render();
    showOverlay(o => { o.appendChild(el('div', 'msg', "<b>Victory!</b> Immortality's End: 13 or more progress on Callous at the bottom of the Well.")); const b = el('button', 'big', 'New game'); b.onclick = () => location.reload(); o.appendChild(b); });
    return;
  }
  info(S.master.card, '<b>Bottom of the Well.</b> The final gauntlet comes in a later update.');
}

// ---------- overlay ----------
function showOverlay(fill, closeOnBg = false) {
  const ov = $('#overlay'), inner = $('#overlayInner');
  inner.innerHTML = ''; fill(inner);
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
  pile('#exhaustedPile', S.exhaustedDeck.length ? DATA.exhausted[0].back : null, `Exhausted ${S.exhaustedDeck.length}`,
    canExhaust ? () => zoom(DATA.exhausted[0].back, 'Exhaust: discard your hand, put an Exhausted card into play, and draw a new hand.', doExhaust, 'Tap to exhaust') : null,
    null, canExhaust && sk.hand.length === 0);

  // master
  const mc = $('#masterCell'); mc.innerHTML = '';
  const mcard = S.master.faceup ? S.master.card : S.master.back;
  mc.appendChild(cardEl(mcard.image, { badge: S.master.progress,
    onClick: () => zoom(mcard.image, `${fmtText(mcard.text)}<br>Progress on Callous: <b>${S.master.progress}</b>`) }));

  // well slots
  document.querySelectorAll('#board .slot').forEach(cell => {
    const i = +cell.dataset.slot, slot = S.slots[i];
    cell.innerHTML = ''; cell.classList.toggle('empty', !slot);
    if (!slot) return;
    const c = slot.card;
    let cls = '', onClick;
    const desc = c.kind === 'event' ? `<b>Event</b><br>${fmtText(c.text)}` :
      `<b>${c.challengeType || ''} · ${c.color} · difficulty ${c.difficulty}</b><br>Reward: ${fmtEffect(c.reward)} · Penalty: ${fmtEffect(c.penalty)}<br>${fmtText(c.text)}${slot.progress ? `<br>Progress: <b>${slot.progress}</b>` : ''}`;
    if (S.pick) {
      if (S.pick.targets.includes(i)) { cls = 'playable'; onClick = () => S.pick.res(i); } else cls = 'dim';
    } else if (S.phase === 'start' && !S.choose && sk.hand.length) {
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
    return setPrompt((S.exhaustedThisTurn ? 'Tap a Well card to choose it.' : 'Tap a Well card, or tap the Exhausted deck to exhaust first.') + ab, [logBtn]);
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

load().catch(err => { document.body.innerHTML = `<p style="padding:20px">Could not load card data: ${err}</p>`; });
})();
