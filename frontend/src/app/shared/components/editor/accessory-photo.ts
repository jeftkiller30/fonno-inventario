import { accessoryCatalog, catalogAccessoryPhoto } from "./accessory-photo-catalog";

export interface AccessoryIdentity {
  name?: string;
  model?: string;
  color?: string;
  brandId?: string;
  categoryId?: string;
}

interface AccessoryPhotoRecord extends AccessoryIdentity {
  id?: string;
  serialized?: boolean;
  image?: string;
}

interface LookupOption {
  id: string;
  name: string;
}

export interface AccessorySuggestion {
  key: string;
  name: string;
  brandId: string;
  brand: string;
  categoryId: string;
  category: string;
  color: string;
  search: string;
  image?: string;
}

const catalogImagePath = /^\/assets\/products\/accessories\/[a-z0-9-]+\.(png|jpg|webp)$/;
const uploadedImagePath = /^\/api\/product-images\/[a-f0-9-]{36}\.(jpg|png|webp)$/;

function normalize(value?: string) {
  return (value ?? "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function sameAccessoryIdentity(a: AccessoryIdentity, b?: AccessoryIdentity | null) {
  return !!b && a.brandId === b.brandId && a.categoryId === b.categoryId &&
    normalize(a.name) === normalize(b.name) &&
    normalize(a.color) === normalize(b.color);
}

export function accessoryOptions(
  products: readonly AccessoryPhotoRecord[],
  brands: readonly LookupOption[],
  categories: readonly LookupOption[],
) {
  const options = new Map<string, AccessorySuggestion>();
  const add = (name: string, brand: LookupOption, category: LookupOption, color: string, terms: readonly string[], image?: string) => {
    const key = JSON.stringify([brand.id, category.id, normalize(name), normalize(color)]);
    if (options.has(key)) return;
    options.set(key, {
      key, name, brandId: brand.id, brand: brand.name, categoryId: category.id,
      category: category.name, color, search: normalize([name, brand.name, category.name, color, ...terms].join(" ")), image,
    });
  };
  for (const entry of accessoryCatalog) {
    const brand = brands.find(item => normalize(item.name) === normalize(entry.brand));
    const category = entry.categories
      .map(label => categories.find(item => normalize(item.name) === normalize(label)))
      .find(item => item !== undefined);
    if (brand && category) add(entry.name, brand, category, entry.color, entry.aliases ?? [], entry.image);
  }
  for (const product of products) {
    if (product.serialized !== false || !product.name?.trim()) continue;
    const brand = brands.find(item => item.id === product.brandId);
    const category = categories.find(item => item.id === product.categoryId);
    if (brand && category) add(product.name, brand, category, product.color ?? "", [product.model ?? ""]);
  }
  return [...options.values()];
}

export function isAccessoryPhotoSource(value: string) {
  return /^https?:\/\/[^\s]+$/.test(value) || uploadedImagePath.test(value) || catalogImagePath.test(value);
}

export function automaticAccessoryPhoto(
  identity: AccessoryIdentity,
  labels: { brand: string; category: string },
  products: readonly AccessoryPhotoRecord[],
  failed: ReadonlySet<string>,
  currentId?: string,
) {
  if (!identity.name?.trim() || !identity.brandId || !identity.categoryId) return "";
  const savedPhotos = new Set<string>();
  for (const product of products) {
    if (product.serialized !== false || (currentId && product.id === currentId) ||
        !product.image || !isAccessoryPhotoSource(product.image) ||
        !sameAccessoryIdentity(identity, product)) continue;
    savedPhotos.add(product.image);
  }
  const saved = savedPhotos.size === 1 ? [...savedPhotos][0] : "";
  if (saved && !failed.has(saved)) return saved;

  const catalog = catalogAccessoryPhoto({
    ...labels,
    name: identity.name,
    model: identity.model ?? "",
    color: identity.color ?? "",
  });
  return isAccessoryPhotoSource(catalog) && !failed.has(catalog) ? catalog : "";
}
