/* ================================================================
   CONFIGURACIÓN DE FIREBASE  —  proyecto: ahorcados-77934
   ----------------------------------------------------------------
   El juego sólo usa Realtime Database, y para eso lo único
   indispensable es `databaseURL`.

   ⚠ ANTES DE JUGAR EN LÍNEA hay que crear la base:
      consola de Firebase → Compilación → Realtime Database → Crear
      (tiene que ser Realtime Database, NO Firestore)

   Si la creas en una región distinta de us-central1, copia la URL que
   te muestre la consola y pégala en `databaseURL`. Se ve así:
      us-central1  → https://ahorcados-77934-default-rtdb.firebaseio.com
      otra región  → https://ahorcados-77934-default-rtdb.<region>.firebasedatabase.app

   `apiKey` y `appId` son opcionales para este juego (sólo harían falta
   si algún día se agrega login). Puedes pegar los tuyos desde
   ⚙ Configuración del proyecto → Tus apps → Web, y así queda completo.

   Estos datos son públicos por diseño (viajan al navegador); lo que
   protege la sala son las reglas de database.rules.json y usar un
   código de sala poco obvio.

   Al jugar en la red local con `node server.js` este archivo se ignora.
   ================================================================ */

window.CONFIG_FIREBASE = {
  databaseURL: 'https://ahorcados-77934-default-rtdb.firebaseio.com',
  projectId: 'ahorcados-77934',
  authDomain: 'ahorcados-77934.firebaseapp.com',
  storageBucket: 'ahorcados-77934.appspot.com',

  // Opcionales — pégalos desde la consola si los quieres completos:
  apiKey: '',
  messagingSenderId: '',
  appId: '',
};
