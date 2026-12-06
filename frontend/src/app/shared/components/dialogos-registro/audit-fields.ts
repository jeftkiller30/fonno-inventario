import { modules, statusLabels } from "../../../core/models/catalog.config";

const fieldNames: Record<string, string> = {
  id: "Identificador",
  productId: "Código interno del producto",
  locationId: "Código interno de la ubicación",
  userId: "Código interno del usuario",
  roleId: "Código interno del rol",
  brandId: "Código interno de la marca",
  categoryId: "Código interno de la categoría",
  originId: "Código interno del origen",
  destinationId: "Código interno del destino",
  unitId: "Código interno de la unidad",
  unitIds: "Unidades contadas",
  availableUnitIds: "Unidades disponibles",
  permissionIds: "Permisos asignados",
  name: "Nombre",
  surname: "Apellidos",
  code: "Código",
  phone: "Teléfono",
  address: "Dirección",
  email: "Correo",
  username: "Nombre de usuario",
  active: "Activo",
  blocked: "Bloqueado",
  description: "Descripción",
  model: "Modelo",
  color: "Color",
  storage: "Almacenamiento",
  ram: "RAM",
  imei: "IMEI 1",
  imei2: "IMEI 2",
  serialized: "Control por IMEI",
  image: "Imagen",
  status: "Estado",
  quantity: "Cantidad",
  counted: "Unidades contadas",
  expected: "Stock registrado",
  difference: "Diferencia",
  available: "Stock disponible",
  reserved: "Stock reservado",
  minStock: "Stock mínimo",
  resolution: "Resolución",
  reason: "Motivo",
  number: "Número de documento",
  notes: "Observaciones",
  discrepancy: "Diferencia de recepción",
  discrepancyResolved: "Diferencia resuelta",
  externalReference: "Referencia externa",
  product: "Producto",
  location: "Ubicación",
  user: "Usuario",
  role: "Rol",
  details: "Productos del documento",
  createdAt: "Fecha de registro",
  updatedAt: "Última actualización",
  inventoryVersion: "Fecha del saldo de referencia",
  lastLogin: "Último acceso",
  value: "Valor registrado",
};

const reserved = new Set(["id", "createdAt", "updatedAt", "inventoryVersion"]);
const dateFields = new Set(["createdAt", "updatedAt", "inventoryVersion", "lastLogin"]);
const dateFormat = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "America/Lima",
});

function label(key: string) {
  if (Object.hasOwn(fieldNames, key)) return fieldNames[key];
  const words = key.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function sensitive(key: string) {
  return /password|contrase(?:ñ|n)a|^token$|secret/i.test(key);
}

interface FieldValue {
  name: string;
  value: string;
  technical: boolean;
  raw: string | undefined;
}

function flatten(value: unknown) {
  const fields = new Map<string, FieldValue>();
  const add = (path: string[], data: unknown) => {
    const key = path.at(-1) ?? "value";
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const entries = Object.entries(data);
      if (entries.length) {
        for (const [name, entry] of entries) {
          if (!sensitive(name)) add([...path, name], entry);
        }
        return;
      }
    }
    if (Array.isArray(data) && data.some(item => item && typeof item === "object")) {
      data.forEach((item, index) => add([...path, String(index + 1)], item));
      return;
    }
    let display = "—";
    if (typeof data === "boolean") display = data ? "Sí" : "No";
    else if (typeof data === "number") display = String(data);
    else if (Array.isArray(data)) display = data.length ? data.join(", ") : "Sin elementos";
    else if (typeof data === "string" && data.trim()) {
      display = data;
      if (dateFields.has(key) && Number.isFinite(Date.parse(data))) display = dateFormat.format(new Date(data));
      else if (["status", "type", "action"].includes(key) && Object.hasOwn(statusLabels, data)) display = statusLabels[data];
    }
    fields.set(JSON.stringify(path), {
      name: (path.length ? path : ["value"]).map(label).join(" / "),
      value: display,
      technical: reserved.has(key) || /Ids?$/.test(key),
      raw: display === "—" ? undefined : JSON.stringify(data),
    });
  };
  if (value !== null && value !== undefined) add([], value);
  return fields;
}

export function auditModuleName(module: string) {
  if (module === "auth") return "Acceso al sistema";
  if (module === "stock-outs") return "Salidas de stock";
  return Object.hasOwn(modules, module) ? modules[module].title : module || "—";
}

export function auditFields(before: unknown, after: unknown) {
  const previous = flatten(before);
  const next = flatten(after);
  return Array.from(new Set([...next.keys(), ...previous.keys()]), key => {
    const oldValue = previous.get(key);
    const newValue = next.get(key);
    const field = newValue ?? oldValue!;
    return {
      key,
      name: field.name,
      before: oldValue?.value ?? "—",
      after: newValue?.value ?? "—",
      changed: oldValue?.raw !== newValue?.raw,
      technical: field.technical,
    };
  });
}
