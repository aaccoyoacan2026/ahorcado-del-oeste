# 🚀 Subirlo a internet

Configurado para:

- **GitHub:** `aaccoyoacan2026`
- **Firebase:** proyecto `ahorcados-77934`

El juego funciona de dos maneras con el mismo código, y elige sola la que toca:

| Modo | Cómo se sincroniza | Cuándo se usa |
| --- | --- | --- |
| **🏠 red local** | `node server.js` (SSE) | La compu y el celular en el mismo Wi‑Fi |
| **☁ en línea** | Firebase Realtime Database | Hosting estático, desde cualquier red |

Si la página responde `/api/info` está en local; si no, usa Firebase.
Se puede forzar con `?modo=local` o `?modo=nube` en la dirección.

---

## Paso 1 — Crear la Realtime Database ⚠ pendiente

Es el único paso que no se puede preparar desde aquí, y sin él el modo en línea no funciona
(hoy la dirección `ahorcados-77934-default-rtdb.firebaseio.com` responde 404 porque la base
todavía no existe).

1. <https://console.firebase.google.com/project/ahorcados-77934/database>
2. **Realtime Database → Crear base de datos** (⚠ Realtime Database, **no** Firestore).
3. Ubicación: **us-central1** si quieres que la dirección ya configurada funcione tal cual.
   Si eliges otra región, copia la URL que te muestre la consola y pégala en
   [`public/js/firebase-config.js`](public/js/firebase-config.js) → `databaseURL`.
4. Empieza en **modo bloqueado**: las reglas correctas se suben en el paso 3.

Para comprobar que quedó, abre esa dirección con `/.json` al final:
`https://ahorcados-77934-default-rtdb.firebaseio.com/.json`
→ **404** = la base no existe · **401 «Permission denied»** = existe y está bloqueada (así debe estar antes de subir las reglas).

---

## Paso 2 — Subirlo a GitHub

El repositorio ya está iniciado y con el primer commit hecho, y el remoto ya apunta a
`https://github.com/aaccoyoacan2026/ahorcado-del-oeste.git`.

1. Crea el repositorio vacío en <https://github.com/new> con el nombre **`ahorcado-del-oeste`**
   (sin README ni .gitignore, porque ya los traemos).
2. Sube:

```bash
git push -u origin main
```

> Si prefieres otro nombre de repositorio, corrige antes el remoto:
> `git remote set-url origin https://github.com/aaccoyoacan2026/EL-NOMBRE.git`

---

## Paso 3 — Publicar en Firebase Hosting

Una sola vez:

```bash
npm install -g firebase-tools
```

```bash
firebase login
```

Y cada vez que quieras publicar cambios:

```bash
firebase deploy --only hosting,database
```

Eso sube el sitio **y** las reglas de [`database.rules.json`](database.rules.json). Al terminar queda en:

- **Pantalla (TV):** <https://ahorcados-77934.web.app/pantalla.html?sala=MESA1>
- **Control (celular):** <https://ahorcados-77934.web.app/control.html?sala=MESA1>
- **Inicio:** <https://ahorcados-77934.web.app/>

---

## Paso 4 — Alternativa gratis: GitHub Pages

El sitio es estático, así que también se puede servir desde GitHub Pages
(la sincronización sigue siendo Firebase RTDB, ese paso no se salta).

1. En el repositorio: **Settings → Pages → Source: GitHub Actions**.
2. El workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publica `public/` en cada push a `main`.
3. Queda en `https://aaccoyoacan2026.github.io/ahorcado-del-oeste/pantalla.html?sala=MESA1`.

---

## Cómo se reparte el juego en línea

- El **control** es el dueño de la partida: aplica las reglas en el propio celular y publica
  en Firebase **sólo el estado público** (tablero con huecos, letras usadas, puntos, turnos).
- La **palabra secreta se queda en el celular** (`localStorage`) y sólo aparece en la nube
  cuando la ronda termina y ya se puede revelar: nadie la puede espiar mirando la base.
- Si el celular del control se reinicia, retoma la partida (jugadores y puntos incluidos).
- Debe haber **un solo control por sala**; la pantalla nada más lee.

## Seguridad y límites

- Las reglas de [`database.rules.json`](database.rules.json) sólo permiten leer y escribir en
  `salas/{CODIGO}/estado`. Cualquiera que sepa el código puede escribir ahí, así que para
  jugar en internet **usa un código poco obvio** (el botón 🎲 de la página de inicio saca uno de 5 caracteres).
- Los datos de `firebase-config.js` son públicos por diseño (viajan al navegador); lo que
  protege el proyecto son las reglas. Para este juego basta `databaseURL`: `apiKey` y `appId`
  quedaron vacíos porque no se usa login.
- El plan gratuito de Realtime Database (1 GB guardado, 10 GB/mes de transferencia) le queda
  enorme: cada partida mueve unos pocos kilobytes.
- Para borrar salas viejas: consola de Firebase → Realtime Database → nodo `salas` → eliminar.

## Si algo no conecta

| Lo que ves | Qué revisar |
| --- | --- |
| «Falta configurar Firebase…» | `databaseURL` sigue con `TU-PROYECTO` en `public/js/firebase-config.js` |
| «No responde la base de datos» | La Realtime Database no está creada, o la región de la URL no coincide (paso 1) |
| «Permission denied» en la consola del navegador | Faltan las reglas: `firebase deploy --only database` |
| La pantalla dice «red local» estando en internet | Se está sirviendo desde `node server.js`; en el hosting dirá «en línea» |
