/* Kinfire Delve — browser game (Callous' Lab).
 * Step 1: setup + one full turn (exhaust, event or challenge attempt, refill, pass).
 * Card ability text is not automated yet except the three Well events and the
 * Seeker lanterns; see HANDOFF notes in README.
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
    phase: 'start', exhaustedThisTurn: false, played: [], attempt: null, choose: null,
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
function damage(n) {
  if (n <= 0) return;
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
  S.phase = 'start'; S.exhaustedThisTurn = false; S.played = []; S.attempt = null;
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
  S.attempt = { slot: i, step: 'action', action: null, actionValue: 0, boosts: [], noRoll: false, dice: null };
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
const challengeColor = () => S.slots[S.attempt.slot].card.color;
const matchColors = (colors, c) => c !== 'black' && (colors || []).some(x => x === c || x === 'white');

function playAction(card) {
  const sk = seeker(), a = S.attempt;
  sk.hand = sk.hand.filter(c => c.uid !== card.uid);
  a.action = { card, owner: S.active };
  a.actionValue = card.value || 0;
  S.played.push({ card, owner: S.active });
  log(`Action: ${card.name} (+${a.actionValue}).`);
  a.step = 'boost';
  render();
}

function playLantern(x) {
  const sk = seeker(), a = S.attempt, L = sk.def.lantern;
  let v;
  if (sk.key === 'roland') {
    const fires = sk.discard.filter(c => c.effectIcon === 'fire').length;
    v = 5 + fires;
    log(`Action: lantern ${L.name} (5 + ${fires} fire in discard = +${v}).`);
  } else { v = x; a.noRoll = true; log(`Action: lantern ${L.name} (X = ${x}, no roll).`); }
  a.action = { lantern: true, card: L, owner: S.active };
  a.actionValue = v;
  a.step = 'boost';
  render();
}

function boostSources() {
  // solo: your own hand; two-handed: the other Seeker's hand
  return S.seekers.length === 1 ? [S.active] : S.seekers.map((_, i) => i).filter(i => i !== S.active);
}
function playBoost(card, owner) {
  const sk = S.seekers[owner], a = S.attempt;
  sk.hand = sk.hand.filter(c => c.uid !== card.uid);
  a.boosts.push({ card, owner, value: card.boost.value });
  S.played.push({ card, owner });
  log(`Boost from ${sk.def.name}: ${card.name} (+${card.boost.value}).`);
  if (a.boosts.length >= 2) a.step = 'roll';
  render();
}
function finishBoosts() { S.attempt.step = S.attempt.noRoll ? 'resolve' : 'roll'; if (S.attempt.noRoll) resolveAttempt(); else render(); }
function skipAction() { S.attempt.step = 'roll'; log('No action.'); render(); }

function rollDice() {
  const a = S.attempt, col = challengeColor();
  const faces = [];
  for (let i = 0; i < DICE.dice.skill.count; i++) faces.push(rnd(DICE.dice.skill.faces));
  faces.push(rnd(DICE.dice['light-dark'].faces));
  a.dice = faces.map(f => ({ ...f, hit: f.matches ? f.matches.includes(col) : f.result === col }));
  a.step = 'rolling';
  render();
  setTimeout(() => resolveAttempt(), 650);
}

async function resolveAttempt() {
  const a = S.attempt, slot = S.slots[a.slot], card = slot.card;
  const diceHits = a.dice ? a.dice.filter(d => d.hit).length : 0;
  const boostTotal = a.boosts.reduce((s, b) => s + b.value, 0);
  const gained = a.actionValue + boostTotal + diceHits;
  slot.progress += gained;
  const done = slot.progress >= card.difficulty;
  a.step = 'resolved';
  render();
  const parts = [];
  if (a.action) parts.push(`${a.action.card.name} +${a.actionValue}`);
  a.boosts.forEach(b => parts.push(`boost ${b.card.name} +${b.value}`));
  if (a.dice) parts.push(`dice +${diceHits}`);
  const breakdown = `${parts.join(', ') || 'nothing'} → <b>${slot.progress} / ${card.difficulty}</b>`;
  if (done) {
    log(`Completed ${card.name}! Reward: ${fmtEffect(card.reward)}.`);
    S.slots[a.slot] = null; S.completed.push(card);
    await info(card, `<b>Complete!</b> ${breakdown}<br>Reward: ${fmtEffect(card.reward)}`, a.dice);
    await applyEffect(card.reward, card);
  } else {
    log(`Failed ${card.name} (${slot.progress}/${card.difficulty}). Penalty: ${fmtEffect(card.penalty)}.`);
    await info(card, `<b>Failed.</b> ${breakdown}<br>Penalty: ${fmtEffect(card.penalty)}<br><span class="tap">The progress stays on the card.</span>`, a.dice);
    await applyEffect(card.penalty, card);
  }
  if (S.phase !== 'over') endTurn();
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
  const vw = window.innerWidth, vh = window.innerHeight;
  const cw = Math.min((vw - 32) / 3, (vh - 390) / (3 / 0.716 + 0.2), 170);
  document.documentElement.style.setProperty('--cw', Math.max(60, cw) + 'px');
  document.documentElement.style.setProperty('--hw', Math.max(64, Math.min(vw / 4.6, 110)) + 'px');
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
  if (a && a.step === 'roll') { dt.classList.add('rollable'); dt.onclick = rollDice; } else dt.onclick = null;

  renderPrompt();
  renderSeeker();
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
    return setPrompt(S.exhaustedThisTurn ? 'Tap a Well card to choose it.' : 'Tap a Well card, or tap the Exhausted deck to exhaust first.', [logBtn]);
  }
  if (a) {
    const col = challengeColor();
    if (a.step === 'action') return setPrompt(col === 'black' ? 'Nothing matches black. Roll without an action.' : `Action: tap a ${col} (or white) skill${sk.lanternCharged ? ' or your lantern' : ''}.`, [['No action', skipAction]]);
    if (a.step === 'boost') {
      const who = S.seekers.length === 1 ? 'your hand' : S.seekers[boostSources()[0]].def.name;
      return setPrompt(`Boosts (${a.boosts.length}/2): tap a skill from ${who} whose boost bar is ${col} or white.`, [[a.noRoll ? 'Resolve' : 'Done boosting', finishBoosts]]);
    }
    if (a.step === 'roll') return setPrompt('Tap the dice to roll.');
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
    const desc = `<b>${card.name}</b> · ${card.value ?? 0} · ${card.colors.join('/')}<br>${fmtText(card.text)}<br>Boost: +${card.boost.value} ${card.boost.colors.join('/')}${card.boost.bonus ? ' ' + fmtText(card.boost.bonus) : ''}`;
    if (S.choose) {
      cls = S.choose.picks.has(card.uid) ? 'picked' : 'playable';
      onClick = () => { const p = S.choose.picks; p.has(card.uid) ? p.delete(card.uid) : (p.size < S.choose.need && p.add(card.uid)); render(); };
    } else if (a && a.step === 'action') {
      const ok = matchColors(card.colors, challengeColor());
      cls = ok ? 'playable' : 'dim';
      onClick = () => zoom(card.image, desc, ok ? () => playAction(card) : null, 'Tap the card to play it as your action');
    } else if (a && a.step === 'boost') {
      const ok = matchColors(card.boost.colors, challengeColor());
      cls = ok ? 'playable' : 'dim';
      onClick = () => zoom(card.image, desc, ok ? () => playBoost(card, owner) : null, `Tap the card to boost +${card.boost.value}`);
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
