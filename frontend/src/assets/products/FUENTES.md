# Fotografías de catálogo

## Catálogo de modelos

Revisado el 17 de noviembre de 2026. El formulario usa
`src/app/shared/components/editor/phone-models.json`, con una fuente pública por
modelo, colores, almacenamiento interno y foto. El alcance incluye lanzamientos
comerciales internacionales de Honor, Samsung, Motorola y Xiaomi desde 2023, y
los iPhone desde el 11. Redmi y POCO están agrupados en Xiaomi.

Las fichas de Apple proceden de https://support.apple.com/es-lamr/108044.
Las fichas internacionales se contrastan con los catálogos públicos de
https://ds.gtgroup.dev/specs/honor, https://ds.gtgroup.dev/specs/samsung,
https://ds.gtgroup.dev/specs/motorola y https://ds.gtgroup.dev/specs/xiaomi.
Los nombres regionales de Honor Perú y las ediciones de Motorola Perú y Samsung
China se completaron con las páginas oficiales enlazadas en cada entrada.
Las opciones de color conservan los nombres comerciales del fabricante cuando
corresponde. La foto representa el modelo y puede mostrar otro color.

Xiaomi 13, 13 Pro, Redmi Note 12 Pro, Redmi Note 12 Pro+ y Honor Magic Vs
están incluidos por su comercialización internacional en 2023. Sus lanzamientos
iniciales en China fueron en 2022.
Las variantes 4G y 5G con ficha propia aparecen separadas. Las ediciones regionales
mantienen sus nombres comerciales. Los alias permiten encontrar nombres anteriores.
El catálogo se guarda con la aplicación. Las consultas y el autocompletado funcionan
sin solicitar fichas externas durante el registro.

## RAM y almacenamiento

Cada modelo guarda las combinaciones concretas en `memory` y su procedencia en
`memorySource`. Se conservan las parejas de RAM física y almacenamiento de la
ficha; no se cruzan libremente ambas listas ni se suma RAM virtual, RAM Turbo o
RAM Boost. Las variantes pueden depender del mercado.

Apple conserva las capacidades de su catálogo oficial y utiliza las fichas
de memoria enlazadas por modelo. Las ediciones de Honor Perú, Motorola Perú y
Samsung China utilizan sus especificaciones regionales.

Los productos anteriores sin RAM conservan su almacenamiento y muestran
«RAM pendiente». No se deduce automáticamente la RAM de una capacidad.

## Fotografías locales

Archivos locales descargados de los fabricantes. Se muestran como referencia del
modelo; el color puede variar. Una URL de imagen configurada por el usuario tiene
prioridad. No se asignan fotos de modelos distintos a nombres incompletos o de prueba.

- galaxy-a55.png: https://www.samsung.com/uk/smartphones/galaxy-a/galaxy-a55-5g-awesome-iceblue-128gb-sm-a556blbaeub/
  Imagen: https://images.samsung.com/is/image/samsung/p6pim/uk/sm-a556blbaeub/gallery/uk-galaxy-a55-5g-sm-a556-sm-a556blbaeub-thumb-540145133?wid=320&hei=320&fmt=png-alpha
- honor-x7c.png: https://www.honor.com/pe/phones/honor-x7c/spec/
- honor-x8b.png: https://www.honor.com/pe/phones/honor-x8b/spec/
- honor-200-lite.png: https://www.honor.com/pe/phones/honor-200-lite/spec/
- galaxy-s24.png: https://www.samsung.com/in/smartphones/galaxy-s/galaxy-s24-onyx-black-128gb-sm-s921ezkiins/
  Imagen: https://images.samsung.com/is/image/samsung/p6pim/in/sm-s921ezkiins/gallery/in-galaxy-s24-561746-561746-sm-s921ezkiins-thumb-548787138?wid=320&hei=320&fmt=png-alpha
- iphone-13.jpg: https://www.apple.com/newsroom/2021/09/apple-introduces-iphone-13-and-iphone-13-mini/
  Imagen: https://www.apple.com/newsroom/images/product/iphone/standard/Apple_iphone13_design_09142021.jpg.og.jpg?202608191651
- redmi-note-13.png: https://www.mi.com/ae-en/product/redmi-note-13/specs/
  Imagen: https://i02.appmifile.com/201_operator_sg/11/01/2024/64678266600f8b06f6e6217efa095556.png
- moto-g84.png: https://uatsupport.motorola.com/en-in/devices/moto-g84-5g/
  Imagen: https://uatsupport.motorola.com/media/images/devices-en-in-11601-sm.max-460x600.png
- samsung-25w.png: https://shop.samsung.com/latin/cac/sv/25w-power-adapter-ep-t2510xbtgtw.html
  Imagen: https://shop.samsung.com/latin/cac/pub/media/catalog/product/e/p/ep-t2510x_us__004_l_perspective_black_2_1.png
