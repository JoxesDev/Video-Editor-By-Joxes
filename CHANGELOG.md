# Changelog

Todos los cambios importantes de este proyecto se registran aquí.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [versionado semántico](https://semver.org/lang/es/). Mientras el proyecto está en alpha, las versiones llevan el sufijo `-alpha.N` (ver "Etapas" en el README):

- **MAJOR** (1.0.0): cambios que rompen proyectos guardados o la forma de usar el editor.
- **MINOR** (0.2.0): funcionalidades nuevas.
- **PATCH** (0.2.1): correcciones de errores.

## [Sin publicar]

## [1.3.0-alpha.4] - 2026-12-24

### Agregado
- **Chroma key en las capas de video e imagen**: quita la pantalla verde, la azul o cualquier otro color, y se ve lo que hay debajo. Al activarlo busca solo el color del fondo.
- **Cuentagotas**: «Elegir color del video» muestra el cuadro original en grande; se toca o se arrastra, con una lupa que muestra el color exacto. También hay colores listos y un selector de color libre.
- Ajustes de **Tolerancia**, **Suavizar** (el borde) y **Reflejo** (quita el tinte del fondo que queda en los bordes).

### Cambiado
- Al exportar en 1080p, las capas con filtro o chroma key se procesan a mayor resolución y se ven más nítidas.

## [1.3.0-alpha.3] - 2026-12-24

### Agregado
- **Conservar el tono en los videos**: al cambiar la velocidad de un clip o de una capa de video, las voces y la música mantienen su tono. Viene activado, también en los proyectos ya guardados; se apaga en Velocidad → «Conservar el tono».
- «Extraer audio», «Pasar a capa» y «Pasar al video principal» respetan esa elección.

## [1.3.0-alpha.2] - 2026-12-24

### Agregado
- **Velocidad en la pista de audio**: de 0.25x a 4x, con botones o un valor exacto. El tono se conserva; con «Conservar el tono» apagado, sube o baja con la velocidad.
- **Tono**: hasta 12 semitonos (una octava) más agudo o más grave, sin cambiar la duración.
- **Ecualizador** de 5 bandas (±12 dB) con 8 ajustes ya hechos: Más graves, Más agudos, Voz clara, Cálido, Fiesta, Pódcast, De fondo y Normal.
- **16 efectos de voz** con intensidad: Ardilla, Aguda, Grave, Monstruo, Robot, Alienígena, Temblorosa, Coro, Eco, Sala, Catedral, Teléfono, Megáfono, Radio antigua, Bajo el agua y 8 bits.
- Al elegir un efecto de voz o un ajuste del ecualizador suena una muestra, y cada ajuste tiene el botón «Escuchar».
- La línea de tiempo muestra la velocidad y el efecto de voz de cada audio.

### Cambiado
- El audio seleccionado muestra sus funciones en lista, igual que los clips y las capas.
- Al ajustar un audio mientras se reproduce, el video ya no se reinicia: solo cambia el sonido.
- «Extraer audio» también funciona con clips acelerados o en cámara lenta.

## [1.3.0-alpha.1] - 2026-12-24

### Cambiado
- **Interfaz más grande en el celular**: textos, iconos, botones, capas y manijas de recorte aumentan de tamaño en el editor, las hojas laterales y Mis proyectos.
- **El panel derecho ocupa todo el alto de la pantalla**: con una capa seleccionada se ven cuatro funciones en vez de dos, con su valor, y los botones Dividir, Duplicar y Eliminar muestran su nombre. La línea de tiempo queda a su izquierda.
- Reproducir y Exportar están siempre juntos arriba a la derecha.
- La vista previa es un poco más alta, y las hojas de ajuste ya no tapan el video.
- iPhone: se aprovecha el espacio del lado que no tiene la muesca y parte de la franja de abajo.
- La línea de tiempo crece cuando hay varias filas de capas o audio, para que el video principal no quede aplastado.

### Corregido
- Celular: el botón ✓ para cerrar la selección también aparece con un audio seleccionado.

## [1.3.0-alpha.0] - 2026-12-24

### Agregado
- **Dividir capas**: videos, imágenes, textos y efectos se cortan en el cursor con el botón «Dividir», igual que los clips. La animación de entrada queda en la primera parte y la de salida en la segunda.
- **Velocidad en las capas de video**: de 0.25x a 4x, igual que en los clips. La capa se acorta o se alarga, su sonido la acompaña y la línea de tiempo muestra la velocidad.
- **Pasar al video principal**: una capa de video o imagen pasa a ser un clip, en el corte más cercano a donde estaba. Conserva su recorte, velocidad, volumen y filtro; la posición, la animación, la opacidad y la combinación solo existen en las capas.
- **Pasar a capa**: un clip sale del video principal y queda como capa en el mismo momento y con el mismo tamaño, debajo de las demás capas.

### Cambiado
- Computador: Ctrl+B, el botón «Dividir» y Editar → Dividir cortan lo que esté seleccionado (capa, audio o clip). Antes, con una capa seleccionada se cortaba el clip de abajo.

## [1.2.0-beta.1] - 2026-12-24

Tercera beta. Reúne todo lo hecho en las versiones alpha 1.2.0-alpha.0 a 1.2.0-alpha.8:

- **Mis proyectos:** al abrir la app aparece la lista de tus proyectos, con miniatura, duración, fecha y espacio que ocupan. Puedes crear, abrir, renombrar, duplicar y borrar.
- **Guardado automático y puntos guardados:** todo se guarda solo en tu dispositivo, sin subir nada a internet. El botón Guardar crea además un punto guardado, y puedes volver a cualquiera de los últimos 10.
- **Archivo .proyect:** exporta un proyecto para respaldarlo o abrirlo en otro equipo. «Completo» lleva los videos dentro; «Ligero» lleva solo la edición y al abrirlo pide buscar los archivos.
- **Relaciones de aspecto:** 7 formatos: 16:9, 9:16 (TikTok, Reels, Shorts), 1:1, 4:5, 3:4, 4:3 y 21:9. Se exporta en el formato elegido.
- **Configuración del proyecto:** el formato y el ajuste del video en un solo lugar. «Ajustar» muestra el video completo con bandas y «Llenar» lo recorta para ocupar toda la pantalla.
- **Imágenes y fondos en el video principal:** ahora son un clip más: se alargan todo lo que quieras, se dividen y llevan filtros y transiciones. Al importar o tocar una imagen se agrega ahí; para ponerla encima del video, usa «Capa».
- **Fondos ya hechos:** 45 fondos (16 colores, 14 degradados y 15 diseños) que funcionan sin internet. En el celular, Medios → Fondos los agrega al video principal y «Capa» → Fondos los pone como capa. En el computador se elige el destino en la pestaña Fondos.
- **Interfaz:** en el celular, el botón de pantalla completa pasa a Ajustes para dejar lugar a Mis proyectos y Guardar. En el computador, el menú Archivo suma Mis proyectos, Guardar (Ctrl+S) y el formato.
- **Subtítulos y textos:** los subtítulos automáticos se parten en varias líneas cuando no caben, y los textos mantienen un tamaño razonable en vertical.
- **Correcciones:** en iPhone, la app instalada ya no queda cortada con una franja vacía abajo al abrirla en horizontal; los videos verticales se ven más nítidos en pausa y se sugieren en 1080p al exportar.

Pendiente para próximas versiones: quitar el fondo y plantillas.

## [1.2.0-alpha.8] - 2026-12-24

### Agregado
- Celular: al tocar «Capa» aparece también **Fondos**. El fondo que elijas entra directo como capa en el cursor y llena la pantalla.

### Cambiado
- Celular: en Medios → Fondos ya no hay que elegir el destino; desde ahí siempre van al video principal. En el computador el selector «Video principal / Capa» sigue igual.

## [1.2.0-alpha.7] - 2026-12-24

### Agregado
- **Imágenes y fondos en el video principal**: ahora son un clip más de la pista principal. Duran 3 segundos y se alargan todo lo que quieras desde los bordes; se pueden dividir, mover, duplicar, ponerles filtro y transiciones con otros clips.
- En Fondos se elige dónde agregarlo: «Video principal» o «Capa».
- En Mis medios, las imágenes también tienen su botón «Capa», igual que los videos.
- Si el proyecto solo tiene capas o audio, la línea de tiempo muestra la pista «Video principal» vacía debajo, para distinguirla de las capas.

### Cambiado
- Importar una imagen, tocarla en Mis medios o elegir un fondo la agrega al video principal. Antes siempre quedaba como capa. Para ponerla encima del video, usa «Capa».
- El botón «+» del celular también acepta fotos.

## [1.2.0-alpha.6] - 2026-12-23

### Corregido
- Configuración del proyecto en iPhone: las miniaturas de «Ajustar» y «Llenar» se salían de sus tarjetas y tapaban el texto. Ahora la miniatura va arriba y el nombre abajo, el título cabe en una línea y todo entra sin deslizar aunque la zona de la cámara le quite ancho al panel.

## [1.2.0-alpha.5] - 2026-12-23

### Corregido
- iPhone con la app instalada: al abrirla en horizontal, la interfaz podía quedar cortada, con una franja vacía abajo del alto de la barra de estado. Es un error de iOS al calcular el tamaño de la ventana; ahora el editor le pide la pantalla completa al abrir, al girar y al volver a la app.

### Cambiado
- Ajustes → Pantalla muestra también el alto del documento, para diagnosticar problemas de tamaño.

## [1.2.0-alpha.4] - 2026-12-23

### Cambiado
- **Configuración del proyecto** rediseñada: los formatos son tarjetas con su forma y se ven los 7 a la vez, sin deslizar una lista larga. Debajo se indica para qué sirve el elegido y el tamaño máximo al exportar.
- El ajuste del video se elige con dos miniaturas de tu propio video, que muestran cómo queda con «Ajustar» y con «Llenar» en el formato actual. Si el video ya calza con el formato, lo dice.
- En Ajustes, las entradas del proyecto abierto ahora son filas con ícono.

## [1.2.0-alpha.3] - 2026-12-23

### Agregado
- **Configuración del proyecto**: el formato y el ajuste del video están juntos en un solo lugar. Se abre con el botón del formato (en la vista previa del celular o junto a la duración en el computador), desde Ajustes o desde Archivo → Configuración del proyecto.
- **Ajuste del video**: «Ajustar» muestra el video completo con bandas negras (como hasta ahora) y «Llenar» lo recorta para que ocupe toda la pantalla. Vale para todos los clips del video principal, se ve en vivo, se puede deshacer, se guarda con el proyecto y se respeta al exportar.

## [1.2.0-alpha.2] - 2026-12-23

### Agregado
- **Relaciones de aspecto**: el proyecto ya no es solo 16:9. Ahora puedes elegir entre 7 formatos: 16:9 (YouTube), 9:16 (TikTok, Reels, Shorts), 1:1, 4:5, 3:4, 4:3 y 21:9 (cine).
- Celular: botón con el formato actual en la esquina de la vista previa. Computador: botón junto a la duración, en las propiedades del proyecto y en Archivo → Formato.
- El cambio se ve en vivo, se puede deshacer, se guarda con el proyecto y viaja en el archivo `.proyect`. Los proyectos de antes siguen en 16:9.
- Se exporta en el formato elegido (por ejemplo 1080 × 1920 en vertical); Exportar muestra el tamaño exacto.

### Cambiado
- Los fondos se dibujan con el formato del proyecto, y al cambiar de formato un fondo que llenaba la pantalla la sigue llenando.
- Los subtítulos automáticos se parten en varias líneas cuando no caben a lo ancho.
- El tamaño de los textos se mide por el lado corto del lienzo, para que no queden enormes en vertical (en 16:9 no cambia nada).

### Corregido
- Al exportar, los videos verticales ya no se sugieren en 720p cuando en 1080p se ven con más detalle.
- Los videos verticales se ven más nítidos en la vista previa en pausa.
- Error ocasional al cerrar un proyecto mientras se dibujaba un cuadro.

## [1.2.0-alpha.1] - 2026-12-19

### Agregado
- **Fondos ya hechos**: nueva pestaña "Fondos" en Medios con 45 fondos listos para usar: 16 colores (incluye pantalla verde), 14 degradados (atardecer, océano, aurora, malla…) y 15 diseños (lunares, rayas, cuadrícula, bokeh, confeti, rayos, ondas, retro, estrellas, geométrico, Memphis, papel, pizarra, neón…).
- Al tocar uno se agrega en el cursor como capa que llena toda la pantalla, lista para ponerle texto encima. Se guarda y exporta como cualquier imagen; si ya estaba en el proyecto se reutiliza.
- Los fondos se dibujan con código, así que no hacen la app más pesada ni necesitan internet.

## [1.2.0-alpha.0] - 2026-12-19

### Agregado
- **Mis proyectos**: al abrir la app aparece la lista de tus proyectos, con miniatura, nombre, duración, fecha y espacio que ocupan. Desde ahí puedes crear, abrir, renombrar, duplicar y borrar proyectos.
- **Guardado automático**: todo se guarda solo unos segundos después de cada cambio y al salir de la app, en tu propio dispositivo (nada se sube a internet). Los videos, fotos y audios se copian al almacenamiento del navegador por pedazos, sin cargarlos enteros en memoria, y el mismo archivo usado en varios proyectos se guarda una sola vez.
- **Botón Guardar**: además del guardado automático, crea un punto guardado con fecha. Desde el panel del proyecto puedes volver a cualquiera de los últimos 10; antes de restaurar se guarda el estado actual por si acaso.
- Las copias livianas de los videos pesados también se guardan: al reabrir un proyecto no hay que esperar a que se vuelvan a crear.
- **Archivo `.proyect`**: exporta un proyecto para pasarlo a otro equipo o tener un respaldo. **Completo** lleva los videos dentro y se abre igual en cualquier lado; **Ligero** lleva solo la edición (pocos KB) y al abrirlo pide buscar los archivos. Se importa desde "Mis proyectos".
- Aviso "Faltan archivos" para volver a vincular los videos de un proyecto ligero, uno por uno o eligiendo varios a la vez (se reconocen por nombre y tamaño).
- Computador: menú Archivo con Mis proyectos, Guardar (Ctrl+S) y el panel del proyecto; nombre del proyecto y estado del guardado en la barra superior.

### Cambiado
- Celular: el botón de pantalla completa pasa a Ajustes para dejar lugar a Mis proyectos y Guardar en la columna de la izquierda.

## [1.1.0-beta.1] - 2026-12-18

Segunda beta. Reúne todo lo hecho en las versiones alpha 1.1.0-alpha.0 a 1.1.0-alpha.16:

- **Texto avanzado:** 79 fuentes libres de Google Fonts con ventana de vista previa y buscador; negrita y cursiva; borde, sombra, brillo y fondo; 16 modos de fusión (también para imágenes).
- **Animaciones estilo CapCut:** 37 de entrada y salida y 19 generales en bucle, también letra por letra y palabra por palabra, con una galería donde cada animación se mueve en su tarjeta.
- **Video sobre video:** capas de video que se mueven, escalan y recortan, con volumen propio, opacidad, modo de combinación, animaciones y filtros; usan una copia liviana para la vista previa.
- **Efectos de video:** 29 efectos estilo CapCut (Sacudida, Glitch, VHS, Nieve, Neón, Caleidoscopio…) como capas con inicio y duración. En el celular desde «Capa» → «Efectos»; en el computador desde la pestaña «Efectos».
- **Filtros:** 46 filtros con miniaturas por categorías, intensidad y 12 ajustes personalizados (tinte, matiz, luces, sombras, viñeta, nitidez, grano…). También en las capas de imagen y video.
- **Transiciones estilo CapCut:** 57 (antes 5) en Populares, Básicas, Cámara, 3D, Formas y Efectos. Las de movimiento aceleran por la mitad con desenfoque de movimiento para que el corte no se note. Las que solo cambian de dirección (Empujar, Latigazo, Barrido, Persianas, Círculo) son una tarjeta con selector de dirección, que también se cambia desde el ajuste del clip. Galería animada con los dos clips, «Aplicar a todos», y tocar el «+» entre clips la abre directo.
- **Interfaz:** textos, imágenes y clips muestran arriba sus acciones y debajo una lista de funciones con su valor; los paneles de ajustes ya no oscurecen el video. Nuevo Ajustes → «Novedades de esta versión».
- **Rendimiento y memoria:** la línea de tiempo y los paneles ya no se redibujan 60 veces por segundo al reproducir; el editor abre más rápido; filtros, efectos y transiciones comparten pocos contextos WebGL; las fotos grandes y los lienzos usan mucha menos memoria en iPhone.
- **Correcciones:** las animaciones y los efectos se reproducen bien con sonido en iPhone, y un error del decodificador ya no rompe la reproducción.

Pendiente para próximas versiones: guardar el proyecto, quitar el fondo y plantillas.

## [1.1.0-alpha.16] - 2026-12-18

### Cambiado
- Las transiciones que solo cambian de dirección ahora son una sola tarjeta en la galería, con un selector de dirección: Empujar y Latigazo (← → ↑ ↓), Barrido (→ ← ↑ ↓), Persianas (verticales u horizontales) y Círculo (abrir o cerrar). La galería pasa de 55 a 46 tarjetas.
- La dirección también se cambia desde el ajuste de la transición del clip, sin abrir la galería.

### Agregado
- Latigazo → y Latigazo ↓.

## [1.1.0-alpha.15] - 2026-12-18

### Cambiado
- Transiciones rehechas para que se sientan como en CapCut: las de movimiento arrancan lento, pasan muy rápido por la mitad y frenan, con desenfoque de movimiento según la velocidad, así el corte entre los clips no se nota. Empujar, Latigazo, Acercar, Alejar, Girar y Sacudida ahora tienen ese movimiento de cámara; Destello sobreexpone y pasa por blanco; Luz cálida es una fuga de luz naranja; Glitch salta en bloques con colores separados; Cubo y Voltear son 3D con perspectiva y sombra; las formas (Círculo, Diamante, Corazón, Barridos, Tinta, Disolver…) tienen un borde de luz.
- Nuevas categorías en la galería: Populares, Básicas, Cámara, 3D, Formas y Efectos.

### Agregado
- 12 transiciones nuevas (55 en total): Sueño, Latigazo ↑, Giro y zoom, Estirar, Rebote, Puerta, Pasar página, Mosaico, TV apagada, Tiras, Tinta, Barrido de luz y Viento.

## [1.1.0-alpha.14] - 2026-12-14

### Rendimiento
- Mientras se reproduce, la línea de tiempo ya no se vuelve a dibujar entera en cada cuadro: solo se mueven el cursor y el tiempo. Lo mismo en la barra de herramientas, el panel de propiedades, los menús del computador y el panel del clip en el celular (antes se redibujaban unas 60 veces por segundo).
- El editor abre más rápido: la parte que exporta y crea las copias livianas se descarga aparte, unos segundos después de abrir (el archivo principal pesa ~130 kB menos).
- Los filtros usan siempre los mismos dos contextos WebGL: antes cada exportación creaba uno nuevo, y Safari, al llegar a su límite, apagaba los más viejos (los filtros dejaban de verse).
- Las galerías de efectos y transiciones animan sus miniaturas con su propio contexto WebGL chico: ya no obligan al del video a cambiar de tamaño en cada cuadro mientras se reproduce un tramo.
- Las texturas WebGL de filtros, efectos y transiciones reutilizan su memoria en cada cuadro en vez de reservarla de nuevo.
- Memoria (iPhone): las fotos grandes de las capas se guardan reducidas a 2048 px (una foto de 12 MP pasaba de ~48 MB a ~12 MB); al terminar de exportar se liberan al momento los lienzos de 1080p; un video que ya tiene su copia liviana suelta los lienzos del original (~7 MB por video); y el audio deja de acumular nodos cada vez que se reproduce y se pausa.

### Corregido
- Tocar un efecto en la galería del celular podía reproducir su tramo sin sonido en iPhone, y tocar varios seguidos podía pausar el video en el lugar equivocado.
- Si el decodificador fallaba al leer un cuadro (archivo dañado o falta de memoria), quedaba un error sin atender; ahora el clip se queda en su último cuadro.
- Una copia liviana que terminaba de crearse después de quitar el video ya no queda abierta en memoria.
- Si se publica una versión nueva con el editor abierto, exportar muestra «recarga la página» en vez de fallar sin explicación.

## [1.1.0-alpha.13] - 2026-12-14

### Agregado
- Animaciones estilo CapCut: 37 de entrada/salida (antes 11) y 19 generales en bucle (antes 6), en categorías Básicas, Movimiento, Divertidas y Letras. Nuevas: Elástico, Remolino, Voltear, Estirar, Aplastar, Columpio, Parpadeo, Sacudir, Rodar, Saltar, Corazón, Gelatina, Rebotar, Respirar, Glitch y Péndulo.
- Animaciones por letra y por palabra (solo textos): Letra por letra, Letras suben, caen (con rebote), rebote, zoom, giran, voltean, deslizan, al azar, ola y brillan; Palabra por palabra, Palabras suben, rebote y deslizan. Y en bucle: Ola, Saltitos, Arcoíris, Letras gelatina, Luces, Nervioso y Letras péndulo.
- Galería de animaciones (panel lateral, sin oscurecer el video): cada animación se mueve en su tarjeta; al tocar una se aplica y se reproduce sobre el video. Pestañas Entrada/General/Salida y duración en el mismo panel. En la lista del texto, «Animación» muestra las tres filas con lo elegido.
- Transiciones estilo CapCut: 42 (antes 5) en Básicas, Movimiento, Formas y Efectos: Destello, Desenfoque, Disolver, Luz cálida, Por brillo, Empujar en 4 direcciones, Latigazo, Acercar, Alejar, Girar, Remolino, Cubo, Voltear, Sacudida, Barridos, Diagonal, Círculo, Cerrar círculo, Diamante, Corazón, Persianas, Cortina, Abrir, Reloj, Cuadros, Glitch, RGB, Pixelar, Ondas, Zoom radial, Caleidoscopio y Película.
- Galería de transiciones con miniaturas hechas con los dos clips; la elegida (y en computador, la que está bajo el mouse) se mueve en su tarjeta. Al tocar una se aplica y se reproduce sobre el video. Nuevo «Aplicar a todos» para poner la misma transición entre todos los clips.
- Tocar el «+» entre dos clips sin transición abre directo la galería (también en computador, donde antes solo seleccionaba el clip).
- Computador: pestaña «Transiciones» en el panel izquierdo; un clic pone la transición en la unión del clip elegido (o la más cercana al cursor).

### Rendimiento
- Las transiciones nuevas usan el mismo contexto WebGL de los efectos y cada una se prepara solo la primera vez que se usa. Sin WebGL se ven como fundido.
- En la galería de animaciones solo se mueven las tarjetas que están a la vista, a 30 cuadros por segundo, y las medidas de cada letra se guardan para no recalcularlas en cada cuadro.

## [1.1.0-alpha.12] - 2026-12-14

### Agregado
- Efectos de video estilo CapCut: 29 efectos en 6 categorías (Básicos, Movimiento, Luces, Retro, Distorsión y Divididos), entre ellos Sacudida, Latido, Glitch, VHS, Película antigua, Destellos, Nieve, Luces bokeh, Neón, Flash, Desenfoque, Ojo de pez y Caleidoscopio. Cada efecto es una capa con inicio y duración (3 s al agregarlo) que se aplica a todo lo que se ve debajo: el video, los textos y las imágenes. Se ven en la vista previa y al exportar.
- Celular: «Capa» en el menú circular ahora ofrece «Imagen o video» y «Efectos». La ventana de efectos (panel lateral, sin oscurecer el video) muestra cada efecto con su miniatura; al tocarlo se agrega en el cursor y se reproduce su tramo para verlo en vivo, y tocar otro lo cambia.
- Computador: el panel izquierdo tiene las pestañas «Medios» y «Efectos». En la biblioteca de efectos, la miniatura se anima al pasar el mouse; un clic agrega el efecto en el cursor y también se puede arrastrar a la línea de tiempo. Además en Insertar → Efecto… y en el botón ✨ de la barra de la línea de tiempo.
- Un efecto seleccionado muestra su lista de funciones: Efecto (cambiarlo), Fuerza/Cantidad/Partes según el efecto, y Velocidad de su animación. Los efectos van en su propia fila, arriba de las demás capas.

### Rendimiento
- Todos los efectos comparten un solo contexto WebGL y cada uno se prepara solo la primera vez que se usa, para cuidar la memoria del iPhone.

## [1.1.0-alpha.11] - 2026-12-14

### Agregado
- Filtros en las capas de imagen y de video: nueva fila «Filtros» en su lista, con la misma ventana de filtros, intensidad y ajustes personalizados que los clips. Se ven en la vista previa y al exportar, y las imágenes PNG conservan su transparencia.

### Rendimiento
- El filtro de una capa se aplica sobre una copia chica (máx. 960 px) que se reutiliza, para cuidar la memoria del iPhone.

## [1.1.0-alpha.10] - 2026-12-14

### Cambiado
- Los ajustes de textos y clips (filtros, fuentes, colores, animaciones…) ya no oscurecen el video: el panel lateral es más angosto y sin capa oscura, para ver el efecto en vivo mientras se ajusta.
- Las ventanas de fuentes y de filtros ahora se abren como panel lateral (en vez de una ventana al centro), también sin oscurecer el video.

## [1.1.0-alpha.9] - 2026-12-14

### Agregado
- Más ajustes personalizados en Filtros: Tinte (verde ↔ magenta), Matiz, Luces, Sombras, Desvanecer, Viñeta, Nitidez y Grano, además de Brillo, Contraste, Saturación, Temperatura e Intensidad.

### Cambiado
- Dentro de Filtros, los ajustes personalizados están en lista: cada fila muestra su valor (en celeste si cambió) y al tocarla se abre su deslizador grande, con «Restablecer».

## [1.1.0-alpha.8] - 2026-12-14

### Agregado
- Ventana de filtros: en el ajuste Filtros, un botón abre una ventana con todos los filtros, cada uno con una miniatura sobre la imagen del clip, ordenados por categorías (Natural, Cálidos, Fríos, Cine, Retro, B/N y Creativos).
- 46 filtros (antes 8), entre ellos Cine, Taquillero, Atardecer, Hielo, Noir, Polaroid, Lomo, Cyberpunk, Neón y Bicolor. Los filtros nuevos usan virado de sombras y luces, tinte y giro de tono, siempre con WebGL.
- Intensidad del filtro elegido (0–100 %).

### Cambiado
- Debajo del botón de filtros quedan los ajustes personalizados (brillo, contraste, saturación y temperatura).
- El filtro «Suave» de antes ahora se llama «Desvanecido»; «Suave» es un filtro nuevo más leve.

## [1.1.0-alpha.7] - 2026-12-14

### Cambiado
- Clips de video con la misma interfaz que los textos: al seleccionar un clip, el panel muestra arriba Dividir, Duplicar y Eliminar, y debajo la lista de funciones (Volumen, Velocidad, Filtros y Transición) con su valor actual. Cada una abre su ajuste en la hoja lateral. En escritorio, el inspector muestra la misma lista.
- El botón de transición de la línea de tiempo abre directamente el ajuste de la transición.

### Agregado
- Ajustes → «Novedades de esta versión»: muestra los cambios de la versión instalada.

## [1.1.0-alpha.6] - 2026-12-14

### Rendimiento
- Los videos de las capas también se optimizan: se crea su copia liviana (540p, máx. 30 fps) desde más arriba de 540p (antes solo desde más de 720p), porque se decodifican al mismo tiempo que el video principal. También al agregar como capa un video que ya estaba en la biblioteca.
- La barra de la capa en la línea de tiempo muestra «optimizando N %» mientras se crea la copia, y al terminar la vista previa pasa a usarla sola.

## [1.1.0-alpha.5] - 2026-12-13

### Agregado
- Capas de video (video sobre video): un video encima del video principal, que se puede mover, agrandar o achicar, con opacidad, modo de combinación y animaciones como las imágenes. Se ve en la vista previa, al reproducir y al exportar.
- Se agregan desde «Capa» en el menú circular del celular (ahora acepta imágenes y videos), con el botón «Capa» junto a cada video de la biblioteca, o en escritorio desde Insertar → Video como capa.
- Recortar la capa de video desde sus bordes en la línea de tiempo: el borde izquierdo también corre el inicio dentro del video, y no se puede alargar más que el archivo.
- Volumen propio de la capa de video (0–200 % y silenciar): su sonido se mezcla con el del video principal y la música, también al exportar.

### Rendimiento
- La capa usa la copia liviana del video en la vista previa (la exportación usa el original), y en pausa guarda solo una copia chica de su cuadro para cuidar la memoria del iPhone.

## [1.1.0-alpha.4] - 2026-12-13

### Cambiado
- Celular, estilo KineMaster: al seleccionar un texto, el panel de herramientas muestra arriba Editar, Duplicar y Eliminar, y debajo la lista de funciones (Fuente, Estilo, Color, Tamaño, Opacidad, Combinación, Borde, Sombra, Brillo, Fondo, Animación). Cada función abre solo su ajuste en la hoja lateral.
- «Editar» ahora solo cambia lo que dice el texto. Las imágenes muestran la misma lista con sus funciones.

## [1.1.0-alpha.3] - 2026-12-13

### Agregado
- Ventana para elegir la fuente: muestra tu texto escrito con cada fuente, con buscador y categorías (Todas, Modernas, Títulos, Elegantes, A mano, Divertidas, Retro y Del sistema). Cada fuente se descarga cuando aparece en pantalla.
- 53 fuentes libres más (79 en total, además de las del sistema), entre ellas Inter, Lato, Raleway, Teko, Cinzel, Lora, Kaushan Script, Amatic SC, Titan One, Orbitron, VT323 y Monoton.

### Cambiado
- Negrita, cursiva y alineación pasan a su propia fila «Estilo» en la lista.
- Botones, colores y filas del panel de texto más grandes y separados para tocarlos mejor en el celular.
- Al abrir un ajuste el panel vuelve arriba.

## [1.1.0-alpha.2] - 2026-12-13

### Corregido
- iPhone: al elegir una animación o tocar «Ver animación» no se reproducía. Ahora la reproducción arranca dentro del mismo toque y se detiene según el tiempo del video, no con un temporizador.

## [1.1.0-alpha.1] - 2026-12-13

### Agregado
- Edición avanzada de texto: al editar un texto, cada función aparece en una lista con su valor actual y se abre al tocarla (en el celular y en el inspector de escritorio).
- 26 fuentes libres de Google Fonts (licencias OFL y Apache, vía Fontsource) en cinco categorías: modernas, títulos, elegantes, a mano y divertidas. Se sirven desde la app y solo se descargan al usarlas.
- Negrita y cursiva.
- Borde con color y grosor; sombra con color, opacidad, distancia, ángulo y difuminado; brillo (resplandor) con color, tamaño e intensidad; fondo con color, opacidad, redondeo y margen.
- Combinación: 16 modos de fusión con el video (multiplicar, trama, superponer, diferencia…), también para imágenes.
- Animaciones de entrada, general (en bucle) y salida, con su duración, para textos e imágenes. Al elegir una se reproduce para verla; también salen al exportar.

### Cambiado
- Los subtítulos automáticos usan el borde nuevo; los textos nuevos traen una sombra suave que se puede ajustar o quitar.

## [1.1.0-alpha.0] - 2026-12-12

### Cambiado
- El canal Alpha sigue desde la 1.0.0-beta.1: aquí llegarán primero guardar el proyecto, quitar el fondo y las plantillas.

## [1.0.0-alpha.2] - 2026-12-12

### Cambiado
- Canal Alpha en joxes-editor.vercel.app/alpha (se instala como "Editor α").

## [1.0.0-beta.1] - 2026-12-12

Primera beta. Reúne todo lo hecho en las versiones alpha 0.1–0.12:

- Importar video, imagen y audio; copias livianas para editar videos pesados.
- Línea de tiempo: dividir, recortar, mover, duplicar, deshacer/rehacer, zoom con dos dedos.
- Texto e imágenes como capas, con estilos, posición, tamaño y tiempo.
- Filtros de color (WebGL), velocidad 0.25x–4x y transiciones con audio en cruce.
- Pista de audio con volumen, fundidos y "Extraer audio".
- Subtítulos automáticos con Whisper en el navegador.
- Exportar a MP4 (o WebM) con audio.
- App instalable (guía para iPhone y Android), interfaz de celular en horizontal y de escritorio.
- Canales: joxes-editor.vercel.app/beta y /alpha, cada uno con sus propias actualizaciones.

Pendiente para próximas versiones: guardar el proyecto, quitar el fondo y plantillas.

## [0.12.0-alpha.3] - 2026-12-12

### Cambiado
- Nueva dirección única: joxes-editor.vercel.app/beta y joxes-editor.vercel.app/alpha. La dirección anterior redirige a /beta.
- Cada canal se instala como app aparte ("Joxes Editor" y "Editor α") y sigue avisando solo de sus propias actualizaciones.

## [0.12.0-alpha.2] - 2026-12-12

### Agregado
- Canales de versiones: Ajustes → Canal permite elegir entre Beta (más estable) y Alpha (novedades primero). Cada canal tiene su propia dirección y solo avisa de sus propias actualizaciones.

## [0.12.0-alpha.1] - 2026-12-12

### Corregido
- iPhone: el botón "Audio" mostraba Fotos y Cámara, y en Archivos los audios salían bloqueados. Ahora pide solo audio, con cada formato indicado (MP3, M4A, AAC, WAV, OGG, Opus, FLAC), para que iOS los deje elegir.

### Agregado
- "Extraer audio" (en Volumen del clip, y en el inspector de escritorio): pasa el sonido del clip a la pista de audio y deja el clip en silencio, para moverlo, recortarlo o ponerle fundidos por separado.

## [0.12.0-alpha.0] - 2026-12-12

### Agregado
- Pista de audio: importar música, efectos o voz (MP3, M4A/AAC, WAV, OGG, FLAC…) desde "Audio" en la rueda, la biblioteca de medios o arrastrando el archivo. También se puede elegir un video para usar solo su sonido.
- Los audios van en su propia pista bajo el video, con forma de onda; se mueven manteniendo presionado (o arrastrando en escritorio), se recortan con las manijas y se pueden dividir, duplicar y eliminar.
- Volumen (0–200 %) y fundidos de entrada y salida por cada audio. Si la música es más larga que el video, se corta donde termina el video (se puede alargar).
- La música se mezcla con el sonido de los clips al reproducir y al exportar. Atajos de escritorio (Ctrl+B, Ctrl+D, Supr) también para el audio seleccionado.

## [0.11.0-alpha.2] - 2026-12-12

### Agregado
- Guía para instalar la app: aparece al abrir el editor desde el navegador de un celular, con los pasos para iPhone (Compartir → Agregar a inicio) o Android (botón "Instalar app" directo en Chrome, o los pasos del menú ⋮). No aparece si ya se usa la app instalada; "Ahora no" la oculta hasta la próxima visita, y también se abre desde Ajustes → "Cómo instalar la app".

## [0.11.0-alpha.1] - 2026-12-12

### Corregido
- La app se reiniciaba en iPhone al cargar el modelo de subtítulos (falta de memoria). En celulares y tablets ahora usa un modo liviano: un solo hilo, sin WebGPU, modelo "Rápido" por defecto, pausa la reproducción mientras trabaja y libera el modelo al terminar.

## [0.11.0-alpha.0] - 2026-12-12

### Agregado
- Fase 6 (primera parte): subtítulos automáticos con Whisper, que corre en el navegador (transformers.js + ONNX Runtime, WebGPU si está disponible y si no WebAssembly). El audio no sale del equipo. Idiomas: español, inglés, portugués o detección automática; calidad "Preciso" (whisper-base, ~80 MB) o "Rápido" (whisper-tiny, ~40 MB). El modelo se descarga la primera vez y queda en caché.
- Los subtítulos se crean como textos editables, en frases cortas de hasta ~42 caracteres, abajo del video. Se pueden volver a generar o quitar todos de una vez.
- Botón de subtítulos en el panel del celular y "Insertar → Subtítulos automáticos…" en escritorio.

## [0.10.0-alpha.0] - 2026-12-12

### Agregado
- Fase 5 completa: transiciones entre clips (Fundido, A negro, Deslizar, Barrido y Zoom) de 0.2 a 2 s. Se agregan con el botón "+" en la unión de dos clips; los clips se superponen durante la transición y el audio pasa de uno a otro en cruce. Se ven al reproducir, en pausa y en el video exportado.
- Sección "Transición de entrada" en el inspector de escritorio.

### Cambiado
- El reproductor y el exportador leen dos clips a la vez durante una transición.

## [0.9.0-alpha.1] - 2026-12-11

### Corregido
- Botones del panel del clip que se salían por debajo de los botones de exportar y reproducir en iPhone: ahora siempre caben, con 2 columnas cuando el panel es angosto y el valor (100 %, 1x) debajo del nombre.
- Barras de filtros más finas y alineadas, con los nombres completos.

## [0.9.0-alpha.0] - 2026-12-11

### Agregado
- Fase 5 (primera parte): filtros de color por clip con WebGL (Original, Vívido, Cálido, Frío, B/N, Vintage, Suave, Drama) y ajustes de brillo, contraste, saturación y temperatura. Se ven en la vista previa y salen en el video exportado.
- Velocidad por clip de 0.25x a 4x (cámara lenta y acelerado): cambia la duración del clip en la línea de tiempo y se respeta al reproducir, en el audio y al exportar.
- Herramientas "Velocidad" y "Filtros" en el panel del clip (celular) y en el inspector (escritorio). Etiquetas "2x" y "FX" en los clips.

## [0.8.0-alpha.5] - 2026-12-11

### Agregado
- Copias livianas (proxies): al importar un video de más de 720p o de más de 30 fps se crea en segundo plano una copia de 540p a 30 fps para editar y para la vista previa. Mientras se prepara se puede editar con el original; la exportación usa siempre el archivo original, así que la calidad final no cambia.
- Progreso de "optimizando" en el clip y en la biblioteca de medios.

## [0.8.0-alpha.4] - 2026-12-11

### Corregido
- Capas de imagen que desaparecían en iPhone (y se llevaban el texto con ellas) con videos pesados: las imágenes se guardan de forma que el navegador pueda volver a cargarlas si libera memoria.
- El texto se dibuja directo en cada cuadro en vez de guardarse en lienzos aparte que iOS podía vaciar.
- Si una capa falla al dibujarse, las demás capas y el video se siguen viendo.

### Cambiado
- Exportación más rápida: el codificador trabaja en modo "tiempo real".
- Aviso de que exportar a 60 fps tarda casi el doble que a 30 fps.

## [0.8.0-alpha.3] - 2026-12-11

### Corregido

- En el celular la página podía reiniciarse (el sistema la cerraba por memoria) y el editor iba lento:
  - Al deslizar la línea de tiempo se creaba una imagen nueva de 1280×720 por cada salto (42 en 150 saltos, unos 150 MB temporales). Ahora se reutilizan 2.
  - El texto se volvía a dibujar con su sombra en cada cuadro; ahora se dibuja una vez y se reutiliza.
  - El recuadro de edición de capas ya no se recalcula en cada cuadro mientras se reproduce.
  - La regla, los clips y las filas de capas ya no se rearman en cada cuadro (solo se mueve el cursor).

### Cambiado

- Durante la reproducción, el video se dibuja directo en pantalla (una copia completa menos por cuadro).
- La vista previa usa una resolución acorde a su tamaño en pantalla (en el celular, ~854×480 en vez de 1280×720). La exportación no cambia.
- La vista previa muestra como máximo ~30 cuadros por segundo (los videos de 60 fps se ven a 30 en la vista previa; el video exportado mantiene sus fps).

## [0.8.0-alpha.2] - 2026-12-11

### Cambiado

- Exportar es más rápido: en una prueba con 20 s de video 1080p a 30 fps pasó de 19 s a 13 s, y con el procesador limitado (como en un celular) de 54 s a 31 s.
  - Los cuadros decodificados se dibujan directo en la salida, sin convertirlos antes a imagen.
  - El siguiente cuadro se decodifica mientras se codifica el actual.
  - Al exportar se dibuja directo en el lienzo de salida (sin la copia intermedia que usa la vista previa).
- La hoja Exportar propone la resolución y los fps de tus videos y avisa si eliges más: exportar a 60 fps un video de 30 fps no mejora la calidad y tarda el doble.

## [0.8.0-alpha.1] - 2026-12-11

### Agregado

- **Textos** sobre el video: se agregan en el cursor (menú circular → Texto, o tecla T en el computador) y se editan con tipografía (5 estilos), color, negrita, contorno, fondo, alineación, tamaño y opacidad.
- **Capas de imagen** (fotos, logos, stickers): menú circular → Capa, menú Insertar, o importándolas en Medios.
- **Filas de capas** en la línea de tiempo, sobre el video: se reparten solas para no encimarse, se mueven libremente en el tiempo (mantener presionado o arrastrar con el mouse) y se recortan desde sus bordes.
- **Edición directa en la vista previa**: tocar una capa la selecciona, arrastrarla la mueve (se ajusta al centro con guías) y la manija de la esquina cambia el tamaño. Doble toque sobre un texto abre su edición.
- Herramientas de capa en el panel del celular (Editar, Duplicar, Eliminar) y en Propiedades del computador.
- Menú **Insertar** en el computador y botones de texto e imagen en la barra de la línea de tiempo.
- La exportación incluye textos e imágenes. Si una capa dura más que el video, el video se alarga con fondo negro.
- Deshacer/rehacer cubre también las capas.

### Cambiado

- El menú circular ahora tiene **Texto** abajo (antes "Grabar", que vuelve más adelante) y **Capa** funciona.
- Al mover o editar una capa solo se redibuja la composición, sin volver a decodificar el video.

## [0.7.3-alpha.1] - 2026-12-11

### Cambiado

- El proyecto se declara en etapa **alpha**: las versiones llevan el sufijo `-alpha.N` hasta pasar a beta y luego a la 1.0.
- Insignia "Alpha" junto a la versión: en la columna izquierda del celular, junto al nombre en el computador y en Ajustes.
- Nuevos comandos `release:alpha` y `release:minor-alpha` para publicar versiones alpha.

## [0.7.2] - 2026-12-11

### Corregido

- Los videos de 60 fps (por ejemplo, uno exportado a 60 fps y vuelto a importar) se reproducían en cámara lenta en el celular: el reproductor mostraba todos los cuadros aunque fueran atrasados, y la imagen se quedaba cada vez más atrás del audio. Ahora descarta los cuadros atrasados y la imagen sigue al reloj. En una prueba con el procesador limitado a ¼, el atraso pasó de crecer hasta 2,9 s a quedarse en menos de 0,1 s.
- La reproducción usa los cuadros decodificados directamente (sin convertirlos a imagen), lo que alivia al procesador. Se respeta la rotación de los videos grabados con el celular.

## [0.7.1] - 2026-12-11

### Corregido

- El editor se ponía lento en el celular al volver a importar un video exportado:
  - Al deslizar la línea de tiempo, los saltos se agrupan y solo se decodifica el más reciente (antes se procesaban todos en cola). En una prueba con un video 1080p, la vista previa pasó de tardar 3,3 s a 0,4 s en alcanzar el cuadro correcto.
  - Los videos exportados llevan un fotograma clave por segundo (antes cada 2 s), así se recorren más rápido si se vuelven a importar.
  - La forma de onda del audio ya no se calcula al importar; solo se calcula en el computador, donde se muestra.
  - El video exportado se libera de la memoria al cerrar la hoja Exportar.

## [0.7.0] - 2026-12-11

### Agregado

- Interfaz propia para computador (se activa sola con mouse y pantalla ancha; el celular no cambia):
  - Barra superior con menús Archivo y Editar, ajustes y botón Exportar.
  - Panel de Medios a la izquierda, siempre visible.
  - Vista previa al centro con controles de reproducción y tiempo actual/total.
  - Panel de Propiedades a la derecha: acciones, tiempos del clip, resolución y volumen.
  - Línea de tiempo de escritorio: cursor que se mueve, regla que se arrastra para buscar, barra de herramientas, control de zoom y pista de audio con forma de onda.
- Formas de onda del audio, calculadas al importar.
- Atajos: Ctrl+I importar, Ctrl+E exportar, Ctrl+D duplicar, ←/→ un cuadro (Shift: 1 s), Inicio/Fin.
- Ctrl + rueda para hacer zoom en la línea de tiempo (alrededor del mouse); la rueda sola la desplaza.
- Arrastrar archivos de video a la línea de tiempo los importa.

## [0.6.2] - 2026-12-11

### Cambiado

- Mover un clip: ahora basta con mantenerlo presionado y arrastrarlo, sin seleccionarlo antes. Cerca del borde, la pista avanza sola. Con mouse, se arrastra directamente.
- La línea de tiempo maneja sus propios gestos táctiles: deslizar con un dedo (con inercia), pellizcar con dos dedos para el zoom y mantener presionado para mover.

### Corregido

- El zoom con dos dedos fallaba porque competía con el desplazamiento del navegador.

## [0.6.1] - 2026-12-11

### Corregido

- En iPhone, el audio de la reproducción ahora suena aunque el interruptor de silencio esté activado.

## [0.6.0] - 2026-12-11

### Agregado

- Audio: el sonido original de los clips se escucha al reproducir, sincronizado con el video y respetando cortes y recortes.
- El video exportado incluye el audio mezclado de todos los clips (AAC en MP4; Opus si el navegador no tiene AAC).
- Herramienta Volumen en el panel del clip: de 0 % a 200 %, silenciar y volver al original, con deshacer.
- Ícono de silenciado en los clips de la línea de tiempo y aviso "sin audio" en la biblioteca.

### Cambiado

- Con audio disponible, el reloj del audio marca el ritmo de la reproducción para mantener la sincronía.

## [0.5.0] - 2026-12-11

### Agregado

- Exportar el video a MP4 (H.264) desde el botón de exportar, todo en el teléfono, sin servidor.
  - Si el navegador no puede codificar H.264, exporta en WebM (VP9).
  - Resolución 720p o 1080p y 24, 30 o 60 cuadros por segundo.
  - Barra de progreso con tiempo restante y botón para cancelar.
  - Al terminar: vista previa, "Guardar o compartir" (en iPhone permite guardarlo en Fotos) y "Descargar".
  - La pantalla se mantiene encendida mientras exporta, si el navegador lo permite.


## [0.4.1] - 2026-12-11

### Corregido

- En iPhone el editor no llegaba al borde inferior de la pantalla: ahora usa el alto visible real.
- Las etiquetas "Pronto" tapaban los íconos del menú circular: esas opciones ahora solo se ven atenuadas.
- Estado vacío más claro: la vista previa muestra un marco en lugar de un rectángulo negro, y la línea de tiempo tiene un botón "Agregar video" junto al cursor (antes el texto quedaba cruzado por la línea roja).

### Agregado

- Datos de pantalla en Ajustes, para diagnosticar problemas de diseño en distintos teléfonos.

## [0.4.0] - 2026-12-11

### Cambiado

- Interfaz nueva al estilo de los editores móviles, pensada para el celular en horizontal:
  - Columna izquierda con deshacer, rehacer, pantalla completa y ajustes.
  - Panel derecho con menú circular (Medios, Capa, Audio, Grabar y botón central para agregar video), exportar y reproducir.
  - Al seleccionar un clip, el panel muestra sus herramientas: dividir, duplicar, eliminar.
  - Línea de tiempo con cursor fijo al centro: se desliza la pista para moverse, con píldoras de tiempo actual y duración total.
- La biblioteca de medios y la versión pasan a hojas laterales (Medios y Ajustes).
- El aviso de nueva versión aparece arriba al centro.

### Agregado

- Duplicar clip.
- Botones para ir al inicio y al final, y zoom con botones o pellizcando la línea de tiempo.
- Íconos con Lucide.

### Corregido

- Al recortar, la pista ya no se desplaza bajo el dedo: se muestra el frame del borde sin mover el cursor.

## [0.3.0] - 2026-12-11

### Agregado

- Línea de tiempo con pista principal magnética (los clips van uno tras otro, sin huecos).
- Los videos importados se agregan solos al final; tocar un medio de la biblioteca lo agrega otra vez.
- Dividir en el cursor, eliminar, recortar desde los bordes y arrastrar para reordenar.
- Deshacer y rehacer (hasta 100 pasos).
- Regla de tiempo para mover el cursor, zoom y seguimiento del cursor al reproducir.
- Miniaturas en la biblioteca y en los clips.
- Atajos: Espacio, Ctrl+B (dividir), Supr (eliminar), Ctrl+Z / Ctrl+Shift+Z, Esc.

### Cambiado

- El reproductor reproduce la línea de tiempo completa en un lienzo 16:9 de 1280×720.
- Los frames de previsualización se reducen a 1280×720 como máximo (videos 4K más livianos).

## [0.2.0] - 2026-12-11

### Agregado

- Web app instalable (PWA) para celular, pensada para usarse en horizontal.
- Aviso para girar el teléfono y botón de pantalla completa con bloqueo horizontal (Android).
- Control de versiones: la app muestra su versión y avisa cuando hay una más nueva publicada.

### Corregido

- El canvas del reproductor se desbordaba sobre los controles.
- En celular horizontal los controles se montaban sobre la línea de tiempo y la pantalla no se llenaba.

## [0.1.0] - 2026-12-11

### Agregado

- Esqueleto del proyecto: Vite + React + TypeScript, arquitectura por funcionalidad y atomic design.
- Importar un video y reproducirlo en el canvas con Mediabunny + WebCodecs.

[Sin publicar]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.8.0-alpha.3...HEAD
[0.8.0-alpha.3]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.8.0-alpha.2...v0.8.0-alpha.3
[0.8.0-alpha.2]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.8.0-alpha.1...v0.8.0-alpha.2
[0.8.0-alpha.1]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.7.3-alpha.1...v0.8.0-alpha.1
[0.7.3-alpha.1]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.7.2...v0.7.3-alpha.1
[0.7.2]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.6.2...v0.7.0
[0.6.2]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/JoxesDev/Video-Editor-By-Joxes/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/JoxesDev/Video-Editor-By-Joxes/releases/tag/v0.1.0
