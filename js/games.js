'use strict';
/* ============================================================
   games.js — los 8 minijuegos.
   Cada juego expone: { id, icon, name, desc, min, max, start(ctx) }
   ctx = {
     players,            // [{ name, isBot, color:{hex,soft,dark,emoji}, idx }]
     area,               // contenedor DOM del juego
     after(ms, fn),      // setTimeout con limpieza automática
     every(ms, fn),      // setInterval con limpieza automática
     finish({winner, text, ranking})
   }
   ============================================================ */

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

function setPlayerVars(node, p) {
  node.style.setProperty('--pc', p.color.hex);
  node.style.setProperty('--pc-soft', p.color.soft);
  node.style.setProperty('--pc-dark', p.color.dark);
}

function rand(n) { return Math.floor(Math.random() * n); }

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* Marcador de puntos compartido entre juegos */
function makeScorebar(players, opts = {}) {
  const root = el('div', 'scorebar');
  const chips = players.map(p => {
    const c = el('div', 'score-chip' + (opts.alwaysOn ? ' always-on' : ''));
    setPlayerVars(c, p);
    c.innerHTML = `<span class="dot"></span>${p.color.emoji} ${p.name} <span class="pts">0</span>`;
    root.appendChild(c);
    return c;
  });
  return {
    root,
    update(scores, activeIdx = -1) {
      chips.forEach((c, i) => {
        c.querySelector('.pts').textContent = scores[i];
        c.classList.toggle('active', i === activeIdx);
      });
    }
  };
}

function rankingOf(players, scores) {
  return players
    .map((p, i) => ({ player: p, pts: scores[i] }))
    .sort((a, b) => b.pts - a.pts);
}

function finishByScores(ctx, scores, unit) {
  const ranking = rankingOf(ctx.players, scores);
  const tie = ranking.length > 1 && ranking[0].pts === ranking[1].pts;
  ctx.finish({
    winner: tie ? null : ranking[0].player,
    text: tie ? '¡Empate!' : null,
    ranking: ranking.map(r => ({ player: r.player, label: `${r.pts} ${unit}` }))
  });
}

/* ============================================================
   1) REFLEJOS — el más rápido en tocar cuando aparece la señal
   ============================================================ */
const GAME_REFLEJOS = {
  id: 'reflejos', icon: '⚡', name: 'Reflejos',
  desc: 'Esperá la señal verde y sé el primero en tocar tu botón. ¡El que toca antes de tiempo pierde la ronda!',
  min: 2, max: 5,
  start(ctx) {
    const P = ctx.players, TARGET = 5;
    const scores = P.map(() => 0);
    const status = el('div', 'rx-status');
    const zones = el('div', 'rx-zones');
    ctx.area.append(status, zones);

    const zoneEls = P.map((p, i) => {
      const z = el('button', 'rx-zone');
      setPlayerVars(z, p);
      z.innerHTML = `<div>${p.color.emoji} ${p.name}</div><div class="z-score">0</div><div class="z-msg">&nbsp;</div>`;
      z.addEventListener('pointerdown', e => { e.preventDefault(); if (!p.isBot) tap(i); });
      zones.appendChild(z);
      return z;
    });

    let roundNo = 0, armed = false, roundOver = true, t0 = 0;
    let out = P.map(() => false);

    function setMsg(i, m) { zoneEls[i].querySelector('.z-msg').innerHTML = m || '&nbsp;'; }

    function newRound() {
      roundNo++;
      const r = roundNo;
      roundOver = false; armed = false;
      out = P.map(() => false);
      zoneEls.forEach((z, i) => { z.classList.remove('out'); setMsg(i, ''); });
      status.className = 'rx-status hold';
      status.textContent = '🔴 Esperá la señal…';
      ctx.after(1200 + Math.random() * 2600, () => {
        if (r !== roundNo || roundOver) return;
        armed = true;
        t0 = performance.now();
        status.className = 'rx-status armed';
        status.textContent = '🟢 ¡AHORA! ¡TOCÁ!';
        P.forEach((p, i) => {
          if (p.isBot) ctx.after(260 + Math.random() * 420, () => { if (r === roundNo) tap(i); });
        });
      });
    }

    function tap(i) {
      if (roundOver || out[i]) return;
      if (!armed) {
        out[i] = true;
        zoneEls[i].classList.add('out');
        setMsg(i, '⏳ ¡Muy pronto!');
        if (out.every(Boolean)) {
          roundOver = true;
          status.className = 'rx-status';
          status.textContent = '😅 ¡Todos muy ansiosos! Otra vez…';
          ctx.after(1300, newRound);
        }
        return;
      }
      roundOver = true;
      const ms = Math.round(performance.now() - t0);
      scores[i]++;
      zoneEls[i].querySelector('.z-score').textContent = scores[i];
      status.className = 'rx-status';
      status.textContent = `⚡ ¡Punto para ${P[i].name}! (${ms} ms)`;
      if (scores[i] >= TARGET) {
        ctx.after(900, () => finishByScores(ctx, scores, 'pts'));
      } else {
        ctx.after(1500, newRound);
      }
    }

    newRound();
  }
};

