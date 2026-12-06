import catalog from "./phone-models.json";
import applePhotos from "./phone-photos-apple.json";
import androidPhotos from "./phone-photos-android.json";
import motorolaPhotos from "./phone-photos-motorola.json";
import samsungPhotos from "./phone-photos-samsung.json";
import xiaomiSupplement from "./phone-photos-xiaomi-supplement.json";
import { MemoryVariant } from "../../../core/models/product-memory";

interface CatalogEntry {
  model: string;
  year: number;
  color: string[];
  storage: string[];
  memory: MemoryVariant[];
  memorySource: string;
  photo: string;
  source: string;
  cached?: string;
  aliases?: string[];
}

const byBrand: Record<string, CatalogEntry[]> = catalog;

export const phones = Object.entries(byBrand).flatMap(([brand, entries]) =>
  entries.map(entry => ({ ...entry, brand, aliases: entry.aliases ?? [] })),
);

export const cachedPhotos = new Map(
  phones.flatMap(phone => phone.cached ? [[phone.photo, phone.cached] as const] : []),
);

interface ColorPhoto {
  image: string;
  source: string;
}

type BrandPhotos = Record<string, Record<string, ColorPhoto>>;

const originalXiaomiPhotos: BrandPhotos = androidPhotos.Xiaomi;
const xiaomiPhotos = { ...originalXiaomiPhotos };
for (const [model, variants] of Object.entries(xiaomiSupplement)) {
  xiaomiPhotos[model] = { ...originalXiaomiPhotos[model], ...variants };
}

export const colorPhotos: Record<string, BrandPhotos> = {
  apple: applePhotos,
  honor: androidPhotos.Honor,
  motorola: motorolaPhotos,
  samsung: samsungPhotos,
  xiaomi: xiaomiPhotos,
};

export function phonePhotoForColor(brand: string, model: string, color: string): ColorPhoto | undefined {
  return colorPhotos[brand.trim().toLowerCase()]?.[model]?.[color];
}

export function isUploadedProductPhoto(url: string): boolean {
  return url.startsWith("/api/product-images/");
}
