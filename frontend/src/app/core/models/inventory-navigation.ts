export const inventoryNavigation = [
  ["inventory", "Stock", "inventory:read"],
  ["product-units", "IMEI y unidades", "product-units:read"],
  ["movements", "Kardex", "inventory:read"],
  ["stock-outs", "Salidas de stock", "inventory:read"],
] as const;
