/* ================================================================
   CONTROL (celular) — asigna la palabra, marca letras y lleva turnos
   ================================================================ */

const ALFABETO = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
const el = (id) => document.getElementById(id);

let estado = null;
let maxErroresElegido = 6;
let verSecreto = false;
let banco = {};

/* ---------------------------------------------------------------- *
 * Utilidades
 * ---------------------------------------------------------------- */
function avisar(texto) {
  const a = el('aviso');
  a.textContent = texto;
  a.classList.add('va');
  clearTimeout(avisar._t);
  avisar._t = setTimeout(() => a.classList.remove('va'), 2200);
}

function vibrar(ms) {
  if (navigator.vibrate) navigator.vibrate(ms);
}

async function accion(nombre, datos) {
  const r = await Red.accion(nombre, datos);
  if (r && r.error) avisar('⚠ ' + r.error);
  return r;
}

function escapar(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/* ---------------------------------------------------------------- *
 * Pestañas
 * ---------------------------------------------------------------- */
document.querySelectorAll('#pestanas button').forEach((b) => {
  b.addEventListener('click', () => irA(b.dataset.tab));
});
function irA(tab) {
  document.querySelectorAll('.tab').forEach((s) => s.classList.toggle('activa', s.id === 'tab-' + tab));
  document.querySelectorAll('#pestanas button').forEach((b) => b.classList.toggle('activa', b.dataset.tab === tab));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------------------------------------------------------- *
 * Teclado de letras
 * ---------------------------------------------------------------- */
const teclas = {};
ALFABETO.forEach((l) => {
  const d = document.createElement('div');
  d.className = 'k';
  d.textContent = l;
  d.addEventListener('click', () => {
    if (!estado || estado.fase !== 'jugando') { avisar('Manda primero una palabra ✍️'); irA('palabra'); return; }
    vibrar(20);
    accion('intentar', { letra: l });
  });
  el('teclado').appendChild(d);
  teclas[l] = d;
});

/* ---------------------------------------------------------------- *
 * Acciones del juego
 * ---------------------------------------------------------------- */
el('btnPasar').addEventListener('click', () => accion('siguienteTurno'));
el('btnDeshacer').addEventListener('click', () => accion('deshacer'));
el('btnRendirse').addEventListener('click', () => {
  if (confirm('¿Revelar la palabra y dar la ronda por perdida?')) accion('rendirse');
});
el('btnVer').addEventListener('click', () => {
  verSecreto = !verSecreto;
  pintarSecreto();
});

/* --- modal de arriesgue --- */
el('btnArriesgar').addEventListener('click', () => {
  if (!estado || estado.fase !== 'jugando') { avisar('No hay ronda activa'); return; }
  el('modalJugador').textContent = estado.jugadorActual ? estado.jugadorActual.nombre : 'el jugador';
  el('modalTexto').value = '';
  el('modal').classList.remove('oculto');
  setTimeout(() => el('modalTexto').focus(), 100);
});
el('modalCancel').addEventListener('click', () => el('modal').classList.add('oculto'));
el('modalOk').addEventListener('click', () => {
  const texto = el('modalTexto').value.trim();
  if (!texto) { avisar('Escribe lo que dijo'); return; }
  el('modal').classList.add('oculto');
  accion('arriesgar', { texto });
});
el('modalTexto').addEventListener('keydown', (e) => { if (e.key === 'Enter') el('modalOk').click(); });

/* ---------------------------------------------------------------- *
 * Palabra nueva
 * ---------------------------------------------------------------- */
const entrada = el('entradaFrase');
entrada.addEventListener('input', () => {
  const v = entrada.value.toUpperCase();
  if (v !== entrada.value) entrada.value = v;
  const letras = v.replace(/\s+/g, '').length;
  const palabras = v.trim().split(/\s+/).filter(Boolean).length;
  el('conteoFrase').textContent = `${letras} letras · ${palabras} palabra${palabras === 1 ? '' : 's'}`;
});
el('btnLimpiar').addEventListener('click', () => { entrada.value = ''; entrada.dispatchEvent(new Event('input')); });
el('btnOcultarFrase').addEventListener('click', () => {
  entrada.classList.toggle('oculta');
  el('btnOcultarFrase').textContent = entrada.classList.contains('oculta') ? '🙉 mostrar' : '🙈 ocultar';
});

document.querySelectorAll('#filaErrores button').forEach((b) => {
  b.addEventListener('click', () => {
    maxErroresElegido = Number(b.dataset.err);
    document.querySelectorAll('#filaErrores button').forEach((x) => x.classList.toggle('oro', x === b));
  });
});

el('btnEnviar').addEventListener('click', async () => {
  const frase = entrada.value.trim();
  if (!frase) { avisar('Escribe la palabra o frase'); return; }
  const r = await accion('nuevaPalabra', {
    frase,
    categoria: el('entradaCategoria').value.trim(),
    pista: el('entradaPista').value.trim(),
    maxErrores: maxErroresElegido,
  });
  if (r && r.ok) {
    avisar('¡Va a la pantalla! 📺');
    vibrar([30, 60, 30]);
    entrada.classList.add('oculta');
    el('btnOcultarFrase').textContent = '🙉 mostrar';
    irA('juego');
  }
});

/* --- banco de palabras --- */
fetch('palabras.json').then((r) => r.json()).then((d) => {
  banco = d;
  const sel = el('selCategoria');
  sel.innerHTML = '<option value="">Cualquier categoría</option>' +
    Object.keys(d).map((c) => `<option value="${escapar(c)}">${escapar(c)}</option>`).join('');
}).catch(() => {});

el('btnAzar').addEventListener('click', () => {
  const cats = Object.keys(banco);
  if (!cats.length) { avisar('No cargó el banco de palabras'); return; }
  let cat = el('selCategoria').value || cats[(Math.random() * cats.length) | 0];
  const lista = banco[cat] || [];
  const palabra = lista[(Math.random() * lista.length) | 0];
  entrada.value = palabra;
  entrada.classList.remove('oculta');
  el('btnOcultarFrase').textContent = '🙈 ocultar';
  entrada.dispatchEvent(new Event('input'));
  el('entradaCategoria').value = cat;
  avisar('🎲 ' + cat);
});

/* ---------------------------------------------------------------- *
 * Jugadores
 * ---------------------------------------------------------------- */
el('btnAgregar').addEventListener('click', () => {
  const n = el('entradaJugador').value.trim();
  accion('agregarJugador', { nombre: n });
  el('entradaJugador').value = '';
});
el('entradaJugador').addEventListener('keydown', (e) => { if (e.key === 'Enter') el('btnAgregar').click(); });
el('btnReiniciarMarcador').addEventListener('click', () => {
  if (confirm('¿Poner todos los puntos en cero?')) accion('reiniciarMarcador');
});

['Ana', 'Luis', 'Sofi', 'Beto', 'Kari'].forEach((n) => {
  const c = document.createElement('div');
  c.className = 'chip';
  c.textContent = '+ ' + n;
  c.addEventListener('click', () => accion('agregarJugador', { nombre: n }));
  el('sugerencias').appendChild(c);
});

function pintarJugadores() {
  const cont = el('listaJugadores');
  cont.innerHTML = '';
  if (!estado.jugadores.length) {
    cont.innerHTML = '<div class="tarjeta mini">Todavía no hay jugadores. Agrega 4 o 5 para empezar.</div>';
    return;
  }
  estado.jugadores.forEach((j, i) => {
    const d = document.createElement('div');
    d.className = 'jug' + (i === estado.turno ? ' turno' : '');
    d.innerHTML = `
      <button title="Dar el turno">${i === estado.turno ? '⭐' : '☆'}</button>
      <div class="nom">${escapar(j.nombre)}<small>✔ ${j.aciertos || 0} aciertos · ✖ ${j.errores || 0} errores</small></div>
      <button title="Quitar puntos">➖</button>
      <div class="pts">${j.puntos}</div>
      <button title="Dar puntos">➕</button>
      <button title="Renombrar">✏️</button>
      <button title="Eliminar">🗑</button>`;
    const bs = d.querySelectorAll('button');
    bs[0].addEventListener('click', () => accion('fijarTurno', { id: j.id }));
    bs[1].addEventListener('click', () => accion('ajustarPuntos', { id: j.id, delta: -10 }));
    bs[2].addEventListener('click', () => accion('ajustarPuntos', { id: j.id, delta: 10 }));
    bs[3].addEventListener('click', () => {
      const n = prompt('Nuevo nombre', j.nombre);
      if (n) accion('renombrarJugador', { id: j.id, nombre: n });
    });
    bs[4].addEventListener('click', () => {
      if (confirm(`¿Quitar a ${j.nombre}?`)) accion('quitarJugador', { id: j.id });
    });
    cont.appendChild(d);
  });
}

/* ---------------------------------------------------------------- *
 * Ajustes
 * ---------------------------------------------------------------- */
el('chkPasar').addEventListener('change', (e) => accion('config', { pasarTurnoAlFallar: e.target.checked }));
el('chkPista').addEventListener('change', (e) => accion('config', { mostrarPista: e.target.checked }));
el('btnResetSala').addEventListener('click', () => {
  if (confirm('Se borra la palabra y el historial (los jugadores se quedan). ¿Seguir?')) accion('reset');
});
el('btnCambiarSala').addEventListener('click', () => {
  const v = (el('entradaSala').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (v) location.search = '?sala=' + v;
});

/* ---------------------------------------------------------------- *
 * Render
 * ---------------------------------------------------------------- */
function pintarSecreto() {
  const caja = el('palabraSecreta');
  caja.textContent = (estado && estado.frase) || '— — —';
  caja.classList.toggle('tapado', !verSecreto);
  el('btnVer').textContent = verSecreto ? '🙈 tapar' : '👁 ver';
}

const NOMBRES_FASE = { espera: 'esperando palabra', jugando: 'en juego', ganado: '¡GANADOR!', perdido: '¡AHORCADO!' };

function render(e) {
  const faseAnterior = estado && estado.fase;
  estado = e;

  el('tituloSala').textContent = '🤠 ' + e.code;
  el('entradaSala').value = e.code;
  el('faseMini').textContent = NOMBRES_FASE[e.fase] || e.fase;
  el('faseMini').className = 'pastilla ' + (e.fase === 'perdido' ? 'mal' : e.fase === 'ganado' ? 'ok' : '');
  el('vidasMini').textContent = '❤️'.repeat(e.vidas) + '🤍'.repeat(Math.max(0, e.maxErrores - e.vidas));

  el('numRonda').textContent = e.ronda;
  el('numFaltan').textContent = e.fase === 'jugando' ? e.faltan : '—';
  el('numErrores').textContent = `${e.errores.length}/${e.maxErrores}`;

  pintarSecreto();
  el('progreso').textContent = e.tablero.map((p) => p.map((f) => (f.visible ? f.l : '_')).join('')).join('   ');

  // teclado
  ALFABETO.forEach((l) => {
    const t = teclas[l];
    t.className = 'k';
    if (e.aciertos.includes(l)) t.classList.add('acierto', 'usada');
    else if (e.errores.includes(l)) t.classList.add('error', 'usada');
    if (e.fase !== 'jugando') t.classList.add('usada');
  });

  // chips de turno
  const chips = el('chipsTurno');
  chips.innerHTML = '';
  if (!e.jugadores.length) {
    chips.innerHTML = '<span class="mini">Agrega jugadores en la pestaña 👥</span>';
  } else {
    e.jugadores.forEach((j, i) => {
      const c = document.createElement('div');
      c.className = 'chip' + (i === e.turno ? ' activo' : '');
      c.innerHTML = `${escapar(j.nombre)}<small>${j.puntos}</small>`;
      c.addEventListener('click', () => accion('fijarTurno', { id: j.id }));
      chips.appendChild(c);
    });
  }

  pintarJugadores();

  el('chkPasar').checked = !!e.config.pasarTurnoAlFallar;
  el('chkPista').checked = !!e.config.mostrarPista;
  el('btnDeshacer').disabled = !e.puedeDeshacer;
  el('btnArriesgar').disabled = e.fase !== 'jugando';
  el('btnRendirse').disabled = e.fase !== 'jugando';

  document.querySelectorAll('#filaErrores button').forEach((b) => {
    b.classList.toggle('oro', Number(b.dataset.err) === (e.fase === 'espera' ? maxErroresElegido : e.maxErrores));
  });

  if (faseAnterior && faseAnterior !== e.fase) {
    if (e.fase === 'ganado') { avisar('🏆 ¡GANADOR!'); vibrar([40, 60, 40, 60, 120]); }
    if (e.fase === 'perdido') { avisar('💀 ¡AHORCADO!'); vibrar([200, 80, 200]); }
  }
  const ev = e.evento;
  if (ev && ev.ts !== render._ts) {
    render._ts = ev.ts;
    if (ev.tipo === 'acierto') avisar(`✔ ${ev.letra} × ${ev.veces}`);
    if (ev.tipo === 'error') avisar(`✖ ${ev.letra || 'palabra'} — ${ev.parte || ''}`);
  }
}

Red.on('estado', render);
Red.on('conexion', (ok) => {
  const p = el('estadoConexion');
  p.textContent = ok ? 'conectado' : 'sin conexión';
  p.className = 'pastilla ' + (ok ? 'ok' : 'mal');
});
Red.on('fallo', (msg) => {
  avisar('⚠ ' + msg);
  el('avisoModo').textContent = '⚠ ' + msg;
  el('avisoModo').classList.remove('oculto');
});

/* --- dirección de la pantalla y modo de conexión --- */
function urlDeLaPantalla() {
  const base = location.href.split('?')[0].replace(/[^/]*$/, '');
  return `${base}pantalla.html?sala=${Red.sala}`;
}
function ponerUrlPantalla(url) {
  el('urlPantalla').textContent = url;
  el('abrirPantalla').href = url;
}
ponerUrlPantalla(urlDeLaPantalla());

Red.on('modo', (modo) => {
  el('modoMini').textContent = modo === 'local' ? '🏠 red local' : '☁ en línea';
  if (modo !== 'local') return;
  fetch('api/info').then((r) => r.json()).then((info) => {
    const ip = info.ip[0];
    if (ip && /^(localhost|127\.|\[?::1)/.test(location.hostname)) {
      ponerUrlPantalla(`http://${ip}:${info.puerto}/pantalla.html?sala=${Red.sala}`);
    }
  }).catch(() => {});
});

Red.conectar('control');