/* ============================================================
   2) CARRERA DE DEDOS — tocá lo más rápido posible
   ============================================================ */
const GAME_CARRERA = {
  id: 'carrera', icon: '🏁', name: 'Carrera de Dedos',
  desc: 'Tocá tu botón sin parar para empujar a tu corredor hasta la meta. ¡Pura velocidad de dedos!',
  min: 2, max: 5,
  start(ctx) {
    const P = ctx.players, GOAL = 60;
    const RUNNERS = ['🐎', '🐇', '🐢', '🦊', '🐸'];
    const progress = P.map(() => 0);
    let over = false, started = false;

    const status = el('div', 'center-status', '¿Listos?');
    const track = el('div', 'race-track');
    const row = el('div', 'tap-row');
    ctx.area.append(status, track, row);

    const laneEls = P.map((p, i) => {
      const lane = el('div', 'lane');
      setPlayerVars(lane, p);
      lane.innerHTML = `<div class="lane-fill"></div><div class="runner">${RUNNERS[i]}</div><div class="goal">🏁</div>`;
      track.appendChild(lane);
      return lane;
    });

    const btnEls = P.map((p, i) => {
      const b = el('button', 'tap-btn');
      setPlayerVars(b, p);
      b.innerHTML = `<span class="tb-emoji">${RUNNERS[i]}</span>${p.color.emoji} ${p.name}${p.isBot ? '' : '<br>¡TOCÁ!'}`;
      b.disabled = true;
      b.addEventListener('pointerdown', e => { e.preventDefault(); if (!p.isBot && started) step(i); });
      row.appendChild(b);
      return b;
    });

    function step(i) {
      if (over) return;
      progress[i] = Math.min(GOAL, progress[i] + 1);
      const pct = (progress[i] / GOAL) * 100;
      laneEls[i].querySelector('.lane-fill').style.width = pct + '%';
      laneEls[i].querySelector('.runner').style.left = Math.min(90, pct * 0.9) + '%';
      if (progress[i] >= GOAL) {
        over = true;
        btnEls.forEach(b => b.disabled = true);
        status.textContent = `🏆 ¡${P[i].name} llegó primero!`;
        ctx.after(800, () => ctx.finish({ winner: P[i] }));
      }
    }

    // Cuenta regresiva
    const seq = ['3️⃣', '2️⃣', '1️⃣', '🟢 ¡YA!'];
    seq.forEach((s, k) => ctx.after(700 * (k + 1), () => {
      status.textContent = s;
      if (k === seq.length - 1) {
        started = true;
        btnEls.forEach((b, i) => { if (!P[i].isBot) b.disabled = false; });
        P.forEach((p, i) => {
          if (p.isBot) ctx.every(150 + rand(80), () => { if (started) step(i); });
        });
      }
    }));
  }
};

/* ============================================================
   3) TRES EN RAYA — clásico, al mejor de 5 rondas
   ============================================================ */
