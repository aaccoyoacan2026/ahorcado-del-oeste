/* ================================================================
   MOTOR DEL JUEGO — única fuente de la verdad.
   Se usa igual en Node (servidor local) y en el navegador (modo nube).
   ================================================================ */

(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Motor = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ALFABETO = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');

  const PARTES = [
    'cabeza',        // 1. cabeza con sombrero
    'torso',         // 2. torso
    'manoDerecha',   // 3. mano derecha
    'manoIzquierda', // 4. mano izquierda
    'pieDerecho',    // 5. pie derecho
    'pieIzquierdo',  // 6. pie izquierdo
  ];

  const PUNTOS = {
    porLetra: 10,      // por cada aparición de una letra acertada
    bonoCierre: 50,    // por completar la palabra letra a letra
    bonoArriesgue: 100 // por arriesgar la palabra completa y acertar
  };

  /* --------------------------- idioma --------------------------- */

  /** Normaliza un caracter: mayúscula, sin acentos, conservando la Ñ. */
  function norm(ch) {
    const up = String(ch).toUpperCase();
    if (up === 'Ñ') return 'Ñ';
    return up.normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function normStr(s) {
    return String(s).split('').map(norm).join('');
  }

  function esLetra(ch) {
    return ALFABETO.indexOf(norm(ch)) >= 0;
  }

  function normalizarCodigo(code) {
    return String(code || 'MESA1').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'MESA1';
  }

  /* --------------------------- estado --------------------------- */

  function nuevaSala(code) {
    return {
      code: normalizarCodigo(code),
      fase: 'espera',           // espera | jugando | ganado | perdido
      frase: '',                // palabra/frase secreta (nunca sale hacia la pantalla)
      categoria: '',
      pista: '',
      aciertos: [],             // letras normalizadas acertadas
      errores: [],              // letras normalizadas falladas
      maxErrores: 6,
      jugadores: [],            // {id, nombre, puntos, aciertos, errores}
      turno: 0,
      config: { pasarTurnoAlFallar: true, mostrarPista: true },
      ronda: 0,
      evento: null,             // último evento, para animar en la pantalla
      seq: 0,
      historial: [],            // pila de snapshots para "Deshacer"
    };
  }

  /** Copia del estado sin lo que no se debe clonar. */
  function snapshot(sala) {
    const copia = {};
    Object.keys(sala).forEach((k) => {
      if (k === 'clientes' || k === 'historial') return;
      copia[k] = sala[k];
    });
    return JSON.parse(JSON.stringify(copia));
  }

  function guardarHistorial(sala) {
    if (!sala.historial) sala.historial = [];
    sala.historial.push(snapshot(sala));
    if (sala.historial.length > 40) sala.historial.shift();
  }

  /* ------------------------- derivados -------------------------- */

  /** Estructura del tablero: palabras -> fichas. */
  function tablero(sala, revelarTodo) {
    return sala.frase.split(/\s+/).filter(Boolean).map((p) =>
      p.split('').map((ch) => {
        const letra = esLetra(ch);
        const n = norm(ch);
        const visible = !letra || revelarTodo || sala.aciertos.indexOf(n) >= 0;
        return { l: visible ? ch.toUpperCase() : '', esLetra: letra, visible };
      })
    );
  }

  function letrasPendientes(sala) {
    const vistas = {};
    sala.frase.split('').filter(esLetra).forEach((c) => { vistas[norm(c)] = true; });
    return Object.keys(vistas).filter((l) => sala.aciertos.indexOf(l) < 0);
  }

  function jugadorActual(sala) {
    if (!sala.jugadores.length) return null;
    return sala.jugadores[sala.turno % sala.jugadores.length] || null;
  }

  /**
   * Estado que se publica. Con `conFrase` (sólo para el control) incluye la
   * palabra secreta; la pantalla jamás la recibe hasta que termina la ronda.
   */
  function estadoPublico(sala, conFrase) {
    const terminado = sala.fase === 'ganado' || sala.fase === 'perdido';
    const estado = {
      code: sala.code,
      fase: sala.fase,
      seq: sala.seq || 0,
      ronda: sala.ronda,
      categoria: sala.categoria,
      pista: sala.config.mostrarPista ? sala.pista : '',
      tablero: tablero(sala, terminado),
      largo: sala.frase.replace(/\s+/g, '').length,
      palabras: sala.frase.split(/\s+/).filter(Boolean).length,
      aciertos: sala.aciertos,
      errores: sala.errores,
      maxErrores: sala.maxErrores,
      partes: PARTES.slice(0, Math.min(sala.errores.length, sala.maxErrores)),
      vidas: Math.max(0, sala.maxErrores - sala.errores.length),
      jugadores: sala.jugadores,
      turno: sala.jugadores.length ? sala.turno % sala.jugadores.length : 0,
      jugadorActual: jugadorActual(sala),
      config: sala.config,
      evento: sala.evento || null,
      puedeDeshacer: !!(sala.historial && sala.historial.length),
      faltan: terminado ? 0 : letrasPendientes(sala).length,
    };
    if (conFrase) estado.frase = sala.frase;
    return estado;
  }

  /* -------------------------- acciones -------------------------- */

  function sumarPuntos(sala, delta, campo) {
    const j = jugadorActual(sala);
    if (!j) return;
    j.puntos += delta;
    if (campo) j[campo] = (j[campo] || 0) + 1;
  }

  function pasarTurno(sala) {
    if (sala.jugadores.length) sala.turno = (sala.turno + 1) % sala.jugadores.length;
  }

  function revisarFin(sala) {
    if (sala.fase !== 'jugando') return;
    if (letrasPendientes(sala).length === 0 && sala.frase.trim()) {
      sala.fase = 'ganado';
      sumarPuntos(sala, PUNTOS.bonoCierre);
      const j = jugadorActual(sala);
      sala.evento = { tipo: 'ganado', jugador: j && j.nombre, ts: Date.now() };
    } else if (sala.errores.length >= sala.maxErrores) {
      sala.fase = 'perdido';
      sala.evento = { tipo: 'perdido', ts: Date.now() };
    }
  }

  const acciones = {
    nuevaPalabra: function (sala, d) {
      const frase = String(d.frase || '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 90);
      if (!frase) return { error: 'Escribe una palabra o frase.' };
      guardarHistorial(sala);
      sala.frase = frase;
      sala.categoria = String(d.categoria || '').slice(0, 40);
      sala.pista = String(d.pista || '').slice(0, 120);
      sala.maxErrores = Math.min(6, Math.max(1, Number(d.maxErrores) || 6));
      sala.aciertos = [];
      sala.errores = [];
      sala.fase = 'jugando';
      sala.ronda++;
      sala.evento = { tipo: 'nuevaRonda', ts: Date.now() };
    },

    intentar: function (sala, d) {
      if (sala.fase !== 'jugando') return { error: 'La ronda no está activa.' };
      const l = norm(d.letra || '');
      if (ALFABETO.indexOf(l) < 0) return { error: 'Letra inválida.' };
      if (sala.aciertos.indexOf(l) >= 0 || sala.errores.indexOf(l) >= 0) return { error: 'Esa letra ya se usó.' };
      guardarHistorial(sala);

      const veces = normStr(sala.frase).split('').filter((c) => c === l).length;
      const jug = jugadorActual(sala);
      if (veces > 0) {
        sala.aciertos.push(l);
        sumarPuntos(sala, veces * PUNTOS.porLetra, 'aciertos');
        sala.evento = { tipo: 'acierto', letra: l, veces: veces, jugador: jug && jug.nombre, ts: Date.now() };
        revisarFin(sala);
      } else {
        sala.errores.push(l);
        const parte = PARTES[Math.min(sala.errores.length, PARTES.length) - 1];
        if (jug) jug.errores = (jug.errores || 0) + 1;
        sala.evento = { tipo: 'error', letra: l, parte: parte, jugador: jug && jug.nombre, ts: Date.now() };
        revisarFin(sala);
        if (sala.fase === 'jugando' && sala.config.pasarTurnoAlFallar) pasarTurno(sala);
      }
    },

    arriesgar: function (sala, d) {
      if (sala.fase !== 'jugando') return { error: 'La ronda no está activa.' };
      guardarHistorial(sala);
      const intento = normStr(String(d.texto || '').replace(/\s+/g, ' ').trim());
      const jug = jugadorActual(sala);
      if (intento && intento === normStr(sala.frase)) {
        const unicas = {};
        sala.frase.split('').filter(esLetra).forEach((c) => { unicas[norm(c)] = true; });
        sala.aciertos = Object.keys(unicas);
        sala.fase = 'ganado';
        sumarPuntos(sala, PUNTOS.bonoArriesgue);
        sala.evento = { tipo: 'ganado', arriesgue: true, jugador: jug && jug.nombre, ts: Date.now() };
      } else {
        sala.errores.push('·' + (sala.errores.length + 1));
        const parte = PARTES[Math.min(sala.errores.length, PARTES.length) - 1];
        if (jug) jug.errores = (jug.errores || 0) + 1;
        sala.evento = { tipo: 'error', fallo: 'palabra', parte: parte, jugador: jug && jug.nombre, ts: Date.now() };
        revisarFin(sala);
        if (sala.fase === 'jugando' && sala.config.pasarTurnoAlFallar) pasarTurno(sala);
      }
    },

    rendirse: function (sala) {
      if (sala.fase !== 'jugando') return { error: 'La ronda no está activa.' };
      guardarHistorial(sala);
      sala.errores = [];
      for (let i = 0; i < sala.maxErrores; i++) sala.errores.push('·' + (i + 1));
      sala.fase = 'perdido';
      sala.evento = { tipo: 'perdido', rendido: true, ts: Date.now() };
    },

    siguienteTurno: function (sala) {
      guardarHistorial(sala);
      pasarTurno(sala);
      sala.evento = { tipo: 'turno', ts: Date.now() };
    },

    fijarTurno: function (sala, d) {
      let i = -1;
      sala.jugadores.forEach((j, k) => { if (j.id === d.id) i = k; });
      if (i < 0) return { error: 'Jugador no encontrado.' };
      guardarHistorial(sala);
      sala.turno = i;
      sala.evento = { tipo: 'turno', ts: Date.now() };
    },

    agregarJugador: function (sala, d) {
      if (sala.jugadores.length >= 8) return { error: 'Máximo 8 jugadores.' };
      const nombre = String(d.nombre || '').trim().slice(0, 18) || ('Jugador ' + (sala.jugadores.length + 1));
      guardarHistorial(sala);
      sala.jugadores.push({
        id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        nombre: nombre,
        puntos: 0,
        aciertos: 0,
        errores: 0,
      });
      sala.evento = { tipo: 'jugadores', ts: Date.now() };
    },

    quitarJugador: function (sala, d) {
      guardarHistorial(sala);
      sala.jugadores = sala.jugadores.filter((j) => j.id !== d.id);
      if (sala.turno >= sala.jugadores.length) sala.turno = 0;
      sala.evento = { tipo: 'jugadores', ts: Date.now() };
    },

    renombrarJugador: function (sala, d) {
      const j = sala.jugadores.filter((x) => x.id === d.id)[0];
      if (!j) return { error: 'Jugador no encontrado.' };
      guardarHistorial(sala);
      j.nombre = String(d.nombre || '').trim().slice(0, 18) || j.nombre;
      sala.evento = { tipo: 'jugadores', ts: Date.now() };
    },

    ajustarPuntos: function (sala, d) {
      const j = sala.jugadores.filter((x) => x.id === d.id)[0];
      if (!j) return { error: 'Jugador no encontrado.' };
      guardarHistorial(sala);
      j.puntos = Math.max(-999, Math.min(9999, j.puntos + (Number(d.delta) || 0)));
      sala.evento = { tipo: 'jugadores', ts: Date.now() };
    },

    reiniciarMarcador: function (sala) {
      guardarHistorial(sala);
      sala.jugadores.forEach((j) => { j.puntos = 0; j.aciertos = 0; j.errores = 0; });
      sala.ronda = 0;
      sala.evento = { tipo: 'jugadores', ts: Date.now() };
    },

    config: function (sala, d) {
      guardarHistorial(sala);
      if (typeof d.pasarTurnoAlFallar === 'boolean') sala.config.pasarTurnoAlFallar = d.pasarTurnoAlFallar;
      if (typeof d.mostrarPista === 'boolean') sala.config.mostrarPista = d.mostrarPista;
      if (d.maxErrores) sala.maxErrores = Math.min(6, Math.max(1, Number(d.maxErrores)));
      sala.evento = { tipo: 'config', ts: Date.now() };
    },

    deshacer: function (sala) {
      if (!sala.historial || !sala.historial.length) return { error: 'Nada que deshacer.' };
      const prev = sala.historial.pop();
      const historial = sala.historial;
      Object.keys(prev).forEach((k) => { sala[k] = prev[k]; });
      sala.historial = historial;
      sala.evento = { tipo: 'deshacer', ts: Date.now() };
    },

    reset: function (sala) {
      const jugadores = sala.jugadores;
      const limpia = nuevaSala(sala.code);
      Object.keys(limpia).forEach((k) => { sala[k] = limpia[k]; });
      sala.jugadores = jugadores;
      sala.evento = { tipo: 'reset', ts: Date.now() };
    },
  };

  /** Aplica una acción sobre la sala. Devuelve {} o {error}. */
  function aplicar(sala, nombre, datos) {
    const fn = acciones[nombre];
    if (!fn) return { error: 'Acción desconocida: ' + nombre };
    return fn(sala, datos || {}) || {};
  }

  return {
    ALFABETO: ALFABETO,
    PARTES: PARTES,
    PUNTOS: PUNTOS,
    norm: norm,
    normStr: normStr,
    esLetra: esLetra,
    normalizarCodigo: normalizarCodigo,
    nuevaSala: nuevaSala,
    estadoPublico: estadoPublico,
    aplicar: aplicar,
  };
});
