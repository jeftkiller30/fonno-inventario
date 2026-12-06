# Login de Perú

La pantalla utiliza una ilustración de relieve generada a partir de la propuesta aprobada, con rutas y rótulos SVG independientes. El mapa permanece fijo; se animan las rutas, los pulsos de las ciudades, los iconos y un brillo tenue. Las rutas y los marcadores son una representación visual, no información de entregas en tiempo real.

## Archivos

- Ilustración local: `frontend/src/assets/peru-relieve.png`.
- Escena y animaciones: `frontend/src/app/features/login/mapa-peru/`.
- Integración y presentación: `frontend/src/app/features/login/login.component.{ts,html,scss}`.
- Prueba de pausa y limpieza de eventos: `mapa-peru.component.spec.ts`.

La escena respeta la preferencia de movimiento reducido y se pausa cuando la pestaña se oculta. En pantallas pequeñas el relieve pasa a segundo plano para dar prioridad al acceso. La página conserva su tamaño fijo; el formulario permite desplazamiento interno si el contenido excede una pantalla pequeña.

## Recurso gráfico

Generado con la herramienta integrada de imágenes, con fondo transparente. El original generado se conserva. No requiere claves de API, servicios de mapas ni peticiones externas al abrir el login.

Referencia: propuesta de Perú aprobada en el chat, `exec-bde6da5b-9c10-4c83-8d36-27682a1a9808.png`.

Prompt utilizado:

> Use case: background-extraction / precise-object-edit. Asset type: isolated terrain illustration for a working website login, NOT a UI screenshot. Reference image: approved FONNO Peru mockup. Extract and faithfully recreate ONLY the gorgeous central Peru terrain map with the red-white-red satin ribbon draped through the Andes. Keep the premium dark midnight-blue 3D mountain relief, fine orange-gold ridgeline highlights, detailed sharp cyan-blue luminous outline and the elegant flowing Peruvian ribbon. Remove absolutely ALL text, all city labels, all city markers, all orbit lines, routes, all badge icons, all surrounding UI, logos, login panels, letters or numbers. ONLY Peru silhouette, its relief and ribbon, nothing else. Real recognizable Peru geography facing north-up, no neighboring countries; ocean outside silhouette is fully transparent. Portrait canvas aspect 4:5, map fits within 76% of width and 88% of height, centered, visible entire outline from northernmost to southernmost point with breathing room. Map bounds roughly x90 to700, y60 to940 on an abstract 800x1000 canvas. Top-down, no tilted camera, preserve the reference's exquisite luminous relief and midnight blue look. Tiny copper/gold accents on mountains, mostly dark blue terrain. The ribbon should be a polished red-white-red flowing band down the Andes, not cover more than a thin strip of the terrain. No text of any kind, no circles or pins, transparent background.