const GAME_TTT = {
  id: 'tresenraya', icon: '❌', name: 'Tres en Raya',
  desc: 'El clásico tateti. Ganá 3 rondas para llevarte la partida. Solo para 2 jugadores.',
  min: 2, max: 2,
  start(ctx) {
    const P = ctx.players, TARGET = 3;
    const MARKS = ['✕', '◯'];
    const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const scores = [0, 0];
    let cells, turn, over, starter = 0, roundNo = 0;

    const bar = makeScorebar(P);
    const status = el('div', 'center-status');
    const board = el('div', 'ttt-board');
    ctx.area.append(bar.root, status, board);

    const cellEls = [];
    for (let i = 0; i < 9; i++) {
      const c = el('button', 'ttt-cell');
      c.addEventListener('click', () => { if (!P[turn].isBot) place(i); });
      board.appendChild(c);
      cellEls.push(c);
    }

    function winLine(who) {
      return LINES.find(l => l.every(i => cells[i] === who)) || null;
    }

    function newRound() {
      roundNo++;
      cells = Array(9).fill(null);
      over = false;
      turn = starter;
      starter = 1 - starter;
      cellEls.forEach(c => {
        c.textContent = '';
        c.disabled = false;
        c.classList.remove('win');
      });
      updateTurn();
    }

    function updateTurn() {
      bar.update(scores, turn);
      status.textContent = `Turno de ${P[turn].color.emoji} ${P[turn].name} (${MARKS[turn]})`;
      if (P[turn].isBot) {
        const r = roundNo;
        ctx.after(700, () => { if (r === roundNo && !over) place(botMove()); });
      }
    }

    function place(i) {
      if (over || cells[i] !== null) return;
      cells[i] = turn;
      cellEls[i].textContent = MARKS[turn];
      cellEls[i].style.color = P[turn].color.hex;
      const line = winLine(turn);
      if (line) {
        over = true;
        scores[turn]++;
        line.forEach(k => {
          cellEls[k].classList.add('win');
          cellEls[k].style.setProperty('--wc', P[turn].color.hex);
          cellEls[k].style.setProperty('--wc-soft', P[turn].color.soft);
        });
        bar.update(scores, turn);
        status.textContent = `🎉 ¡Ronda para ${P[turn].name}!`;
        if (scores[turn] >= TARGET) ctx.after(1200, () => finishByScores(ctx, scores, 'rondas'));
        else ctx.after(1500, newRound);
        return;
      }
      if (cells.every(c => c !== null)) {
        over = true;
        status.textContent = '🤝 Empate… ¡otra ronda!';
        ctx.after(1400, newRound);
        return;
      }
      turn = 1 - turn;
      updateTurn();
    }

    function botMove() {
      const me = turn, foe = 1 - turn;
      const empty = cells.map((v, i) => v === null ? i : -1).filter(i => i >= 0);
      const tryFor = who => {
        for (const l of LINES) {
          const vals = l.map(i => cells[i]);
          if (vals.filter(v => v === who).length === 2 && vals.includes(null))
            return l[vals.indexOf(null)];
        }
        return -1;
      };
      let m = tryFor(me);
      if (m < 0) m = tryFor(foe);
      if (m < 0 && cells[4] === null && Math.random() < 0.85) m = 4;
      if (m < 0) {
        const corners = [0, 2, 6, 8].filter(i => cells[i] === null);
        if (corners.length && Math.random() < 0.8) m = corners[rand(corners.length)];
      }
      if (m < 0) m = empty[rand(empty.length)];
      return m;
    }

    newRound();
  }
};

/* ============================================================
   4) CUATRO EN LÍNEA — conectá 4 fichas
   ============================================================ */
