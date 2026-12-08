# AUTOCARAVANA BY SPITY GOLD PREMIUM · V4.00 RC1

La candidata vive en `audit-v396-css`. No se despliega sobre la web pública. La referencia es la V3.99 aprobada (`3a9cd82630f1ceb6e0898dcda78f3b621ad33531`), preservada en `backup-v399-aprobada`.

## Probar la presentación sin conectar la autocaravana

1. Descargar el ZIP de la rama y descomprimirlo en el ordenador.
2. En Windows, abrir `PROBAR-RC1.cmd` (usa el Python del ordenador). En macOS/Linux, ejecutar `python3 audit/probar.py --red-local` desde la carpeta descomprimida.
3. En el iPhone/iPad conectado a la misma Wi‑Fi, abrir en Safari la dirección que aparece como «iPhone/iPad». Debe decir **V4.00 RC1** en la cabecera. Para salir, cerrar la ventana del servidor. No abrir el puerto al exterior.

La vista de prueba bloquea el acceso a MQTT, Flespi y los servicios de mandos. No introducir tokens. Las pruebas con la autocaravana real requieren una vista HTTPS aislada y autorizada; no abrir una candidata dentro del sitio estable, que comparte almacenamiento y caché por origen.

Primera prueba: abrir **Inicio**, esperar varios segundos, girar y volver. Los cables deben continuar en los terminales y el busbar no debe cambiar de tamaño al esperar. Hacer lo mismo con **Solar**, **Truma**, **Aire** y **Ajustes**. Revisar también Batería, Histórico y Domótica.

## Qué cambió

- Se inventariaron los 315 bloques CSS de partida. Se quitaron 44 reglas repetidas, se corrigió el bloque de la cascada mal cerrado y se agruparon hojas vecinas conservando el orden. La candidata queda con 174 bloques y cero avisos sintácticos del auditor. El mapa de origen es `mapa-css-v399.csv`. No se borraron las variantes de cascada que podían ser ajustes intencionados por formato.
- Solar horizontal arranca con su cuadrícula CSS, sin un observador que restaure y vuelva a aplicar estilos en línea a cada reconstrucción. Se mantienen los ajustes por formato; en Inicio se restaura el recorrido original al volver a vertical.
- Quitado el retraso de 250 ms de Inicio en iPad horizontal y retirado el observador antiguo de variables que no usaba el logotipo. Aire conserva su escala de entrada y no la recalcula a cada mensaje.
- Ajustes de reconexión: volver del segundo plano no deja Truma bloqueada por el filtro de eventos; BroadLink deja de mostrar un estado activo no confirmado tras perder señal. Tuya vuelve a comprobar el portón al cambiar su clave. No se envían mandos en ninguna prueba.
- Los totales solares usan una caché que se invalida con nuevas lecturas, cambios de día y cambios de almacenamiento. Sin cambios en la semántica de los acumulados de la V3.99.
- No se alteró ningún archivo gráfico. Los activos con referencias dinámicas y la entrada independiente `smart-display.html` se conservaron; esta última es una ruta del service worker.

## Verificación y límites

- Chromium: matriz de 8 pantallas por 6 formatos, 48 comparaciones de geometrías, estilos e imágenes contra V3.99. Los formatos son iPhone, iPad y ordenador, vertical y horizontal. En los seis se comprobó el busbar/cables tras una actualización de batería, y girar y volver a girar en Inicio, Solar, Truma, Ajustes y Aire. Estas son pruebas de navegador emulado, no aparatos físicos.
- Código real con dobles de prueba: filtros de mensajes retenidos, reconexión MQTT, confirmaciones de Truma/BroadLink, recuperación de Tuya/eWeLink y datos Victron/Redarc/IP22. Se probó la lógica solar en medianoche de Madrid de invierno/verano, ceros, períodos, almacenamiento, caché e invalidación. Se verificó el retorno de navegación en caché a red con un service worker simulado.
- En WebKit emulado pasaron las ocho pantallas estáticas y la telemetría de iPhone vertical. La matriz adicional completa no quedó aprobada: la simulación del giro no fue consistente y se observó una diferencia de anchura de Solar horizontal respecto a la referencia en ese motor. Priorizar iPhone/iPad horizontal en Safari físico. No se contabiliza como aprobada.
- No se ha comprobado el broker real, la cuenta Flespi, sus ACL, los Workers ni ningún aparato físico. Red y mandos bloqueados durante las pruebas. No se hizo una medición de memoria de larga duración.
- Dos límites de históricos siguen abiertos: un navegador nuevo reconstruye MES/AÑO desde lo que tiene guardado y no adopta los totales del M5Stack. Un mensaje atrasado sin marca de retención ni fecha de origen puede contarse en el día nuevo. Confirmar los totales contra el M5Stack y validar un cruce real de medianoche antes de publicar.

Para repetir desde la raíz de la candidata: `node audit/tests/offline.cjs`. Para la comparación visual, con Playwright instalado: `node audit/tests/layout.cjs RUTA_COPIA_V399 RUTA_CANDIDATA -`. Las solicitudes se interceptan para cargar solo los archivos de esas dos carpetas. La carpeta `referencias-v399/` separa las referencias geométricas por pantalla y formato.
