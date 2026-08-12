/* ================================================================
   CONFIGURACIÓN DE FIREBASE (sólo se usa al jugar por internet)
   ----------------------------------------------------------------
   Pega aquí los datos de tu proyecto:
   consola de Firebase → ⚙ Configuración del proyecto → Tus apps → Web
   y activa Realtime Database (no Firestore).

   Mientras diga "TU-PROYECTO", el juego avisa que falta configurarlo.
   Estos datos son públicos por diseño; lo que protege la sala son las
   reglas de database.rules.json y usar un código de sala poco obvio.

   Al jugar en la red local con `node server.js` este archivo se ignora.
   ================================================================ */

window.CONFIG_FIREBASE = {
  apiKey: 'TU-API-KEY',
  authDomain: 'TU-PROYECTO.firebaseapp.com',
  databaseURL: 'https://TU-PROYECTO-default-rtdb.firebaseio.com',
  projectId: 'TU-PROYECTO',
  storageBucket: 'TU-PROYECTO.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000000000',
};