const GAME_C4 = {
  id: 'cuatroenlinea', icon: '🔵', name: 'Cuatro en Línea',
  desc: 'Dejá caer tus fichas y conectá cuatro en fila: horizontal, vertical o en diagonal. Solo para 2 jugadores.',
  min: 2, max: 2,
  start(ctx) {
    const P = ctx.players, ROWS = 6, COLS = 7;
    const board = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
    let turn = 0, over = false;

    const bar = makeScorebar(P, { alwaysOn: false });
    const status = el('div', 'center-status');
    const grid = el('div', 'c4-board');
    ctx.area.append(bar.root, status, grid);

    const cellEls = [];
    for (let r = 0; r < ROWS; r++) {
      cellEls.push([]);
      for (let c = 0; c < COLS; c++) {
        const cell = el('button', 'c4-cell hoverable');
        cell.addEventListener('click', () => { if (!P[turn].isBot) play(c); });
        grid.appendChild(cell);
        cellEls[r].push(cell);
      }
    }

    function dropRow(col) {
      for (let r = ROWS - 1; r >= 0; r--) if (board[r][col] === -1) return r;
      return -1;
    }

    function winCells(r, c, who) {
      const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (const [dr, dc] of dirs) {
        const line = [[r, c]];
        for (const s of [1, -1]) {
          let rr = r + dr * s, cc = c + dc * s;
          while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && board[rr][cc] === who) {
            line.push([rr, cc]);
            rr += dr * s; cc += dc * s;
          }
        }
        if (line.length >= 4) return line;
      }
      return null;
    }

    function updateTurn() {
      bar.update([0, 0].map((_, i) => board.flat().filter(v => v === i).length), turn);
      status.textContent = `Turno de ${P[turn].color.emoji} ${P[turn].name}`;
      if (P[turn].isBot && !over) ctx.after(800, () => { if (!over) play(botCol()); });
    }

    function play(col) {
      if (over) return;
      const r = dropRow(col);
      if (r < 0) return;
      board[r][col] = turn;
      const cell = cellEls[r][col];
      cell.classList.remove('hoverable');
      cell.classList.add('p');
      setPlayerVars(cell, P[turn]);
      const win = winCells(r, col, turn);
      if (win) {
        over = true;
        win.forEach(([rr, cc]) => cellEls[rr][cc].classList.add('win'));
        status.textContent = `🎉 ¡${P[turn].name} conecta 4!`;
        ctx.after(1400, () => ctx.finish({ winner: P[turn] }));
        return;
      }
      if (board.every(row => row.every(v => v !== -1))) {
        over = true;
        ctx.after(800, () => ctx.finish({ winner: null, text: '¡Empate! Tablero lleno.' }));
        return;
      }
      turn = 1 - turn;
      updateTurn();
    }

    function wouldWin(col, who) {
      const r = dropRow(col);
      if (r < 0) return false;
      board[r][col] = who;
      const w = !!winCells(r, col, who);
      board[r][col] = -1;
      return w;
    }

    function botCol() {
      const me = turn, foe = 1 - turn;
      const order = [3, 2, 4, 1, 5, 0, 6].filter(c => dropRow(c) >= 0);
      for (const c of order) if (wouldWin(c, me)) return c;
      for (const c of order) if (wouldWin(c, foe)) return c;
      const safe = order.filter(c => {
        const r = dropRow(c);
        board[r][c] = me;
        const bad = r > 0 && (() => {
          board[r - 1][c] = foe;
          const w = !!winCells(r - 1, c, foe);
          board[r - 1][c] = -1;
          return w;
        })();
        board[r][c] = -1;
        return !bad;
      });
      const pool = safe.length ? safe : order;
      return pool[Math.random() < 0.7 ? 0 : rand(pool.length)];
    }

    updateTurn();
  }
};

/* ============================================================
   5) MEMORIA — encontrá las parejas
   ============================================================ */
