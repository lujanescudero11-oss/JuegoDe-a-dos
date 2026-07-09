'use strict';
/* ============================================================
   main.js — motor: navegación, configuración de jugadores,
   ciclo de vida de los juegos y pantalla de ganador.
   ============================================================ */

const COLORS = [
  { hex: '#ff4d6d', dark: '#a3243f', soft: 'rgba(255, 77, 109, 0.20)', name: 'Rojo', emoji: '🔴' },
  { hex: '#3d9bff', dark: '#1d5aa8', soft: 'rgba(61, 155, 255, 0.20)', name: 'Azul', emoji: '🔵' },
  { hex: '#2fd573', dark: '#177a41', soft: 'rgba(47, 213, 115, 0.20)', name: 'Verde', emoji: '🟢' },
  { hex: '#ffc233', dark: '#a87c14', soft: 'rgba(255, 194, 51, 0.22)', name: 'Amarillo', emoji: '🟡' },
  { hex: '#a86bff', dark: '#6636b3', soft: 'rgba(168, 107, 255, 0.22)', name: 'Violeta', emoji: '🟣' }
];

const BOT_NAMES = ['Robi 🤖', 'Chispa 🤖', 'Turbo 🤖', 'Pixel 🤖'];

const $ = id => document.getElementById(id);

const state = {
  game: null,
  humans: 2,
  bots: 0,
  ctx: null
};

/* ---------------- Navegación ---------------- */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(id).classList.add('active');
}

/* ---------------- Inicio ---------------- */
function renderHome() {
  const grid = $('games-grid');
  grid.innerHTML = '';
  window.GAMES.forEach(g => {
    const card = document.createElement('button');
    card.className = 'game-card';
    const playersTxt = g.max === 2 ? '👥 2 jugadores' : `👥 ${g.min} a ${g.max} jugadores`;
    card.innerHTML = `
      <span class="gc-icon">${g.icon}</span>
      <span class="gc-name">${g.name}</span>
      <div class="gc-desc">${g.desc}</div>
      <span class="gc-players">${playersTxt} · 🤖 con bots</span>`;
    card.addEventListener('click', () => openSetup(g));
    grid.appendChild(card);
  });
}

/* ---------------- Configuración ---------------- */
function openSetup(game) {
  state.game = game;
  state.humans = Math.min(2, game.max);
  state.bots = 0;
  $('setup-title').textContent = `${game.icon} ${game.name}`;
  $('setup-desc').textContent = game.desc;
  updateSetup();
  showScreen('screen-setup');
}

function updateSetup() {
  const g = state.game;
  const maxTotal = Math.min(g.max, 5);
  const total = state.humans + state.bots;

  $('hum-count').textContent = state.humans;
  $('bot-count').textContent = state.bots;
  $('hum-minus').disabled = state.humans <= 1;
  $('hum-plus').disabled = state.humans >= 5;
  $('bot-minus').disabled = state.bots <= 0;
  $('bot-plus').disabled = state.bots >= 4;

  const hint = $('setup-hint');
  const valid = total >= g.min && total <= maxTotal;
  if (total > maxTotal) hint.textContent = `⚠️ Este juego admite como máximo ${maxTotal} jugadores en total.`;
  else if (total < g.min) hint.textContent = `⚠️ Se necesitan al menos ${g.min} jugadores (humanos + bots).`;
  else hint.textContent = '';

  const preview = $('player-preview');
  preview.innerHTML = '';
  if (valid) {
    buildPlayers().forEach(p => {
      const chip = document.createElement('span');
      chip.className = 'pchip';
      chip.style.setProperty('--pc', p.color.hex);
      chip.style.setProperty('--pc-soft', p.color.soft);
      chip.innerHTML = `<span class="dot"></span>${p.isBot ? '🤖' : '🙋'} ${p.name}`;
      preview.appendChild(chip);
    });
  }
  $('btn-start').disabled = !valid;
}

function buildPlayers() {
  const players = [];
  for (let i = 0; i < state.humans; i++) {
    players.push({ name: `Jugador ${i + 1}`, isBot: false });
  }
  for (let i = 0; i < state.bots; i++) {
    players.push({ name: BOT_NAMES[i], isBot: true });
  }
  return players.map((p, idx) => ({ ...p, idx, color: COLORS[idx] }));
}

