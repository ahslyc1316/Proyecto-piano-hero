// ═══════════════════════════════════════
// NOTAS — 4 botones
// ═══════════════════════════════════════
const NOTAS = [
  { nombre: 'DO', tecla: '1', freq: 261.63, color: '#ff4d6d' },
  { nombre: 'RE', tecla: '2', freq: 293.66, color: '#ffd166' },
  { nombre: 'MI', tecla: '3', freq: 329.63, color: '#06d6a0' },
  { nombre: 'FA', tecla: '4', freq: 349.23, color: '#118ab2' },
];

// ═══════════════════════════════════════
// ESTADO
// ═══════════════════════════════════════
let audioCtx   = null;
let puntos     = 0;
let combo      = 0;
let modoJuego  = false;
let jugando    = false;
let notasCayendo = [];
const DURACION_CAIDA = 2000;

// ═══════════════════════════════════════
// WEBSOCKET
// ═══════════════════════════════════════
let ws = null;
const wsStatus  = document.getElementById('ws-status');
const ipInput   = document.getElementById('ip-input');

document.getElementById('btn-conectar').addEventListener('click', () => {
  const ip = ipInput.value.trim();
  if (!ip) return;
  if (ws) ws.close();
  wsStatus.textContent = 'CONECTANDO...';
  wsStatus.className = 'conectando';
  ws = new WebSocket(`ws://${ip}:81`);
  ws.onopen    = () => { wsStatus.textContent = '✓ ESP32'; wsStatus.className = 'conectado'; };
  ws.onmessage = (e) => { const i = parseInt(e.data); if (!isNaN(i)) tocarNota(i); };
  ws.onclose   = () => { wsStatus.textContent = 'SIN ESP32'; wsStatus.className = 'desconectado'; };
});

// ═══════════════════════════════════════
// AUDIO
// ═══════════════════════════════════════
function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function reproducirNota(freq) {
  const ctx  = getAudio();
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  const fil  = ctx.createBiquadFilter();
  fil.type = 'lowpass'; fil.frequency.value = 2800;
  osc.connect(fil); fil.connect(gain); gain.connect(ctx.destination);
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.4, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.3);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 1.3);
}

// ═══════════════════════════════════════
// CONSTRUIR UI
// ═══════════════════════════════════════
const autopista = document.getElementById('autopista');
const zonaGolpe = document.getElementById('zona-golpe');

function construirUI() {
  const pct = 100 / NOTAS.length;
  NOTAS.forEach((n, i) => {
    // Carril
    const carril = document.createElement('div');
    carril.className = 'carril';
    carril.style.cssText = `left:${i*pct}%;width:${pct}%`;
    autopista.appendChild(carril);
    // Tecla
    const tecla = document.createElement('div');
    tecla.className = 'tecla';
    tecla.id = `tecla-${i}`;
    tecla.innerHTML = `
      <div class="etiqueta-tecla" style="color:${n.color}">
        <span>${n.nombre}</span>
        <span class="kb">[${n.tecla.toUpperCase()}]</span>
      </div>
      <div class="brillo-tecla" style="background:${n.color};box-shadow:0 0 14px ${n.color}"></div>
    `;
    tecla.addEventListener('pointerdown', () => tocarNota(i));
    zonaGolpe.appendChild(tecla);
  });
}

// ═══════════════════════════════════════
// TOCAR NOTA
// ═══════════════════════════════════════
function tocarNota(idx) {
  const n = NOTAS[idx];
  reproducirNota(n.freq);
  animarTecla(idx);
  spawnParticulas(idx, n.color);

  if (modoJuego && jugando) {
    const altH  = autopista.offsetHeight;
    const yGolpe = altH - 70;
    const ahora  = Date.now();
    let mejor = null, mejorDist = 9999;

    notasCayendo.forEach(fn => {
      if (fn.idx !== idx) return;
      const pct  = (ahora - fn.inicio) / DURACION_CAIDA;
      const dist = Math.abs(pct * altH - yGolpe);
      if (dist < mejorDist) { mejorDist = dist; mejor = fn; }
    });

    if (mejor && mejorDist < 85) {
      mejor.el.remove();
      notasCayendo = notasCayendo.filter(f => f.id !== mejor.id);
      const pts   = mejorDist < 28 ? 150 : mejorDist < 55 ? 100 : 60;
      const label = mejorDist < 28 ? 'PERFECT!' : mejorDist < 55 ? 'GREAT!' : 'GOOD';
      const col   = mejorDist < 28 ? '#ffd166' : mejorDist < 55 ? '#06d6a0' : n.color;
      sumarPuntos(pts, label, col, idx);
    }
  } else if (!modoJuego) {
    sumarPuntos(5, '', n.color, idx);
  }
}

// ═══════════════════════════════════════
// ANIMACIONES
// ═══════════════════════════════════════
function animarTecla(idx) {
  const t = document.getElementById(`tecla-${idx}`);
  if (!t) return;
  t.classList.add('presionando');
  setTimeout(() => t.classList.remove('presionando'), 180);
}

function spawnParticulas(idx, color) {
  const aw = autopista.offsetWidth;
  const w  = aw / NOTAS.length;
  const x  = idx * w + w / 2;
  const y  = autopista.offsetHeight - 70;
  for (let i = 0; i < 9; i++) {
    const p   = document.createElement('div');
    p.className = 'particula';
    const ang = Math.random() * Math.PI * 2;
    const d   = 20 + Math.random() * 45;
    p.style.cssText = `left:${x}px;top:${y}px;background:${color};box-shadow:0 0 6px ${color};--dx:${Math.cos(ang)*d}px;--dy:${Math.sin(ang)*d-30}px`;
    autopista.appendChild(p);
    setTimeout(() => p.remove(), 520);
  }
}