const GAME_MEMORIA = {
  id: 'memoria', icon: '🧠', name: 'Memoria',
  desc: 'Por turnos, dá vuelta dos cartas. Si son iguales, sumás la pareja y seguís jugando. Gana quien junte más.',
  min: 2, max: 5,
  start(ctx) {
    const P = ctx.players;
    const PAIRS = { 2: 10, 3: 12, 4: 14, 5: 15 }[P.length];
    const COLS = { 10: 5, 12: 6, 14: 7, 15: 6 }[PAIRS];
    const POOL = ['🐶', '🐱', '🦁', '🐼', '🦊', '🐸', '🐵', '🦄', '🐙', '🦋', '🍕', '🍩', '🌵', '🌈', '⚽', '🎸', '🚀', '🍓'];
    const emojis = shuffle(POOL).slice(0, PAIRS);
    const cards = shuffle([...emojis, ...emojis]);
    const matched = cards.map(() => false);
    const scores = P.map(() => 0);
    const seen = {};          // idx -> emoji (memoria de los bots)
    let turn = 0, firstIdx = -1, lock = false, matchedCount = 0, turnToken = 0;

    const bar = makeScorebar(P);
    const status = el('div', 'center-status');
    const grid = el('div', 'mem-grid');
    grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
    ctx.area.append(bar.root, status, grid);

    const cardEls = cards.map((em, i) => {
      const c = el('button', 'mem-card', '<span>❓</span>');
      c.addEventListener('click', () => { if (!P[turn].isBot) flipCard(i); });
      grid.appendChild(c);
      return c;
    });

    function unmatchedIdxs() {
      return cards.map((_, i) => i).filter(i => !matched[i] && i !== firstIdx);
    }

    function beginTurn() {
      turnToken++;
      bar.update(scores, turn);
      status.textContent = `Turno de ${P[turn].color.emoji} ${P[turn].name}`;
      if (P[turn].isBot) botTurn(turnToken);
    }

    function flipCard(i) {
      if (lock || matched[i] || i === firstIdx) return;
      const cardEl = cardEls[i];
      cardEl.classList.add('up');
      cardEl.innerHTML = `<span>${cards[i]}</span>`;
      seen[i] = cards[i];
      if (firstIdx === -1) { firstIdx = i; return; }

      const a = firstIdx, b = i;
      firstIdx = -1;
      lock = true;
      if (cards[a] === cards[b]) {
        scores[turn]++;
        matchedCount += 2;
        ctx.after(550, () => {
          [a, b].forEach(k => {
            cardEls[k].classList.remove('up');
            cardEls[k].classList.add('done');
            cardEls[k].innerHTML = `<span>${cards[k]}</span>`;
            setPlayerVars(cardEls[k], P[turn]);
            matched[k] = true;
          });
          lock = false;
          if (matchedCount >= cards.length) {
            ctx.after(700, () => finishByScores(ctx, scores, 'parejas'));
          } else {
            beginTurn(); // el mismo jugador sigue
          }
        });
      } else {
        ctx.after(1000, () => {
          [a, b].forEach(k => {
            cardEls[k].classList.remove('up');
            cardEls[k].innerHTML = '<span>❓</span>';
          });
          lock = false;
          turn = (turn + 1) % P.length;
          beginTurn();
        });
      }
    }

    function knownPair() {
      const byEmoji = {};
      for (const k of Object.keys(seen).map(Number)) {
        if (matched[k]) continue;
        (byEmoji[seen[k]] = byEmoji[seen[k]] || []).push(k);
      }
      const pairs = Object.values(byEmoji).filter(v => v.length >= 2);
      return pairs.length ? pairs[rand(pairs.length)].slice(0, 2) : null;
    }

    function botTurn(token) {
      ctx.after(900, () => {
        if (token !== turnToken || lock) return;
        let planned = null, first;
        const kp = knownPair();
        if (kp && Math.random() < 0.8) {
          [first, planned] = kp;
        } else {
          const unknown = unmatchedIdxs().filter(i => !(i in seen));
          const pool = unknown.length ? unknown : unmatchedIdxs();
          first = pool[rand(pool.length)];
        }
        flipCard(first);
        ctx.after(900, () => {
          if (token !== turnToken || lock) return;
          let second = planned;
          if (second === null || matched[second]) {
            const known = Object.keys(seen).map(Number)
              .find(j => j !== first && !matched[j] && seen[j] === cards[first]);
            if (known !== undefined && Math.random() < 0.85) {
              second = known;
            } else {
              const others = unmatchedIdxs();
              second = others[rand(others.length)];
            }
          }
          flipCard(second);
        });
      });
    }

    beginTurn();
  }
};

/* ============================================================
   6) PIEDRA, PAPEL O TIJERA — al mejor de 5
   ============================================================ */
