import { cachedPhotos, isUploadedProductPhoto, phonePhotoForColor } from "./phone-catalog";

interface ProductWithPhoto {
  image?: string | null;
  serialized?: boolean;
  color?: string | null;
  brand?: { name?: string } | null;
  model?: string | null;
  name?: string | null;
}

const localPhotos: [RegExp, string][] = [
  [/galaxy\s*a55/, "galaxy-a55.png"],
  [/galaxy\s*s24\b(?!\s*(ultra|plus|fe|\+))/, "galaxy-s24.png"],
  [/iphone\s*13(?!\s*(pro|mini))/, "iphone-13.jpg"],
  [/redmi\s*note\s*13(?!\s*(pro|5g))/, "redmi-note-13.png"],
  [/(?:moto(?:rola)?\s*)?g84\b/, "moto-g84.png"],
  [/cargador.*25\s*w/, "samsung-25w.png"],
];

export function productPhoto(product: ProductWithPhoto | null | undefined, failedPhotos: ReadonlySet<string>): string {
  if (!product) return "";
  const image = product.image || "";
  if (product.serialized && product.color) {
    const uploaded = isUploadedProductPhoto(image) ? image : "";
    const variant = phonePhotoForColor(product.brand?.name || "", product.model || "", product.color)?.image;
    return [uploaded, variant].find(url => url && !failedPhotos.has(url)) || "";
  }

  const model = `${product.name || ""} ${product.model || ""}`.toLowerCase();
  const local = localPhotos.find(([pattern]) => pattern.test(model));
  return [cachedPhotos.get(image), image, local && "assets/products/" + local[1]]
    .find(url => url && !failedPhotos.has(url)) || "";
}
