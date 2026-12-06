export interface CartLine {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  unitIds: string[];
  serialized: boolean;
}
export function subtotal(lines: CartLine[]) {
  return (
    Math.round(
      lines.reduce((s, l) => s + Math.round(l.price * 100) * l.quantity, 0),
    ) / 100
  );
}
export function validateLine(line: CartLine) {
  if (!Number.isInteger(line.quantity) || line.quantity < 1)
    return "La cantidad debe ser un entero positivo.";
  if (line.price < 0) return "El precio no puede ser negativo.";
  if (line.serialized && line.unitIds.length !== line.quantity)
    return "Seleccione un IMEI por unidad.";
  if (new Set(line.unitIds).size !== line.unitIds.length)
    return "No repita un IMEI.";
  return "";
}