const GAME_RPS = {
  id: 'rps', icon: '✂️', name: 'Piedra, Papel o Tijera',
  desc: 'Cada uno elige en secreto en su lado de la pantalla. El primero en ganar 5 rondas se lleva todo.',
  min: 2, max: 2,
  start(ctx) {
    const P = ctx.players, TARGET = 5;
    const MOVES = [
      { k: 'piedra', e: '🪨' },
      { k: 'papel', e: '📄' },
      { k: 'tijera', e: '✂️' }
    ];
    const BEATS = { piedra: 'tijera', tijera: 'papel', papel: 'piedra' };
    const scores = [0, 0];
    let chosen, roundOver = true, roundNo = 0;

    const wrap = el('div', 'rps-wrap');
    const result = el('div', 'rps-result', 'Elijan su jugada…');
    const halves = P.map((p, i) => {
      const h = el('div', 'rps-half');
      setPlayerVars(h, p);
      h.innerHTML = `<div class="rps-name">${p.color.emoji} ${p.name} — <span class="rps-score">0</span> pts</div>`;
      const btns = el('div', 'rps-btns');
      const ready = el('div', 'rps-ready', '');
      h.append(btns, ready);
      return { root: h, btns, ready };
    });
    wrap.append(halves[0].root, result, halves[1].root);
    ctx.area.appendChild(wrap);

    function renderButtons(i) {
      halves[i].btns.innerHTML = '';
      halves[i].ready.textContent = '';
      halves[i].btns.style.display = 'flex';
      shuffle(MOVES).forEach(m => {
        const b = el('button', 'rps-btn', m.e);
        b.addEventListener('click', () => { if (!P[i].isBot) pick(i, m); });
        halves[i].btns.appendChild(b);
      });
    }

    function pick(i, m) {
      if (roundOver || chosen[i]) return;
      chosen[i] = m;
      halves[i].btns.style.display = 'none';
      halves[i].ready.textContent = '✔️ ¡Listo!';
      if (chosen[0] && chosen[1]) reveal();
    }

    function reveal() {
      roundOver = true;
      const [a, b] = chosen;
      let txt = `${a.e} vs ${b.e} — `;
      let winner = -1;
      if (a.k === b.k) txt += '¡Empate!';
      else {
        winner = BEATS[a.k] === b.k ? 0 : 1;
        scores[winner]++;
        txt += `¡punto para ${P[winner].name}!`;
      }
      halves.forEach((h, i) => { h.ready.textContent = chosen[i].e; });
      result.textContent = txt;
      halves.forEach((h, i) => {
        h.root.querySelector('.rps-score').textContent = scores[i];
      });
      if (winner >= 0 && scores[winner] >= TARGET) {
        ctx.after(1300, () => finishByScores(ctx, scores, 'pts'));
      } else {
        ctx.after(1700, newRound);
      }
    }

    function newRound() {
      roundNo++;
      const r = roundNo;
      chosen = [null, null];
      roundOver = false;
      result.textContent = 'Elijan su jugada… (¡sin espiar! 👀)';
      P.forEach((p, i) => {
        renderButtons(i);
        if (p.isBot) ctx.after(700 + Math.random() * 1000, () => {
          if (r === roundNo) pick(i, MOVES[rand(3)]);
        });
      });
    }

    newRound();
  }
};

/* ============================================================
   7) DUELO MATEMÁTICO — el primero en responder bien gana
   ============================================================ */
