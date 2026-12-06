# Login con regiones del Perú

El componente `frontend/src/app/features/login/mapa-peru/` usa ahora
`frontend/src/assets/peru-regiones.png`, conservando sus proporciones mediante
`preserveAspectRatio="xMidYMid meet"`. El recurso anterior se conserva.

El mapa permanece fijo. Una segunda capa enmascarada produce el barrido de brillo
azul y un filtro que selecciona los tonos naranjas genera el pulso de los Andes.
Tres iconos SVG recorren órbitas de 64, 78 y 90 segundos. Los nombres forman parte
de la ilustración. Se retiraron las antiguas rutas y etiquetas de ciudades para
evitar superponer nombres sobre los departamentos.

Las animaciones se pausan con la pestaña oculta y con la preferencia de reducir
movimiento. El login usa `overflow: clip` para impedir desplazar la página; en
pantallas pequeñas el formulario admite desplazamiento interno si lo necesita.

## Recurso visual

Generado con la herramienta integrada de imágenes a partir del diseño aprobado
`exec-dbe7f2bd-d00a-488a-a45d-04d3739a01df.png`.
Original conservado en el directorio de imágenes generadas:
`exec-b8422913-87d8-4a74-a409-584d8114bcb9.png`.

Prompt utilizado:

> Precise background extraction for a production website asset. Extract ONLY the entire central Peru map from the reference mockup, keeping the EXACT same outer silhouette, orientation, blue relief texture, cyan department boundaries, gold highlights and all existing white region labels at their original positions. Preserve its aspect ratio; do not redraw geography. The map is between approximately x480..1072 and y52..881 in the 1672x941 reference. Include the small Callao marker and label next to Lima. Remove ALL surrounding UI, logos, form, headings, orbit lines, orbit icons, dots outside the map, floor/background and shadows outside silhouette. Genuine transparent alpha background, clean glowing cyan perimeter, full map centered portrait with small transparent margins. This is the SAME approved map cut out of the mockup, not a new design. Keep every department label exactly once: Tumbes Piura Lambayeque La Libertad Cajamarca Amazonas Loreto San Martín Áncash Huánuco Pasco Lima Junín Ucayali Huancavelica Ica Ayacucho Apurímac Cusco Madre de Dios Puno Arequipa Moquegua Tacna plus Callao. No other countries or ocean. Do not add a ribbon that does not exist in the source.
