/* ================================================================
   PANTALLA DE PROYECCIÓN — render del estado que manda el servidor
   ================================================================ */

const ALFABETO = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
const PARTES = ['cabeza', 'torso', 'manoDerecha', 'manoIzquierda', 'pieDerecho', 'pieIzquierdo'];

const el = (id) => document.getElementById(id);
const escenario = el('escenario');
const tableroEl = el('tablero');
const abecedarioEl = el('abecedario');
const marcadorEl = el('marcador');

let anterior = null;
let sonido = true;

/* ---------------------------------------------------------------- *
 * Escalado del lienzo 1600x900 a cualquier pantalla
 * ---------------------------------------------------------------- */
function escalar() {
  let s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
  if (!isFinite(s) || s <= 0) s = 1;
  escenario.style.setProperty('--esc', `scale(${s})`);
}
window.addEventListener('resize', escalar);
window.addEventListener('orientationchange', escalar);
if (window.ResizeObserver) new ResizeObserver(escalar).observe(document.documentElement);
escalar();
requestAnimationFrame(escalar);

/* ---------------------------------------------------------------- *
 * Abecedario (se construye una vez)
 * ---------------------------------------------------------------- */
const teclas = {};
ALFABETO.forEach((l) => {
  const d = document.createElement('div');
  d.className = 'tecla';
  d.textContent = l;
  abecedarioEl.appendChild(d);
  teclas[l] = d;
});

/* ---------------------------------------------------------------- *
 * Tablero de la palabra — las letras de una palabra nunca se cortan
 * ---------------------------------------------------------------- */
function pintarTablero(estado, nuevas) {
  tableroEl.innerHTML = '';
  estado.tablero.forEach((palabra) => {
    const cont = document.createElement('div');
    cont.className = 'palabra';
    palabra.forEach((f) => {
      const d = document.createElement('div');
      if (!f.esLetra) {
        d.className = 'ficha signo';
        d.textContent = f.l;
      } else if (f.visible) {
        d.className = 'ficha abierta';
        d.textContent = f.l;
        if (nuevas.has(f.l)) d.classList.add('nueva');
      } else {
        d.className = 'ficha tapada';
      }
      cont.appendChild(d);
    });
    tableroEl.appendChild(cont);
  });
  ajustarFichas();
}

/** Reduce el tamaño de ficha hasta que cada palabra entre completa en su renglón. */
function ajustarFichas() {
  const zona = el('zonaPalabra');
  const anchoMax = zona.clientWidth - 24;
  const altoMax = zona.clientHeight - 24;
  const palabras = [...tableroEl.querySelectorAll('.palabra')];
  if (!palabras.length) return;

  let size = 96;
  const min = 20;
  while (size > min) {
    tableroEl.style.setProperty('--ficha', size + 'px');
    const cabeEnAncho = palabras.every((p) => p.scrollWidth <= anchoMax);
    const cabeEnAlto = tableroEl.scrollHeight <= altoMax;
    if (cabeEnAncho && cabeEnAlto) break;
    size -= size > 44 ? 3 : 1;
  }
}
window.addEventListener('resize', ajustarFichas);

/* ---------------------------------------------------------------- *
 * Muñeco: partes según errores
 * ---------------------------------------------------------------- */
function pintarFigura(estado, nuevaParte) {
  PARTES.forEach((p, i) => {
    const g = el('parte-' + p);
    if (!g) return;
    const debeVerse = i < estado.partes.length;
    if (debeVerse && !g.classList.contains('viva')) {
      g.classList.add('viva');
      if (p !== nuevaParte) { // sin animación si es un re-render
        g.style.animation = 'none';
        g.style.opacity = 1;
        g.style.transform = 'none';
      }
    } else if (!debeVerse && g.classList.contains('viva')) {
      g.classList.remove('viva');
      g.style.animation = '';
      g.style.opacity = '';
      g.style.transform = '';
    }
  });
  const horca = el('horca');
  horca.classList.toggle('derrota', estado.fase === 'perdido');
  horca.classList.toggle('victoria', estado.fase === 'ganado');
}

/* ---------------------------------------------------------------- *
 * Vidas, cinta, marcador
 * ---------------------------------------------------------------- */
function pintarVidas(estado) {
  const cont = el('vidas');
  cont.innerHTML = '';
  for (let i = 0; i < estado.maxErrores; i++) {
    const s = document.createElement('span');
    s.textContent = i < estado.vidas ? '❤️' : '🤍';
    if (i >= estado.vidas) s.className = 'ida';
    cont.appendChild(s);
  }
}

