# 🤠 Ahorcado del Oeste

Juego de Ahorcado para **4 o 5 jugadores** con dos pantallas:

- **📱 Control (celular):** quien asigna la palabra, marca las letras, lleva turnos y puntos.
- **📺 Pantalla (TV / proyector):** emite el juego con la escena del oeste, el muñeco, el tablero y el marcador. Se actualiza sola, en tiempo real.

Funciona de dos maneras con el mismo código, y elige sola la que corresponde:

| Modo | Sincronización | Para qué |
| --- | --- | --- |
| **🏠 red local** | servidor Node incluido (`node server.js`) | jugar en casa, sin internet |
| **☁ en línea** | Firebase Realtime Database | jugar desde una URL, cada quien en su red |

Para publicarlo en internet (GitHub + Firebase, paso a paso): **[DESPLIEGUE.md](DESPLIEGUE.md)**.
Ya publicado queda en `https://ahorcados-77934.web.app/pantalla.html?sala=MESA1` (pantalla) y
`https://ahorcados-77934.web.app/control.html?sala=MESA1` (control).

## Cómo iniciarlo en la red local

1. Doble clic en **`INICIAR.bat`** (o en una terminal: `node server.js 3500`).
2. En la computadora conectada a la TV abre la **pantalla**:
   `http://localhost:3500/pantalla.html?sala=MESA1`
   (tecla **F** para pantalla completa, **S** para el sonido)
3. En el celular —conectado al **mismo Wi‑Fi**— abre el **control** con la dirección que el servidor imprime en la consola, por ejemplo:
   `http://192.168.x.x:3500/control.html?sala=MESA1`
4. Ambos deben usar el **mismo código de sala** (`MESA1` por omisión). Puedes tener varias mesas al mismo tiempo con códigos distintos.

No requiere instalar nada: sólo Node.js, cero dependencias.

## Cómo se juega

1. En **👥 Jugadores** agrega a los 4 o 5 participantes (hay atajos con nombres sugeridos).
2. En **✍️ Palabra** escribe la palabra o frase —o usa **🎲 al azar** del banco de palabras—, ponle categoría y pista, elige cuántos errores se permiten y toca **🚀 Mandar a la pantalla**.
   El campo se puede **ocultar (🙈)** para que nadie lo vea de reojo.
3. En **🎮 Juego** toca la letra que dijo el jugador en turno. El servidor decide si es acierto o error, así que no hay forma de equivocarse al marcar.
4. Cada error hace aparecer una parte del muñeco, siempre en este orden:
   **1)** cabeza con sombrero · **2)** torso · **3)** mano derecha · **4)** mano izquierda · **5)** pie derecho · **6)** pie izquierdo.
5. Al sexto error la pantalla anuncia **AHORCADO**; si se completa la palabra, **GANADOR**.

### Puntos

| Situación | Puntos |
| --- | --- |
| Letra correcta | **+10** por cada vez que aparece |
| Cerrar la palabra letra a letra | **+50** |
| Arriesgar la palabra completa y acertar | **+100** |
| Arriesgar y fallar | cuesta **una vida** (y una parte del muñeco) |

Por omisión, **acertar conserva el turno** y **fallar lo pasa** al siguiente jugador. Se puede cambiar en **⚙️ Más**.
El botón **↩ Deshacer** revierte la última acción (útil cuando alguien marca de más), y **✏️ / ➕➖** permiten corregir nombres y puntos a mano.

## Detalles de la mesa

- Las letras de una misma palabra **nunca se parten en dos renglones**: el tablero calcula el tamaño de ficha para que cada palabra entre completa, y sólo salta de renglón entre palabra y palabra.
- Acentos: escribir `CAFÉ` se adivina con la letra **E**, y en pantalla aparece **É**. La **Ñ** es una letra aparte.
- Frases de varias palabras, con hasta 90 caracteres.
- La palabra secreta **nunca** se envía a la pantalla hasta que termina la ronda.

## Estructura

```
server.js                    servidor de red local (estático + salas + SSE), cero dependencias
public/index.html            inicio: elegir pantalla o control
public/pantalla.html         pantalla de proyección (escena, muñeco, tablero, marcador)
public/control.html          control para el celular
public/palabras.json         banco de palabras por categoría
public/js/motor.js           reglas del juego — se usan igual en Node y en el navegador
public/js/red.js             transporte: servidor local (SSE) o Firebase (nube)
public/js/firebase-config.js datos del proyecto de Firebase (para jugar en línea)
public/js/pantalla.js        render de la pantalla + efectos
public/js/control.js         lógica del control
public/css/                  estilos (comun / pantalla / control)
public/assets/               imagen de referencia
firebase.json                Firebase Hosting + reglas de la base
database.rules.json          reglas de Realtime Database
.github/workflows/pages.yml  publicación alterna en GitHub Pages
```

El motor del juego está en un solo archivo ([public/js/motor.js](public/js/motor.js)) que corre tanto en el
servidor local como en el celular cuando se juega en línea, así que las reglas nunca se
desincronizan entre los dos modos.

## Cambiar el puerto

`node server.js 4000` — el puerto por omisión es **3500**.