const GAME_MATH = {
  id: 'matematica', icon: '🧮', name: 'Duelo Matemático',
  desc: 'Aparece una cuenta y todos corren a responder. Si te equivocás, quedás fuera de la ronda. Primero a 5 puntos.',
  min: 2, max: 5,
  start(ctx) {
    const P = ctx.players, TARGET = 5;
    const scores = P.map(() => 0);
    let answer = 0, locked, roundOver = true, roundNo = 0;

    const bar = makeScorebar(P, { alwaysOn: true });
    const qEl = el('div', 'math-q');
    const status = el('div', 'center-status', '');
    const zonesEl = el('div', 'math-zones');
    ctx.area.append(bar.root, qEl, status, zonesEl);

    const zones = P.map((p, i) => {
      const z = el('div', 'math-zone');
      setPlayerVars(z, p);
      z.innerHTML = `<div class="mz-head"><span>${p.color.emoji} ${p.name}</span><span class="mz-state"></span></div>`;
      const opts = el('div', 'math-opts');
      z.appendChild(opts);
      zonesEl.appendChild(z);
      return { root: z, opts, state: z.querySelector('.mz-state') };
    });

    function genQuestion() {
      const kind = rand(3);
      let a, b, q;
      if (kind === 0) { a = 10 + rand(50); b = 10 + rand(50); answer = a + b; q = `${a} + ${b}`; }
      else if (kind === 1) { a = 20 + rand(60); b = 5 + rand(a - 5); answer = a - b; q = `${a} − ${b}`; }
      else { a = 3 + rand(10); b = 3 + rand(7); answer = a * b; q = `${a} × ${b}`; }
      const opts = new Set([answer]);
      while (opts.size < 4) {
        const d = answer + (rand(2) ? 1 : -1) * (1 + rand(9));
        if (d >= 0) opts.add(d);
      }
      return { q, options: shuffle([...opts]) };
    }

    function newRound() {
      roundNo++;
      const r = roundNo;
      roundOver = false;
      locked = P.map(() => false);
      const { q, options } = genQuestion();
      qEl.textContent = q + ' = ?';
      status.textContent = '¡A responder!';
      zones.forEach((z, i) => {
        z.root.classList.remove('locked', 'shake');
        z.state.textContent = '';
        z.opts.innerHTML = '';
        options.forEach(v => {
          const b = el('button', 'math-opt', String(v));
          b.addEventListener('click', () => { if (!P[i].isBot) respond(i, v); });
          z.opts.appendChild(b);
        });
      });
      P.forEach((p, i) => {
        if (p.isBot) ctx.after(1500 + Math.random() * 2800, () => {
          if (r !== roundNo) return;
          const ok = Math.random() < 0.7;
          const wrong = options.filter(v => v !== answer);
          respond(i, ok ? answer : wrong[rand(wrong.length)]);
        });
      });
    }

    function respond(i, val) {
      if (roundOver || locked[i]) return;
      if (val === answer) {
        roundOver = true;
        scores[i]++;
        bar.update(scores);
        zones[i].state.textContent = '✅ +1';
        status.textContent = `🎉 ¡${P[i].name} acierta! Era ${answer}.`;
        if (scores[i] >= TARGET) ctx.after(1100, () => finishByScores(ctx, scores, 'pts'));
        else ctx.after(1500, newRound);
      } else {
        locked[i] = true;
        zones[i].root.classList.add('locked', 'shake');
        zones[i].state.textContent = '❌';
        if (locked.every(Boolean)) {
          roundOver = true;
          status.textContent = `😅 Nadie acertó… era ${answer}.`;
          ctx.after(1600, newRound);
        }
      }
    }

    bar.update(scores);
    newRound();
  }
};

/* ============================================================
   8) TIMBIRICHE — puntos y cajas
   ============================================================ */
