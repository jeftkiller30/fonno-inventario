# Registro de celulares y accesorios

Productos ofrece dos opciones: Registrar celular y Registrar accesorio. Cada fila indica su tipo a partir de `serialized`, conservando los registros existentes.

Los celulares requieren modelo, color, capacidad, un IMEI de 15 dígitos y un almacén activo autorizado. Al guardar se crea una unidad y su entrada inicial en inventario. Los siguientes equipos se ingresan mediante la recepción de Compras.

Los accesorios no muestran IMEI ni capacidad. Modelo / compatibilidad y color son opcionales. El stock inicial admite entre 0 y 100000 unidades enteras. Si es mayor que cero, se debe seleccionar un almacén activo autorizado. La creación del producto, sus existencias y el movimiento INITIAL_RECEIPT se ejecutan en la misma transacción. Un stock inicial de cero permite crear únicamente el catálogo.

Al editar se conserva el tipo y no se vuelve a solicitar ni ingresar stock inicial. Las categorías se filtran según el tipo, conservando la categoría de registros existentes. Se mantiene la selección de imágenes y su carga persistente.

Validación: compilación y lint de frontend y backend; 46 pruebas frontend, incluidas ambas variantes del formulario; prueba del servicio de registro con transacción simulada para comprobar cantidades, unidades, movimientos y rechazo de entradas inválidas. Revisión visual de ambos formularios en localhost. Esta verificación no crea productos de prueba en la base activa.
