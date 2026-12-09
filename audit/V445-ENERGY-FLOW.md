# V4.45 GOLD PREMIUM · ENERGY FLOW (experimental)

Base: V4.44, `4e94254cd9371b524a64735afae09be88d762cfd`. No publicar ni incorporar a main sin aprobación visual.

## Alcance
- Inicio: mismo trazado SVG, ajuste existente a bornes y mismos gráficos. El cable oscuro permanece en reposo, sin lecturas válidas recientes o al suspender la aplicación. La luz recorre el trazado con una estela de aproximadamente el 40 %, brillo creciente y cabeza corta y redondeada dentro del grosor del pulso. Cadencia según el tramo: 3 s en los cortos, 2,5 s en los medios y 2 s en los largos. La velocidad se conserva (88 % del recorrido en 3 s), por lo que queda un intervalo oscuro de aproximadamente 19 % incluso en los tramos largos.
- Verde: solar y carga general. Azul: IP22 y carga/consumo atribuibles solo a IP22 cuando los tres canales solares recientes confirman 0 W. Naranja: descarga. La batería conserva ambos recorridos y cambia de recorrido/sentido con el signo de su lectura. REDARC muestra su potencia medida, no un resto inferido por el balance.
- Solar: un tramo corto entre cada panel y su regulador refleja el valor reciente de ese regulador, sin mover los gráficos ni sus LED.
- Una animación SVG nativa por tramo activo, sin bucle JS por fotograma, observadores ni temporizadores nuevos en la aplicación. Se reutilizan las validaciones temporales y la cadencia existente de refresco. Con preferencia de movimiento reducido el pulso queda estático.
- Sin cambios en comunicación, validación temporal, almacenamiento, históricos, seguridad, credenciales, firmware, gráficos ni worker de servicio. Si más adelante se aprueba el despliegue, gestionar el cambio de caché en ese paso y verificar GitHub Pages.

- El grosor luminoso se adapta al formato y permanece dentro del grosor del cable existente. En móvil vertical se refuerza el trazo; en los tramos más finos se conserva su escala para evitar que la luz sobresalga. No cambia la cadencia ni la geometría.

## Demostración
Generar un HTML autocontenido con `python audit/make-energy-demo-v445.py /tmp/V4.45-ENERGY-FLOW.html`. Abrir en un navegador y usar el selector «Demo» en la esquina superior derecha. Solo Inicio y Solar están habilitados. La política del HTML bloquea conexiones y workers; los datos y el almacenamiento de la demostración son simulados y efímeros. No pide ni lee credenciales reales.

## Comprobaciones
- El refinamiento visual se verifica con muestras de píxeles: longitud, intensidad creciente, los tres tonos, flujo inverso y ciclos de 3, 2,5 y 2 segundos con separación oscura.
- Regresión específica en perfiles iPhone, iPad y ordenador (vertical y horizontal): geometría y gráficos frente a V4.44, pulsos verde/azul/naranja, reposo, lecturas guardadas/caducadas, ocultación, movimiento reducido, orientación y anclaje.
- Chromium: comparadas además las seis vistas que no cambian en los seis formatos. Pruebas de reloj MQTT, reconexión de lectura, LED, caché y fin de año con MQTT.js y broker local; confirmaciones estrictas de Truma y rollover solar también comprobados. El broker de pruebas no tiene acceso a los equipos.
- La grabación muestra los cambios de escenario en el HTML interactivo real. Pendiente: aprobación visual y prueba física en los dispositivos de Pedro. No se ha medido consumo o fluidez en equipos físicos.

## Ajuste de color tras la prueba en iPhone
- Con IP22 a 9,31 W y sin producción solar, el impulso recibía correctamente el tono azul. El núcleo CSS `#caedff` era casi blanco; el color más saturado se limitaba al halo, poco visible sobre un trazo fino.
- Los núcleos verde, azul y naranja usan tonos saturados. Se conservan el halo, máscara, forma, degradado, trayectoria, grosor, cadencia y condición de actividad. No se toca la lógica de potencia ni comunicación.
- Comprobación reproducible: caso de 9,31 W en Inicio, verificación de Inicio/Solar en seis formatos emulados y prueba de píxeles para los tres colores. La corrección no se despliega desde esta rama.