function pintarMarcador(estado) {
  marcadorEl.innerHTML = '';
  if (!estado.jugadores.length) {
    const d = document.createElement('div');
    d.className = 'vacio';
    d.textContent = 'Agrega jugadores desde el control 📱';
    marcadorEl.appendChild(d);
    return;
  }
  estado.jugadores.forEach((j, i) => {
    const d = document.createElement('div');
    d.className = 'jugador' + (i === estado.turno && estado.fase === 'jugando' ? ' turno' : '');
    d.innerHTML = `
      <div class="nombre">${escapar(j.nombre)}</div>
      <div class="puntos">${j.puntos}</div>
      <div class="detalle">✔ ${j.aciertos || 0} &nbsp; ✖ ${j.errores || 0}</div>`;
    marcadorEl.appendChild(d);
  });
}

function escapar(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/* ---------------------------------------------------------------- *
 * Avisos
 * ---------------------------------------------------------------- */
function mostrarAviso(estado) {
  const capa = el('capa');
  if (estado.fase !== 'ganado' && estado.fase !== 'perdido') {
    capa.classList.add('oculto');
    capa.classList.remove('gano', 'perdio');
    return;
  }
  const gano = estado.fase === 'ganado';
  capa.classList.remove('oculto');
  capa.classList.toggle('gano', gano);
  capa.classList.toggle('perdio', !gano);
  el('avisoTitulo').textContent = gano ? 'GANADOR' : 'AHORCADO';
  const palabra = estado.tablero.map((p) => p.map((f) => f.l).join('')).join(' ');
  el('avisoTexto').textContent = palabra;
  const quien = estado.evento && estado.evento.jugador;
  el('avisoPie').textContent = gano
    ? (quien ? `¡Bien, ${quien}! 🤠` : '¡La palabra cayó! 🤠')
    : 'Se acabaron las vidas… ¡otra ronda!';
}

/* ---------------------------------------------------------------- *
 * Efectos: letra grande, temblor, confeti, sonidos
 * ---------------------------------------------------------------- */
function letrazo(texto, bien) {
  const d = el('letraGrande');
  d.textContent = texto;
  d.className = '';
  void d.offsetWidth;
  d.classList.add('va', bien ? 'bien' : 'mal');
}

function temblar() {
  escenario.classList.remove('temblor');
  void escenario.offsetWidth;
  escenario.classList.add('temblor');
  setTimeout(() => escenario.classList.remove('temblor'), 600);
}

/* --- confeti --- */
const lienzo = el('confeti');
const ctx = lienzo.getContext('2d');
let piezas = [];
let animando = false;

function lanzarConfeti(n = 220) {
  const colores = ['#f3b23c', '#d8362a', '#2f9e5a', '#2f7fc4', '#ffffff', '#ffd76a'];
  for (let i = 0; i < n; i++) {
    piezas.push({
      x: Math.random() * 1600, y: -20 - Math.random() * 400,
      vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4,
      r: 5 + Math.random() * 9, rot: Math.random() * 6, vr: (Math.random() - .5) * .3,
      c: colores[(Math.random() * colores.length) | 0],
    });
  }
  if (!animando) { animando = true; requestAnimationFrame(pasoConfeti); }
}

function pasoConfeti() {
  ctx.clearRect(0, 0, 1600, 900);
  piezas = piezas.filter((p) => p.y < 960);
  piezas.forEach((p) => {
    p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.vy += .02;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * .6);
    ctx.restore();
  });
  if (piezas.length) requestAnimationFrame(pasoConfeti);
  else { animando = false; ctx.clearRect(0, 0, 1600, 900); }
}

/* --- sonido sintetizado (sin archivos) --- */
let audio = null;
function ac() {
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  return audio;
}
function tono(freq, t0, dur, tipo = 'square', vol = .18) {
  const a = ac();
  const o = a.createOscillator(), g = a.createGain();
  o.type = tipo; o.frequency.value = freq;
  g.gain.setValueAtTime(0, a.currentTime + t0);
  g.gain.linearRampToValueAtTime(vol, a.currentTime + t0 + .02);
  g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + .05);
}
function sonar(tipo) {
  if (!sonido) return;
  try {
    if (tipo === 'acierto') { tono(660, 0, .12); tono(880, .1, .16); }
    else if (tipo === 'error') { tono(200, 0, .18, 'sawtooth', .2); tono(140, .14, .3, 'sawtooth', .2); }
    else if (tipo === 'ganado') { [523, 659, 784, 1046].forEach((f, i) => tono(f, i * .12, .3, 'triangle', .22)); }
    else if (tipo === 'perdido') { [330, 262, 196, 130].forEach((f, i) => tono(f, i * .18, .5, 'sawtooth', .2)); }
    else if (tipo === 'nueva') { tono(523, 0, .1, 'triangle'); tono(784, .09, .14, 'triangle'); }
  } catch (e) { /* el navegador puede exigir un clic antes de sonar */ }
}
document.addEventListener('click', () => { try { ac().resume(); } catch (e) {} }, { once: true });

