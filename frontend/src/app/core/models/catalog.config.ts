export interface Field {
  key: string;

  label: string;

  type?: string;

  required?: boolean;

  lookup?: string;

  min?: number;

  max?: number;

  pattern?: string;

  value?: any;
}

export interface Column {
  key: string;

  label: string;

  type?: string;
}

export interface ModuleConfig {
  title: string;

  subtitle: string;

  singular: string;

  icon: string;

  columns: Column[];

  fields?: Field[];

  operation?: boolean;
}

const col = (key: string, label: string, type?: string): Column => ({
  key,

  label,

  type,
});

const f = (
  key: string,

  label: string,

  type = "text",

  required = true,

  extra: Partial<Field> = {},
): Field => ({ key, label, type, required, ...extra });

const active = f("active", "Activo", "checkbox", false, { value: true });

const name = f("name", "Nombre");

const contact = [
  f("phone", "Teléfono", "tel", false),

  f("email", "Correo electrónico", "email", false),

  f("address", "Dirección", "text", false),

  active,
];

export const modules: Record<string, ModuleConfig> = {
  replenishments: {
    title: "Reposiciones",
    subtitle: "Solicita productos al almacén y consulta su aprobación.",
    singular: "solicitud de reposición",
    icon: "package-plus",
    columns: [
      col("product.name", "Producto"),
      col("location.name", "Tienda"),
      col("quantity", "Cantidad"),
      col("reason", "Motivo"),
      col("status", "Estado", "status"),
      col("resolution", "Respuesta"),
      col("createdAt", "Fecha", "date"),
    ],
    fields: [
      f("productId", "Producto", "select", true, { lookup: "products" }),
      f("locationId", "Tienda", "select", true, { lookup: "ownStores" }),
      f("quantity", "Cantidad", "number", true, { min: 1, value: 1 }),
      f("reason", "Motivo", "textarea"),
    ],
  },

  "stock-counts": {
    title: "Conteos físicos",
    subtitle:
      "Compara las unidades encontradas con el stock registrado y confirma las diferencias.",
    singular: "conteo físico",
    icon: "boxes",
    columns: [
      col("product.name", "Producto"),
      col("location.name", "Local"),
      col("expected", "Disponible registrado"),
      col("counted", "Contado"),
      col("difference", "Diferencia"),
      col("status", "Estado", "status"),
      col("reason", "Motivo"),
      col("createdAt", "Fecha", "date"),
    ],
    fields: [
      f("productId", "Producto", "select", true, { lookup: "products" }),
      f("locationId", "Local", "select", true, { lookup: "ownLocations" }),
      f("counted", "Unidades disponibles contadas", "number", true, {
        min: 0,
        value: 0,
      }),
      f(
        "imeis",
        "IMEI encontrados (uno por línea; solo celulares)",
        "textarea",
        false,
      ),
      f("reason", "Motivo del conteo", "textarea"),
    ],
  },

  products: {
    title: "Productos",

    subtitle: "Tu catálogo de celulares y accesorios, siempre actualizado.",

    singular: "producto",

    icon: "smartphone",

    columns: [
      col("code", "Código"),

      col("name", "Producto"),

      col("color", "Color"),
      col("storage", "RAM y almacenamiento", "memory"),
      col("brand.name", "Marca"),

      col("category.name", "Categoría"),


      col("minStock", "Mínimo"),

      col("active", "Estado", "status"),
    ],

    fields: [
      f("code", "Código"),

      name,

      f("model", "Modelo"),

      f("color", "Color (celulares)", "text", false),

      f("storage", "Capacidad de RAM y almacenamiento (celulares)", "text", false),

      f("initialImei", "IMEI inicial (celulares)", "text", false, {
        pattern: "^\\d{15}$",
      }),

      f("initialLocationId", "Almacén de ingreso inicial", "select", false, {
        lookup: "initialLocations",
      }),

      f("categoryId", "Categoría", "select", true, { lookup: "categories" }),

      f("brandId", "Marca", "select", true, { lookup: "brands" }),


      f("minStock", "Stock mínimo", "number", true, { min: 0, value: 5 }),

      f("description", "Descripción", "textarea", false),

      f("image", "URL de imagen", "url", false),

      f("serialized", "Controlar por IMEI", "checkbox", false, { value: true }),

      active,
    ],
  },

  categories: {
    title: "Categorías",

    subtitle: "Organiza el catálogo por tipo de producto.",

    singular: "categoría",

    icon: "boxes",

    columns: [col("name", "Categoría"), col("active", "Estado", "status")],

    fields: [name, active],
  },

  brands: {
    title: "Marcas",

    subtitle: "Marcas disponibles en FONNO.",

    singular: "marca",

    icon: "tag",

    columns: [col("name", "Marca"), col("active", "Estado", "status")],

    fields: [name, active],
  },

  inventory: {
    title: "Inventario",

    subtitle: "Disponibilidad real por producto y ubicación.",

    singular: "inventario",

    icon: "boxes",

    columns: [
      col("product.code", "Código"),

      col("product.name", "Producto"),

      col("location.name", "Ubicación"),

      col("available", "Disponible"),

      col("reserved", "Reservado"),

      col("product.minStock", "Mínimo"),

      col("updatedAt", "Actualizado", "date"),
    ],
  },

  "product-units": {
    title: "IMEI y unidades",

    subtitle: "Trazabilidad individual de los celulares.",

    singular: "unidad",

    icon: "scan-line",

    columns: [
      col("imei", "IMEI"),
      col("imei2", "IMEI 2"),

      col("product.name", "Producto"),

      col("serial", "Serie"),

      col("location.name", "Ubicación"),

      col("status", "Estado", "status"),

      col("createdAt", "Ingreso", "date"),
    ],
  },

  movements: {
    title: "Kardex y movimientos",

    subtitle: "Entradas, salidas y saldo disponible después de cada operación.",

    singular: "movimiento",

    icon: "history",

    columns: [
      col("createdAt", "Fecha", "date"),

      col("product.name", "Producto"),

      col("location.name", "Ubicación"),

      col("type", "Tipo", "status"),

      col("quantity", "Movimiento"),

      col("balance", "Saldo"),

      col("reference", "Documento"),

      col("user.name", "Usuario"),
    ],
  },

  warehouses: {
    title: "Almacén Central",

    subtitle: "Recepción, abastecimiento y control del almacén.",

    singular: "almacén",

    icon: "warehouse",

    columns: [
      col("name", "Almacén"),

      col("address", "Dirección"),

      col("active", "Estado", "status"),
    ],
  },

  stores: {
    title: "Tiendas",

    subtitle: "Las tres tiendas de FONNO Importaciones.",

    singular: "tienda",

    icon: "store",

    columns: [
      col("name", "Tienda"),

      col("address", "Dirección"),

      col("store.manager", "Encargado"),

      col("active", "Estado", "status"),
    ],

    fields: [
      name,

      f("address", "Dirección"),

      f("manager", "Encargado", "text", false),

      active,
    ],
  },

  suppliers: {
    title: "Proveedores",

    subtitle: "Contactos y abastecimiento para tu negocio.",

    singular: "proveedor",

    icon: "truck",

    columns: [
      col("ruc", "RUC"),

      col("name", "Razón social"),

      col("commercialName", "Nombre comercial"),

      col("phone", "Teléfono"),

      col("active", "Estado", "status"),
    ],

    fields: [
      f("ruc", "RUC", "text", true, { pattern: "^\\d{11}$" }),

      f("name", "Razón social"),

      f("commercialName", "Nombre comercial", "text", false),

      ...contact,
    ],
  },

  transfers: {
    title: "Transferencias",

    subtitle: "Envía y recibe productos entre ubicaciones.",

    singular: "transferencia",

    icon: "arrow-left-right",

    operation: true,

    columns: [
      col("number", "Documento"),

      col("origin.name", "Origen"),

      col("destination.name", "Destino"),

      col("status", "Estado", "status"),

      col("createdAt", "Fecha", "date"),
    ],
  },

  users: {
    title: "Usuarios",

    subtitle: "Accesos, roles y asignación de tiendas.",

    singular: "usuario",

    icon: "users",

    columns: [
      col("name", "Nombre"),

      col("username", "Usuario"),

      col("role.name", "Rol"),

      col("location.name", "Ubicación"),

      col("active", "Activo", "status"),

      col("blocked", "Bloqueado", "boolean"),

      col("lastLogin", "Último acceso", "date"),
    ],

    fields: [
      name,

      f("surname", "Apellidos"),

      f("dni", "DNI", "text", false, { pattern: "^\\d{8}$" }),

      f("username", "Usuario"),

      f("email", "Correo", "email"),

      f("password", "Contraseña (mín. 12 caracteres)", "password", false, {
        min: 12,
      }),

      f("roleId", "Rol", "select", true, { lookup: "roles" }),

      f("locationId", "Tienda / almacén", "select", false, {
        lookup: "locations",
      }),

      active,

      f("blocked", "Bloquear acceso", "checkbox", false, { value: false }),
    ],
  },

  roles: {
    title: "Roles y permisos",

    subtitle: "Administra los permisos de cada rol.",

    singular: "rol",

    icon: "shield-check",

    columns: [col("name", "Rol"), col("code", "Código")],
  },

  audit: {
    title: "Auditoría",

    subtitle: "Registro de las acciones importantes del sistema.",

    singular: "registro de auditoría",

    icon: "history",

    columns: [
      col("createdAt", "Fecha", "date"),

      col("user.name", "Usuario"),

      col("action", "Acción", "status"),

      col("module", "Módulo"),

      col("entityId", "Registro"),

      col("ip", "IP"),
    ],
  },

  notifications: {
    title: "Notificaciones",

    subtitle: "Avisos de inventario y operaciones.",

    singular: "notificación",

    icon: "bell",

    columns: [
      col("title", "Notificación"),

      col("location.name", "Ubicación"),

      col("createdAt", "Fecha", "date"),
    ],
  },

  settings: {
    title: "Configuración",

    subtitle: "Datos de la empresa y reglas generales de operación.",

    singular: "configuración",

    icon: "settings",

    columns: [
      col("name", "Empresa"),

      col("address", "Dirección"),

      col("documentPrefix", "Prefijo"),
    ],

    fields: [
      name,

      f("ruc", "RUC", "text", false, { pattern: "^\\d{11}$" }),

      f("address", "Dirección"),

      f("phone", "Teléfono", "tel", false),

      f("email", "Correo", "email", false),

      f("logo", "Logo (URL)", "url", false),

      f("minStock", "Stock mínimo predeterminado", "number", true, { min: 0 }),

      f("documentPrefix", "Prefijo de documentos", "text", true, {
        pattern: "^[A-Z0-9-]{1,12}$",
      }),

      f(
        "allowStoreTransfers",

        "Permitir transferencias entre tiendas",

        "checkbox",

        false,
      ),
    ],
  },
};

