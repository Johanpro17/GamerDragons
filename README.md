# 🐉 Dragón de Fuego

Juego de vuelo arcade y aventura de dragones hecho con HTML5 Canvas puro. Sin frameworks ni dependencias: el arte, las animaciones y el sonido se generan por código.

![Captura del juego](captura.png)

## Cómo jugar

1. Arranca **Apache** en XAMPP.
2. Abre `http://localhost/Johan/JuegoDragon/`.
3. Pulsa **JUGAR**.

No hace falta base de datos ni PHP: son archivos estáticos.

## Publicar en GitHub Pages

El workflow [deploy-pages.yml](./.github/workflows/deploy-pages.yml) publica el sitio al subir cambios a `main`. La primera vez, en GitHub abre **Settings → Pages** y selecciona **GitHub Actions** como fuente de publicación. Cuando termine la acción, el juego estará en `https://johanpro17.github.io/GamerDragons/`.

## Controles

| Acción | Teclado | Ratón / táctil |
| --- | --- | --- |
| Aletear | `Espacio`, `W` o `↑` | Clic / toque en la pantalla, botón **ALETEAR** |
| Escupir fuego | `X`, `Z`, `K` o `J` | Botón **FUEGO** |
| Pausa | `P` o `Esc` | Botón `II` |
| Silenciar | `M` | Botón `♪` |

## Modo aventura

Entra en **AVENTURA** para cuidar a Chimuelo y a la Furia Luminosa, mejorar su vínculo y salir a explorar. Alimenta, acaricia, entrena y descansa en el santuario; cada dragón guarda sus propios atributos y progreso en el navegador.

En el acantilado te acompañan **Hipo** y **Astrid**: pulsalos para hablar con ellos y, cada cierto tiempo, te regalan **2 peces** (aparece un pececito dorado flotando cuando el regalo está listo). Los mismos personajes te esperan en el **Mundo 3D** con sus características.

- **Vuelo de exploración**: recorre una travesía de 9 km a través de los Acantilados del Alba, las Islas Esmeralda, los Volcanes de Cristal y el Reino de las Auroras. El paisaje, el cielo y el mar cambian suavemente entre regiones.
- **Vuelo y obstáculos**: pulsa `Espacio`, `W` o `↑` para aletear. Recoge peces y cruza aros para conseguir recompensas; esquiva rocas. También puedes pulsar el botón **ALETEAR** o tocar el lienzo.
- **Progreso**: cada vuelo consume energía y fortalece el vínculo. El HUD indica la región, el avance, la distancia, los peces y los impactos recibidos.
- **Animación y renderizado**: la aventura se dibuja en Canvas 2D a resolución doble y usa capas con paralaje, iluminación y perspectiva para dar profundidad sin dependencias externas.

## Mundo 3D: bot, cooperativo y salas online

Selecciona **MUNDO 3D COOPERATIVO** y elige una modalidad:

- Antes de empezar, elige el aspecto de cada jugador: Chimuelo (negro, ojos verdes y aleta roja) o Furia Luminosa (blanca, ojos cian y brillo rosado). En modo bot, el compañero usa automáticamente el dragón opuesto; en salas online, quien crea elige el jugador 1 y quien se une el jugador 2.
- Los dragones tienen cuerpo anatómico de dragón: torso con pecho y caderas, cuello largo, hocico con mandíbula y dientes, ojos brillantes, cuernos, orejas, espinas en el lomo, cola larga con aleta y cuatro patas. Las alas tienen brazo, antebrazo, garra y cuatro dedos que sostienen la membrana; aletean de verdad al caminar y al volar.
- **1 jugador + bot**: explora con un compañero que sigue al jugador 1.
- **2 jugadores en el mismo dispositivo**: compartan el teclado o conecten dos mandos.
- **Sala online**: el jugador 1 crea la sala y comparte el código de seis dígitos; el jugador 2 lo escribe para unirse desde otro dispositivo.
- **Voz en directo**: en las salas online, ambos jugadores obtienen un botón **VOZ** en la cabecera para hablar por micrófono mientras juegan. Si el permiso se deniega o no hay micrófono, el botón muestra **SIN MICRÓFONO** y el juego sigue funcionando sin cortes; pulsa el botón para silenciar (**MICRÓFONO OFF**) o reactivar el micrófono.