/* ---------------- Ciclo de vida del juego ---------------- */
function makeCtx(players) {
  const timers = [];
  const intervals = [];
  const ctx = {
    players,
    area: $('game-area'),
    after(ms, fn) { const t = setTimeout(fn, ms); timers.push(t); return t; },
    every(ms, fn) { const t = setInterval(fn, ms); intervals.push(t); return t; },
    finish(opts) { showWinner(opts); },
    teardown() {
      timers.forEach(clearTimeout);
      intervals.forEach(clearInterval);
      ctx.area.innerHTML = '';
      document.querySelectorAll('.overlay, .confetti').forEach(o => o.remove());
    }
  };
  return ctx;
}

function launchGame() {
  const players = buildPlayers();
  if (state.ctx) state.ctx.teardown();
  state.ctx = makeCtx(players);
  $('game-title').textContent = `${state.game.icon} ${state.game.name}`;
  showScreen('screen-game');
  state.game.start(state.ctx);
}

function replayGame() {
  const players = state.ctx.players;
  state.ctx.teardown();
  state.ctx = makeCtx(players);
  state.game.start(state.ctx);
}

function quitToMenu() {
  if (state.ctx) { state.ctx.teardown(); state.ctx = null; }
  showScreen('screen-home');
}

/* ---------------- Pantalla de ganador ---------------- */
function showWinner({ winner, text, ranking }) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  const card = document.createElement('div');
  card.className = 'overlay-card';

  const emoji = winner ? '🏆' : '🤝';
  const title = winner ? `¡Gana ${winner.name}!` : (text || '¡Empate!');
  card.innerHTML = `
    <div class="overlay-emoji">${emoji}</div>
    <div class="overlay-title" style="color:${winner ? winner.color.hex : '#fff'}">${title}</div>
    <div class="overlay-sub">${winner && text ? text : winner ? `${winner.color.emoji} Equipo ${winner.color.name}` : ''}</div>`;

  if (ranking && ranking.length) {
    const rk = document.createElement('div');
    rk.className = 'overlay-ranking';
    ranking.forEach((r, i) => {
      const row = document.createElement('div');
      row.className = 'rk-row';
      row.style.setProperty('--pc', r.player.color.hex);
      row.style.setProperty('--pc-soft', r.player.color.soft);
      row.innerHTML = `<span>${['🥇', '🥈', '🥉', '4º', '5º'][i]} ${r.player.color.emoji} ${r.player.name}</span><span>${r.label}</span>`;
      rk.appendChild(row);
    });
    card.appendChild(rk);
  }

  const btns = document.createElement('div');
  btns.className = 'overlay-btns';
  const again = document.createElement('button');
  again.className = 'btn-big';
  again.textContent = '🔁 Jugar de nuevo';
  again.addEventListener('click', replayGame);
  const menu = document.createElement('button');
  menu.className = 'btn-big btn-menu';
  menu.textContent = '🏠 Menú';
  menu.addEventListener('click', quitToMenu);
  btns.append(again, menu);
  card.appendChild(btns);

  overlay.appendChild(card);
  document.body.appendChild(overlay);

  if (winner) throwConfetti(winner.color.hex);
}

function throwConfetti(mainColor) {
  const palette = [mainColor, '#ffffff', '#ffc233', '#3d9bff', '#2fd573', '#a86bff', '#ff4d6d'];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = palette[Math.floor(Math.random() * palette.length)];
    c.style.animationDuration = 1.8 + Math.random() * 2.2 + 's';
    c.style.animationDelay = Math.random() * 0.6 + 's';
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}

/* ---------------- Eventos globales ---------------- */
$('hum-minus').addEventListener('click', () => { state.humans = Math.max(1, state.humans - 1); updateSetup(); });
$('hum-plus').addEventListener('click', () => { state.humans = Math.min(5, state.humans + 1); updateSetup(); });
$('bot-minus').addEventListener('click', () => { state.bots = Math.max(0, state.bots - 1); updateSetup(); });
$('bot-plus').addEventListener('click', () => { state.bots = Math.min(4, state.bots + 1); updateSetup(); });
$('setup-back').addEventListener('click', () => showScreen('screen-home'));
$('btn-start').addEventListener('click', launchGame);
$('btn-quit').addEventListener('click', quitToMenu);

renderHome();