function mostrarTexto(label, color, idx) {
  const aw = autopista.offsetWidth;
  const w  = aw / NOTAS.length;
  const el = document.createElement('div');
  el.className = 'texto-hit';
  el.textContent = label;
  el.style.cssText = `left:${idx*w}px;width:${w}px;text-align:center;bottom:85px;color:${color};font-size:${label==='PERFECT!'?15:13}px`;
  autopista.appendChild(el);
  setTimeout(() => el.remove(), 650);
}

// ═══════════════════════════════════════
// PUNTOS Y COMBO
// ═══════════════════════════════════════
const scoreEl    = document.getElementById('score');
const comboDisplay = document.getElementById('combo-display');
const comboNum   = document.getElementById('combo-num');

function sumarPuntos(pts, label, color, idx) {
  puntos += pts * (combo > 4 ? 2 : 1);
  combo++;
  scoreEl.textContent = puntos;
  comboNum.textContent = combo;
  if (combo > 1) { comboDisplay.classList.add('visible'); comboDisplay.style.color = NOTAS[idx].color; }
  if (label) mostrarTexto(label, color, idx);
}

function perderCombo() {
  combo = 0; comboNum.textContent = 0;
  comboDisplay.classList.remove('visible');
}

// ═══════════════════════════════════════
// NOTAS CAYENDO
// ═══════════════════════════════════════
function spawnNota(notaIdx) {
  const aw = autopista.offsetWidth;
  const w  = aw / NOTAS.length;
  const n  = NOTAS[notaIdx];
  const bola = document.createElement('div');
  bola.className = 'nota-bola';
  bola.style.cssText = `left:${notaIdx*w+4}px;width:${w-8}px;height:28px;background:${n.color}22;border:2px solid ${n.color};box-shadow:0 0 14px ${n.color}88;animation-duration:${DURACION_CAIDA}ms`;
  const id = Date.now() + Math.random();
  autopista.appendChild(bola);
  const entrada = { id, idx: notaIdx, el: bola, inicio: Date.now() };
  notasCayendo.push(entrada);
  setTimeout(() => {
    if (bola.parentNode) {
      bola.remove();
      notasCayendo = notasCayendo.filter(f => f.id !== id);
      if (modoJuego && jugando) { mostrarTexto('MISS', '#ff4444', notaIdx); perderCombo(); }
    }
  }, DURACION_CAIDA + 80);
}

// ═══════════════════════════════════════
// CANCIÓN
// ═══════════════════════════════════════
// [nota(0-3), delay ms hasta siguiente]
const CANCION = [
  [0,500],[0,500],[2,500],[2,500],[3,500],[3,500],[2,800],
  [1,500],[1,500],[0,500],[0,500],[2,500],[2,500],[1,900],
  [2,500],[2,500],[1,500],[1,500],[0,500],[0,500],[2,700],
  [2,500],[1,500],[0,500],[0,500],[1,500],[2,500],[0,900],
];

// ═══════════════════════════════════════
// CONTROLES
// ═══════════════════════════════════════
const btnIniciar = document.getElementById('btn-iniciar');
const infoModo   = document.getElementById('info-modo');
const btnLibre   = document.getElementById('btn-libre');
const btnJuego   = document.getElementById('btn-juego');

function iniciarJuego() {
  puntos = 0; combo = 0;
  notasCayendo.forEach(fn => fn.el.remove());
  notasCayendo = [];
  scoreEl.textContent = 0;
  comboDisplay.classList.remove('visible');
  jugando = true;
  btnIniciar.disabled = true;
  btnIniciar.textContent = '⏳ JUGANDO...';

  let i = 0;
  function siguiente() {
    if (!jugando || i >= CANCION.length) {
      jugando = false;
      btnIniciar.disabled = false;
      btnIniciar.textContent = '▶ INICIAR';
      infoModo.textContent = `¡Terminado! Puntaje: ${puntos}`;
      return;
    }
    spawnNota(CANCION[i][0]);
    setTimeout(siguiente, CANCION[i][1]);
    i++;
  }
  siguiente();
}

function setModo(esJuego) {
  modoJuego = esJuego;
  if (!esJuego) {
    btnLibre.classList.add('activo'); btnJuego.classList.remove('activo');
    btnIniciar.style.display = 'none';
    infoModo.textContent = 'Toca el teclado (A S D F) o conecta el ESP32';
    jugando = false;
    notasCayendo.forEach(fn => fn.el.remove()); notasCayendo = [];
  } else {
    btnJuego.classList.add('activo'); btnLibre.classList.remove('activo');
    btnIniciar.style.display = '';
    btnIniciar.disabled = false;
    btnIniciar.textContent = '▶ INICIAR';
    infoModo.textContent = 'Presiona las notas cuando lleguen abajo';
  }
}

btnIniciar.addEventListener('click', iniciarJuego);
btnLibre.addEventListener('click', () => setModo(false));
btnJuego.addEventListener('click', () => setModo(true));

// ═══════════════════════════════════════
// TECLADO
// ═══════════════════════════════════════
document.addEventListener('keydown', e => {
  if (e.repeat) return;
  const i = NOTAS.findIndex(n => n.tecla === e.key.toLowerCase());
  if (i !== -1) tocarNota(i);
});

// ═══════════════════════════════════════
// INIT
// ═══════════════════════════════════════
construirUI();
setModo(false);
