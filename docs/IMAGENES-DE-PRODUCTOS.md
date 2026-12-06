# Seleccionar o arrastrar una imagen

Crear y editar accesorios incluye un selector de archivos y una zona de arrastre,
vista previa y opción de quitar la selección. Acepta JPG, PNG y WebP de hasta 5 MB.
El navegador reduce la imagen a un máximo de 1200 píxeles y la prepara como JPEG.
La imagen solo se sube al guardar; cerrar o cancelar la selección no la publica.

El endpoint POST /api/product-images requiere permiso products:write. Verifica tipo,
firma y tamaño de la imagen procesada (hasta 512 KB) y genera un nombre UUID. El
producto guarda la ruta del archivo. Las imágenes permanecen en backend/uploads/products
al reiniciar, y se sirven mediante /api/product-images. Incluir esta carpeta en las
copias de seguridad junto con PostgreSQL. Los archivos originales de la computadora
no se modifican. Las URLs externas existentes siguen siendo compatibles.

## Fotos por color de celulares

El editor y la tabla de productos consultan las fotos por marca, modelo y color.
Los archivos `phone-photos-*.json` guardan la URL de la imagen individual
(`image`) y la página del fabricante que la identifica (`source`). Agrega una
entrada solo cuando el fabricante identifica la foto con el acabado exacto.
Usa como clave el nombre del modelo y el color de `phone-models.json`.

El formulario de celulares usa la foto automáticamente. Si la variante carece
de foto o la URL no responde, muestra un aviso breve y permite guardar sin foto.
Las fotos subidas previamente se conservan cuando se edita la misma variante.