El mundo de bloques se genera al avanzar. Bandadas de aves de colores aletean sobre los árboles y pequeños animales recorren las praderas; la fauna cambia de aspecto según la región y desaparece al alejarse para mantener el rendimiento. Se puede caminar, saltar y mantener pulsado el control de vuelo para elevarse, con un **tocho de vuelo de 14 unidades sobre el terreno** para que los dragones no alejen demasiado del mundo (en montañas el límite sube con la ladera). La cámara se aleja para que ambos dragones sigan visibles y el mundo no tiene un límite de recorrido.

Junto al punto de aparición esperan **Hipo** y **Astrid** como personajes voxel con sus rasgos: el pelo despeinado, el arnés y la pierna protésica de él; la trenza, el pelaje y el hacha de ella. Al acercarte a menos de 4 unidades aparece la indicación **PULSA E · HABLAR CON …**; pulsa `E` o toca el personaje para conversar. Si el regalo está listo recibes **2 peces** para la aventura, con el mismo enfriamiento de 60 segundos que en el santuario.

Al salir del vestíbulo, **Hipo monta a Chimuelo** y **Astrid monta a Furia Luminosa**. Los jinetes van sentados sobre el lomo, giran con el dragón y se sujetan durante el vuelo; para hablar con ellos hay que estar en el suelo y casi quieto. En el vestíbulo siguen de pie para elegir dragón y comenzar la partida.

| Jugador | Moverse | Saltar | Volar |
| --- | --- | --- | --- |
| 1 | `W`, `A`, `S`, `D` | `Espacio` | Mantén `F` |
| 2 | `↑`, `←`, `↓`, `→` | `Enter` | Mantén `R` |

En pantallas táctiles, cada jugador tiene un pad direccional y botones separados para **SALTAR** y mantener **VOLAR**; las teclas se muestran en una leyenda aparte en escritorio para no cubrir la escena ni los controles móviles. También se admiten dos gamepads. El movimiento es relativo a la cámara: cada dragón puede desplazarse en cualquier dirección, y arrastrar el ratón o el dedo sobre el mundo permite orbitar la vista 360° alrededor de los jugadores. Usa `Esc` para volver al menú.

El renderer 3D usa Three.js 0.149.0 y las salas cargan PeerJS 1.5.4 desde jsDelivr cuando se solicitan. La conexión de salas usa PeerJS Cloud para señalización y WebRTC para enlazar los navegadores; la voz viaja por esa misma conexión WebRTC, sin servidores de audio externos. Por ello, el modo online necesita Internet y depende de un servicio externo. GitHub Pages aloja los archivos estáticos del juego, pero no ejecuta el servicio de señalización. No se guardan cuentas ni perfiles en un backend.

## Campaña 3D: 100 niveles

En el vestíbulo del mundo 3D pulsa **MODO CAMPAÑA · 100 NIVELES** (o `M` durante la partida) para abrir el **mapa guía**.

