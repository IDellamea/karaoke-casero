# Karaoke casero

Una web para hacer karaoke en casa. Junta los videos con letra de los canales de YouTube que elijas y los reproduce en una sola página, pensada para verse en la tele.

## Qué hace

- **Catálogo** con lo más visto, tendencias, recién subidos, favoritos y buscador. Si un tema no está en tus canales, lo busca en todo YouTube.
- **Fila de temas** con el nombre de quien canta. Los temas arrancan solos, uno detrás del otro.
- **Bajar la voz** del cantante mientras suena el tema, para que se escuche más el micrófono.
- **Canales a tu gusto**: los agregás y quitás desde la misma web.

## Cómo usarlo

Necesitás [Node.js](https://nodejs.org) 18 o más nuevo, Chrome o Edge, e internet. No hay que instalar dependencias.

1. Descargá el proyecto (botón **Code**, **Download ZIP**) y descomprimilo.
2. En Windows, hacé doble clic en `Abrir karaoke.bat`. En Mac o Linux, corré `npm start` en la carpeta.
3. Dejá esa ventana abierta mientras lo uses.

La primera vez trae la lista de temas, y eso tarda unos segundos. Después se abre en http://localhost:4870.

## Conectarlo a la tele y al parlante

- Notebook a la tele por HDMI.
- Salida de auriculares de la notebook a la entrada AUX del parlante.
- Micrófono directo al parlante.

En Windows, elegí los auriculares como salida de sonido: con el HDMI conectado, suele mandarlo a la tele.

## Bajar la voz

1. Con un tema sonando, tocá **Bajar la voz** y después **Activar**.
2. Elegí la pestaña **Karaoke** y dejá activado compartir el audio.
3. Volvé al karaoke sin cerrar la ventanita y ajustá **Cantante**.

Atenúa lo que suena igual en los dos parlantes, que casi siempre es la voz principal, y deja los graves como están. La voz baja, pero no desaparece, y el resultado cambia según la grabación. En temas mono baja todo parejo. El sonido se procesa en tu compu y no se envía a ningún lado.

## Atajos

| Tecla | Acción |
| --- | --- |
| Espacio | Pausar o seguir |
| F | Pantalla completa |
| N | Siguiente tema |
| / | Buscar |

## Sobre YouTube

El proyecto no descarga ni incluye videos ni música: guarda una lista con título, duración y enlace, y cada tema se ve con el reproductor oficial de YouTube. Los videos son de sus autores. No está afiliado a YouTube ni a los canales.

La lista se lee de las páginas públicas de YouTube, sin una API oficial, así que puede dejar de funcionar si YouTube las cambia.

## Licencia

[MIT](LICENSE)
