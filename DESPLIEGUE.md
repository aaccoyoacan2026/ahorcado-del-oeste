# 🚀 Subirlo a internet

El juego funciona de dos maneras, con el mismo código:

| Modo | Cómo se sincroniza | Cuándo se usa |
| --- | --- | --- |
| **🏠 red local** | `node server.js` (SSE) | La compu y el celular en el mismo Wi‑Fi |
| **☁ en línea** | Firebase Realtime Database | Hosting estático (Firebase Hosting o GitHub Pages), desde cualquier red |

El propio juego detecta el modo: si la página responde `/api/info` está en local; si no, usa Firebase.
Se puede forzar con `?modo=local` o `?modo=nube` en la dirección.

---

## 1) Subirlo a GitHub

```bash
git init -b main
```

```bash
git add . && git commit -m "Ahorcado del Oeste"
```

Crea el repositorio en GitHub (con el sitio web o con `gh repo create`) y sube:

```bash
git remote add origin https://github.com/TU-USUARIO/ahorcado-del-oeste.git
```

```bash
git push -u origin main
```

> `.gitignore` ya deja fuera `node_modules`, logs, `.firebase/` y los `.zip`.

---

## 2) Crear el proyecto de Firebase

1. Entra a <https://console.firebase.google.com> → **Agregar proyecto** (plan Spark, gratis).
2. En el menú **Compilación → Realtime Database** → **Crear base de datos**
   · ubicación: la más cercana · empieza en **modo bloqueado** (las reglas se suben en el paso 4).
   ⚠ Tiene que ser **Realtime Database**, no Firestore.
3. En **⚙ Configuración del proyecto → Tus apps → Web (`</>`)** registra una app y copia el objeto `firebaseConfig`.
4. Pega esos valores en [`public/js/firebase-config.js`](public/js/firebase-config.js), reemplazando los `TU-PROYECTO`.
   El campo importante es **`databaseURL`**; si no aparece en el config, está en la pantalla de Realtime Database (algo como `https://mi-proyecto-default-rtdb.firebaseio.com`).
5. En [`.firebaserc`](.firebaserc) cambia `TU-PROYECTO` por el **ID de tu proyecto**.

---

## 3) Publicar en Firebase Hosting

Una sola vez, instala la herramienta y entra a tu cuenta:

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

Al terminar imprime la dirección, algo como `https://tu-proyecto.web.app`. Desde ahí:

- **Pantalla:** `https://tu-proyecto.web.app/pantalla.html?sala=MESA1`
- **Control:** `https://tu-proyecto.web.app/control.html?sala=MESA1`

---

## 4) Alternativa sin Firebase Hosting: GitHub Pages

El sitio es estático, así que también se puede servir desde GitHub Pages (la sincronización sigue siendo Firebase RTDB, ese paso no se puede saltar).

1. En el repositorio: **Settings → Pages → Source: GitHub Actions**.
2. Listo: el workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publica la carpeta `public/` en cada push a `main`.
3. Quedará en `https://TU-USUARIO.github.io/ahorcado-del-oeste/pantalla.html?sala=MESA1`.

---

## Cómo queda repartido el juego en línea

- El **control** es el dueño de la partida: aplica las reglas en el propio celular y publica en Firebase **sólo el estado público** (tablero con huecos, letras usadas, puntos, turnos).
- La **palabra secreta se queda guardada en el celular** (`localStorage`) y sólo aparece en la nube cuando la ronda termina y ya se puede revelar. Ningún jugador la puede espiar mirando la base de datos.
- Si el celular del control se reinicia, retoma la partida donde iba (jugadores y puntos incluidos).
- Debe haber **un solo control por sala**; la pantalla nada más lee.

## Seguridad y límites

- Las reglas de [`database.rules.json`](database.rules.json) sólo permiten leer y escribir en `salas/{CODIGO}/estado`. Cualquiera que sepa el código de la sala puede escribir ahí, así que para jugar en internet **usa un código poco obvio** (el botón 🎲 de la página de inicio genera uno de 5 caracteres).
- Los datos de `firebase-config.js` son públicos por diseño (van en el navegador); lo que protege el proyecto son las reglas.
- El plan gratuito de Realtime Database (1 GB guardado, 10 GB/mes de transferencia) le queda enorme a este juego: cada partida mueve unos pocos kilobytes.
- Para borrar salas viejas: consola de Firebase → Realtime Database → nodo `salas` → eliminar.
