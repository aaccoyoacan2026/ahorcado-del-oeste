/* ================================================================
   Capa de red — dos transportes, la misma interfaz:

   · local : servidor Node de la casa (SSE + POST).  node server.js
   · nube  : Firebase Realtime Database (para jugar por internet desde
             Firebase Hosting, GitHub Pages o cualquier hosting estático)

   Se elige solo: si responde /api/info es local; si no, es nube.
   Se puede forzar con ?modo=local o ?modo=nube en la dirección.
   ================================================================ */

const Red = (() => {
  const params = new URLSearchParams(location.search);
  const sala = (params.get('sala') || 'MESA1').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'MESA1';
  const modoForzado = (params.get('modo') || '').toLowerCase();

  const oyentes = {};
  let transporte = null;
  let rol = 'pantalla';
  let modo = null;

  function on(evento, fn) { (oyentes[evento] || (oyentes[evento] = [])).push(fn); }
  function emitir(evento, dato) { (oyentes[evento] || []).forEach((f) => f(dato)); }

  /* --------------------------------------------------------------- *
   * Utilidades
   * --------------------------------------------------------------- */

  function lista(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return Object.keys(v).sort((a, b) => a - b).map((k) => v[k]);
    return [];
  }

  function estadoVacio() {
    return Motor.estadoPublico(Motor.nuevaSala(sala), false);
  }

  /** Firebase no guarda arreglos vacíos ni nulos: aquí se reponen. */
  function sanear(e) {
    if (!e) return estadoVacio();
    const base = estadoVacio();
    const s = Object.assign(base, e);
    s.aciertos = lista(e.aciertos);
    s.errores = lista(e.errores);
    s.partes = lista(e.partes);
    s.jugadores = lista(e.jugadores).map((j) => ({
      id: j.id, nombre: j.nombre || '?', puntos: j.puntos || 0,
      aciertos: j.aciertos || 0, errores: j.errores || 0,
    }));
    s.tablero = lista(e.tablero).map((p) => lista(p).map((f) => ({
      l: f && f.l ? f.l : '', esLetra: !!(f && f.esLetra), visible: !!(f && f.visible),
    })));
    s.config = Object.assign({ pasarTurnoAlFallar: true, mostrarPista: true }, e.config || {});
    s.evento = e.evento || null;
    s.turno = e.turno || 0;
    s.code = e.code || sala;
    return s;
  }

  function cargarScript(src) {
    return new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = () => mal(new Error('No se pudo cargar ' + src));
      document.head.appendChild(s);
    });
  }

  /* --------------------------------------------------------------- *
   * Transporte LOCAL — servidor Node en la red de la casa
   * --------------------------------------------------------------- */

  function TransporteLocal() {
    let fuente = null;

    function iniciar() {
      if (fuente) fuente.close();
      fuente = new EventSource(`api/eventos?sala=${sala}&rol=${rol}`);
      fuente.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.tipo === 'estado') emitir('estado', msg.estado);
        } catch (err) { /* ignorar */ }
      };
      fuente.onopen = () => emitir('conexion', true);
      fuente.onerror = () => emitir('conexion', false);
    }

    async function accion(nombre, datos) {
      try {
        const r = await fetch('api/accion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accion: nombre, sala, ...datos }),
        });
        return await r.json();
      } catch (e) {
        return { ok: false, error: 'Sin conexión con el servidor.' };
      }
    }

    return { iniciar, accion };
  }

  /* --------------------------------------------------------------- *
   * Transporte NUBE — Firebase Realtime Database
   *
   * El control es el dueño del juego: guarda el estado completo (con la
   * palabra secreta) en su propio dispositivo y publica en la nube nada
   * más el estado público. La palabra nunca viaja hasta que la ronda
   * termina y ya se puede revelar.
   * --------------------------------------------------------------- */

  function TransporteNube() {
    const VERSION_SDK = '10.12.5';
    const CLAVE_LOCAL = 'ahorcado:sala:' + sala;
    let refEstado = null;
    let miSala = null;      // sólo en el control: estado completo
    let listo = false;
    let motivoFallo = null;

    function guardarLocal() {
      try {
        const copia = Object.assign({}, miSala);
        localStorage.setItem(CLAVE_LOCAL, JSON.stringify(copia));
      } catch (e) { /* sin espacio: no es crítico */ }
    }

    function cargarLocal() {
      try {
        const txt = localStorage.getItem(CLAVE_LOCAL);
        if (!txt) return null;
        const s = JSON.parse(txt);
        return (s && s.code) ? s : null;
      } catch (e) { return null; }
    }

    /** Si otro celular tomó el control, se rescata lo público (jugadores y puntos). */
    function adoptar(publico) {
      const s = Motor.nuevaSala(sala);
      if (publico) {
        s.jugadores = publico.jugadores || [];
        s.turno = publico.turno || 0;
        s.ronda = publico.ronda || 0;
        s.maxErrores = publico.maxErrores || 6;
        s.config = publico.config || s.config;
      }
      return s;
    }

    async function publicar() {
      if (!refEstado) return;
      await refEstado.set(JSON.parse(JSON.stringify(Motor.estadoPublico(miSala, false))));
    }

    async function iniciar() {
      const cfg = window.CONFIG_FIREBASE;
      if (!cfg || !cfg.databaseURL || String(cfg.databaseURL).indexOf('TU-PROYECTO') >= 0) {
        motivoFallo = 'Falta configurar Firebase en public/js/firebase-config.js (ver DESPLIEGUE.md).';
        emitir('conexion', false);
        emitir('fallo', motivoFallo);
        return;
      }
      try {
        await cargarScript(`https://www.gstatic.com/firebasejs/${VERSION_SDK}/firebase-app-compat.js`);
        await cargarScript(`https://www.gstatic.com/firebasejs/${VERSION_SDK}/firebase-database-compat.js`);
      } catch (e) {
        motivoFallo = 'No se pudo cargar Firebase (¿hay internet?).';
        emitir('conexion', false);
        emitir('fallo', motivoFallo);
        return;
      }

      let db;
      try {
        if (!firebase.apps.length) firebase.initializeApp(cfg);
        db = firebase.database();
        refEstado = db.ref('salas/' + sala + '/estado');
      } catch (e) {
        motivoFallo = 'La dirección de la base no es válida: ' + (e.message || e);
        emitir('conexion', false);
        emitir('fallo', motivoFallo);
        return;
      }

      let conectado = false;
      db.ref('.info/connected').on('value', (s) => {
        conectado = !!s.val();
        emitir('conexion', conectado);
      });

      // Si la Realtime Database no existe todavía, el SDK se queda callado:
      // este aviso explica qué falta en lugar de dejar la pantalla esperando.
      setTimeout(() => {
        if (conectado) return;
        motivoFallo = 'No responde la base de datos. Revisa que Realtime Database esté creada en la consola de Firebase y que databaseURL sea la correcta (ver DESPLIEGUE.md).';
        emitir('fallo', motivoFallo);
      }, 8000);

      if (rol === 'control') {
        // El control manda: lee una vez para no pisar una partida en curso.
        let publico = null;
        try {
          const snap = await Promise.race([
            refEstado.get(),
            new Promise((_, mal) => setTimeout(() => mal(new Error('tiempo agotado')), 8000)),
          ]);
          if (snap.exists()) publico = sanear(snap.val());
        } catch (e) {
          // Sin lectura previa se arranca con lo que haya en el celular.
        }
        const local = cargarLocal();
        miSala = local || adoptar(publico);
        miSala.code = sala;
        listo = true;
        emitir('estado', Motor.estadoPublico(miSala, true));
        try { await publicar(); } catch (e) { /* se reintenta en la próxima acción */ }
      } else {
        refEstado.on('value', (snap) => {
          emitir('estado', sanear(snap.val()));
        });
      }
    }

    async function accion(nombre, datos) {
      if (rol !== 'control') return { ok: false, error: 'Sólo el control puede mover el juego.' };
      if (!listo) return { ok: false, error: motivoFallo || 'Conectando con la nube…' };
      const r = Motor.aplicar(miSala, nombre, datos || {});
      if (r.error) return { ok: false, error: r.error, estado: Motor.estadoPublico(miSala, true) };
      miSala.seq = (miSala.seq || 0) + 1;
      guardarLocal();
      emitir('estado', Motor.estadoPublico(miSala, true));
      try {
        await publicar();
      } catch (e) {
        return { ok: false, error: 'No se pudo publicar en la nube.' };
      }
      return { ok: true, estado: Motor.estadoPublico(miSala, true) };
    }

    return { iniciar, accion };
  }

  /* --------------------------------------------------------------- *
   * Arranque
   * --------------------------------------------------------------- */

  async function detectarModo() {
    if (modoForzado === 'local' || modoForzado === 'nube') return modoForzado;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2500);
      const r = await fetch('api/info', { signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) {
        const info = await r.json();
        if (info && info.modo === 'local') return 'local';
      }
    } catch (e) { /* no hay servidor local */ }
    return 'nube';
  }

  async function conectar(rolCliente) {
    rol = rolCliente || 'pantalla';
    modo = await detectarModo();
    transporte = modo === 'local' ? TransporteLocal() : TransporteNube();
    emitir('modo', modo);
    await transporte.iniciar();
  }

  async function accion(nombre, datos) {
    if (!transporte) return { ok: false, error: 'Todavía no hay conexión.' };
    return transporte.accion(nombre, datos);
  }

  return {
    sala,
    conectar,
    accion,
    on,
    sanear,   // expuesto para pruebas: repone lo que Firebase no guarda
    get modo() { return modo; },
  };
})();