const GAME_DOTS = {
  id: 'timbiriche', icon: '🔷', name: 'Timbiriche',
  desc: 'Por turnos, dibujá una línea entre dos puntos. Si cerrás un cuadrado es tuyo… ¡y volvés a jugar!',
  min: 2, max: 5,
  start(ctx) {
    const P = ctx.players;
    const N = P.length <= 3 ? 4 : 5; // cajas por lado
    const hTaken = Array.from({ length: N + 1 }, () => Array(N).fill(false));
    const vTaken = Array.from({ length: N }, () => Array(N + 1).fill(false));
    const boxOwner = Array.from({ length: N }, () => Array(N).fill(-1));
    const scores = P.map(() => 0);
    let turn = 0, ownedBoxes = 0, over = false;

    const bar = makeScorebar(P);
    const status = el('div', 'center-status');
    const wrap = el('div', 'db-wrap');
    const grid = el('div', 'db-grid');
    grid.style.gridTemplateColumns = `repeat(${N}, 14px minmax(30px, 62px)) 14px`;
    grid.style.gridTemplateRows = `repeat(${N}, 14px minmax(30px, 62px)) 14px`;
    wrap.appendChild(grid);
    ctx.area.append(bar.root, status, wrap);

    const hEls = Array.from({ length: N + 1 }, () => Array(N));
    const vEls = Array.from({ length: N }, () => Array(N + 1));
    const boxEls = Array.from({ length: N }, () => Array(N));

    for (let gr = 0; gr <= 2 * N; gr++) {
      for (let gc = 0; gc <= 2 * N; gc++) {
        let cell;
        if (gr % 2 === 0 && gc % 2 === 0) {
          cell = el('div', 'db-dot');
        } else if (gr % 2 === 0) {
          const r = gr / 2, c = (gc - 1) / 2;
          cell = el('button', 'db-edge h');
          cell.addEventListener('click', () => { if (!P[turn].isBot) takeEdge('h', r, c); });
          hEls[r][c] = cell;
        } else if (gc % 2 === 0) {
          const r = (gr - 1) / 2, c = gc / 2;
          cell = el('button', 'db-edge v');
          cell.addEventListener('click', () => { if (!P[turn].isBot) takeEdge('v', r, c); });
          vEls[r][c] = cell;
        } else {
          const r = (gr - 1) / 2, c = (gc - 1) / 2;
          cell = el('div', 'db-box');
          boxEls[r][c] = cell;
        }
        grid.appendChild(cell);
      }
    }

    function sidesOf(r, c) {
      return (hTaken[r][c] ? 1 : 0) + (hTaken[r + 1][c] ? 1 : 0) +
             (vTaken[r][c] ? 1 : 0) + (vTaken[r][c + 1] ? 1 : 0);
    }

    function boxesOf(type, r, c) {
      const out = [];
      if (type === 'h') {
        if (r > 0) out.push([r - 1, c]);
        if (r < N) out.push([r, c]);
      } else {
        if (c > 0) out.push([r, c - 1]);
        if (c < N) out.push([r, c]);
      }
      return out;
    }

    function updateTurn() {
      bar.update(scores, turn);
      status.textContent = `Turno de ${P[turn].color.emoji} ${P[turn].name}`;
      if (P[turn].isBot && !over) ctx.after(750, () => { if (!over && P[turn].isBot) botMove(); });
    }

    function takeEdge(type, r, c) {
      if (over) return;
      const taken = type === 'h' ? hTaken : vTaken;
      if (taken[r][c]) return;
      taken[r][c] = true;
      const edgeEl = (type === 'h' ? hEls : vEls)[r][c];
      edgeEl.classList.add('owned');
      setPlayerVars(edgeEl, P[turn]);

      let closed = 0;
      for (const [br, bc] of boxesOf(type, r, c)) {
        if (sidesOf(br, bc) === 4 && boxOwner[br][bc] === -1) {
          boxOwner[br][bc] = turn;
          boxEls[br][bc].classList.add('owned');
          setPlayerVars(boxEls[br][bc], P[turn]);
          boxEls[br][bc].textContent = P[turn].color.emoji;
          scores[turn]++;
          ownedBoxes++;
          closed++;
        }
      }
      if (ownedBoxes >= N * N) {
        over = true;
        bar.update(scores, -1);
        ctx.after(900, () => finishByScores(ctx, scores, 'cajas'));
        return;
      }
      if (!closed) turn = (turn + 1) % P.length;
      updateTurn();
    }

    function freeEdges() {
      const out = [];
      for (let r = 0; r <= N; r++) for (let c = 0; c < N; c++)
        if (!hTaken[r][c]) out.push(['h', r, c]);
      for (let r = 0; r < N; r++) for (let c = 0; c <= N; c++)
        if (!vTaken[r][c]) out.push(['v', r, c]);
      return out;
    }

    function botMove() {
      const free = freeEdges();
      if (!free.length) return;
      const closing = [], safe = [], risky = [];
      for (const e of free) {
        const boxes = boxesOf(e[0], e[1], e[2]).map(([r, c]) => sidesOf(r, c));
        if (boxes.some(s => s === 3)) closing.push(e);
        else if (boxes.every(s => s <= 1)) safe.push(e);
        else risky.push(e);
      }
      const pick = closing.length ? closing[rand(closing.length)]
        : safe.length ? safe[rand(safe.length)]
        : risky[rand(risky.length)];
      takeEdge(pick[0], pick[1], pick[2]);
    }

    updateTurn();
  }
};

window.GAMES = [
  GAME_REFLEJOS,
  GAME_CARRERA,
  GAME_TTT,
  GAME_C4,
  GAME_MEMORIA,
  GAME_RPS,
  GAME_MATH,
  GAME_DOTS
];