- **Mapa del archipiélago**: 100 lugares repartidos en 10 regiones, unidos por un camino en espiral. Los niveles completados se ven en dorado, los disponibles en verde y los bloqueados en gris. Toca un nivel para ver su región, tipo, recompensa y estado; pulsa **JUGAR NIVEL** para viajar hasta él.
- **Dos tipos de misión**: cada nivel propone **derrotar a un jefe** (los niveles 5, 10, 15… de cada región) o **rescatar a las ovejas** de los vikingos (el resto). Los jefes tienen vida propia, persiguen al dragón y lo empujan; las ovejas se rescatan acercándose a ellas.
- **Combate con fuego**: pulsa `Q` (jugador 1) o `X` (jugador 2), o el botón **FUEGO**. La llamarada sale hacia delante del dragón y daña al jefe si está cerca y de frente. Los jefes cayeron al llegar a 0 de vida.
- **Guía en pantalla**: el HUD muestra nivel, región, objetivo, barra de progreso y una flecha que apunta al jefe u oveja más cercana con la distancia en metros. Un marcador dorado flota sobre el objetivo.
- **Progreso guardado**: al completar un nivel se desbloquea el siguiente y ganas peces para la aventura (recompensa completa la primera vez y 1 pez al repetir). Todo se guarda en `localStorage` con la clave `dragon.campaign.v1`.
- **Campaña en local**: se juega en **1 jugador + bot** o **2 jugadores en el mismo dispositivo**; en salas online el mapa se puede consultar, pero la campaña queda desactivada para no desincronizar la partida.

## Mecánicas

- **Vuelo**: la gravedad tira del dragón; cada aleteo le da un impulso. El techo no hace daño, el suelo sí.
- **Corazones**: empiezas con 3. Un golpe cuesta un corazón y te da 1,6 s de invulnerabilidad. Las gemas de vida (`+VIDA`) recuperan uno.
- **Furia**: barra naranja de la parte superior. Cada bola de fuego cuesta 26 puntos y se regenera con el tiempo. También la recargan las gemas.
- **Gemas**: dan puntos según el combo (`x1` a `x5`). El combo sube con cada gema o murciélago quemado y se pierde al recibir daño o tras 3,2 s sin recoger nada.
- **Enemigos**: murciélagos que ondulan; se pueden quemar con fuego (+25 puntos).
- **Zonas**: cada 420 m cambia el escenario y la paleta (Valle de Brasa → Cañón de Ceniza → Cráter del Dragón → Aurora Helada).
- **Récord**: se guarda en `localStorage` y se muestra en el título y en el pie.

## Estructura

```
JuegoDragon/
├── index.html   Estructura, HUD de pantallas y controles
├── style.css    Marco arcade, scanlines, tipografías y diseño responsive
├── game.js      Motor completo (estado, física, arte, audio, entrada)
├── adventure.js Santuario, progresión de dragones y misiones de exploración
├── world3d.js   Mundo 3D procedural, jinetes, campaña de 100 niveles, bot, salas online y controles
└── README.md
```

### game.js de un vistazo

- `CFG`: gravedad, impulso de aleteo, velocidades, coste del fuego, tamaño de zona.
- `ZONES`: paletas de cada escenario.
- `sfx`: sintetizador WebAudio (osciladores + ruido, sin archivos de audio).
- `update()` / `render()`: lógica y dibujo; el canvas interno es **480 × 270** y se escala con nearest-neighbor.
- `drawDragon()`: dragón dibujado con elipses, curvas y polígonos (alas animadas).
- `window.dragonGame`: gancho de depuración para probar desde la consola (`dragonGame.startGame()`, `dragonGame.update(1/60)`, `dragonGame.render()`).

## Ajustar dificultad

Todo está en `CFG` (arriba de `game.js`):

```js
const CFG = {
  gravity: 760,      // más gravedad = caída más rápida
  flap: -228,        // impulso del aleteo (más negativo = más alto)
  scrollStart: 84,   // velocidad inicial del mundo
  scrollMax: 214,    // velocidad máxima
  fireCost: 26,      // coste de cada bola de fuego
  fireRegen: 15,     // furia recuperada por segundo
  invuln: 1.6,       // segundos de invulnerabilidad tras un golpe
  zoneLength: 420,   // metros por zona
  maxHearts: 3
};
```

Los tamaños de hueco y los intervalos de aparición se calculan en `spawnGate()` y `updateSpawning()` según la distancia recorrida.

## Compatibilidad

Probado en Chrome/Edge modernos. Usa APIs estándar (`Canvas 2D`, `WebAudio`, `localStorage`, container queries de CSS). En móvil aparecen botones táctiles automáticamente.