export const statusLabels: Record<string, string> = {
  REQUESTED: "Traslado solicitado",
  REQUEST_TRANSFER: "Solicitud de traslado",
  DECLINE_TRANSFER_REQUEST: "Solicitud de traslado rechazada",
  MISSING: "No encontrado en conteo",

  ISSUED: "Emitido por proveedor",

  USED: "Utilizada",

  PHYSICAL_COUNT: "Ajuste por conteo físico",

  WARRANTY_REPLACEMENT: "Cambio por garantía",

  AVAILABLE: "Disponible",

  RESERVED: "Reservado",

  TRANSFERRED: "En traslado",

  SOLD: "Vendido",

  RETURNED: "Devolución",

  WARRANTY: "Garantía",

  DEFECTIVE: "Defectuoso",

  PENDING: "Pendiente",

  SENT: "Enviada",

  RECEIVED: "Recibida",

  REJECTED: "Rechazada",

  CANCELLED: "Cancelada",

  ACTIVE: "Activa",

  EXPIRED: "Vencida",

  CONVERTED: "Convertida en venta",

  PAID: "Pagada",

  REGISTERED: "Registrada",

  IN_REVIEW: "En revisión",

  APPROVED: "Aprobada",

  FINALIZED: "Finalizada",

  SALE: "Venta",

  PURCHASE: "Ingreso de inventario",
  SUPPLIER_RETURN: "Salida de inventario",
  INITIAL_RECEIPT: "Ingreso inicial",

  OPENING: "Saldo inicial",

  TRANSFER_OUT: "Salida por traslado",
  EXTERNAL_SALE_OUT: "Salida por venta externa",

  TRANSFER_IN: "Ingreso por traslado",

  TRANSFER_REVERT: "Traslado revertido",

  RESERVE: "Reserva",

  LOGIN: "Inicio de sesión",

  CREATE: "Creación",

  UPDATE: "Edición",

  PAYMENT: "Pago",
};

export function valueAt(row: any, key: string): any {
  return key.split(".").reduce((r, k) => r?.[k], row);
}
