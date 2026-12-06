export interface MemoryVariant {
  ram: string;
  storage: string;
}

export function memoryLabel(product: Partial<MemoryVariant>): string {
  if (!product.storage) return "—";
  return product.ram
    ? `${product.ram} RAM + ${product.storage}`
    : `${product.storage} · RAM pendiente`;
}