/* ---------------------------------------------------------------- *
 * Render principal
 * ---------------------------------------------------------------- */
function render(estado) {
  const ev = estado.evento || {};
  const evNuevo = !anterior || !anterior.evento || anterior.evento.ts !== ev.ts;

  // letras nuevas reveladas (para animar la ficha)
  const nuevas = new Set();
  if (evNuevo && ev.tipo === 'acierto') {
    estado.tablero.forEach((p) => p.forEach((f) => { if (f.visible && f.esLetra) nuevas.add(f.l); }));
    const antes = new Set();
    if (anterior) anterior.tablero.forEach((p) => p.forEach((f) => { if (f.visible && f.esLetra) antes.add(f.l); }));
    antes.forEach((l) => nuevas.delete(l));
  }

  el('txtCategoria').textContent = estado.categoria || '—';
  el('txtPista').textContent = estado.pista || '—';
  el('cajaPista').style.opacity = estado.pista ? 1 : .55;
  el('txtSala').textContent = estado.code;
  el('salaChica').textContent = estado.code;

  pintarTablero(estado, nuevas);
  pintarFigura(estado, evNuevo && ev.tipo === 'error' ? ev.parte : null);
  pintarVidas(estado);
  pintarMarcador(estado);
  mostrarAviso(estado);

  // abecedario
  ALFABETO.forEach((l) => {
    const t = teclas[l];
    t.className = 'tecla';
    if (estado.aciertos.includes(l)) t.classList.add('acierto');
    else if (estado.errores.includes(l)) t.classList.add('error');
    if (evNuevo && ev.letra === l) t.classList.add('marcada');
  });

  el('espera').classList.toggle('oculto', estado.fase !== 'espera');

  // efectos solo cuando hay evento nuevo
  if (evNuevo) {
    if (ev.tipo === 'acierto') { letrazo(ev.letra, true); sonar('acierto'); }
    else if (ev.tipo === 'error') { letrazo(ev.letra || '✖', false); temblar(); sonar('error'); }
    else if (ev.tipo === 'ganado') { lanzarConfeti(); sonar('ganado'); }
    else if (ev.tipo === 'perdido') { temblar(); sonar('perdido'); }
    else if (ev.tipo === 'nuevaRonda') { sonar('nueva'); piezas = []; }
  }

  anterior = estado;
}

/* ---------------------------------------------------------------- *
 * Teclas de la pantalla y conexión
 * ---------------------------------------------------------------- */
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'f') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } else if (k === 's') {
    sonido = !sonido;
    letrazo(sonido ? '🔊' : '🔇', sonido);
  }
});

/* ---------------------------------------------------------------- *
 * Dirección del control y modo de conexión
 * ---------------------------------------------------------------- */
function urlDelControl() {
  const base = location.href.split('?')[0].replace(/[^/]*$/, '');
  return `${base}control.html?sala=${Red.sala}`;
}
el('urlControl').textContent = urlDelControl();

Red.on('modo', (modo) => {
  el('txtModo').textContent = modo === 'local' ? 'red local' : 'en línea';
  // En la red local conviene mostrar la IP, para poder teclearla en el celular.
  if (modo !== 'local') return;
  fetch('api/info').then((r) => r.json()).then((info) => {
    const ip = info.ip[0];
    if (ip && /^(localhost|127\.|\[?::1)/.test(location.hostname)) {
      el('urlControl').textContent = `http://${ip}:${info.puerto}/control.html?sala=${Red.sala}`;
    }
  }).catch(() => {});
});

Red.on('fallo', (msg) => {
  const caja = el('esperaError');
  caja.textContent = '⚠ ' + msg;
  caja.classList.remove('oculto');
});

Red.on('estado', render);
Red.conectar('pantalla');
