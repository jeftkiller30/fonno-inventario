import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { check } from "../utils/errors.js";

export const productImageDirectory = resolve("uploads", "products");
const maximumBytes = 512 * 1024;

export function decodeProductImage(image: string) {
  check(typeof image === "string" && image.length <= 700000, "La imagen supera el tamaño permitido.", 413);
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
  check(match && match[2].length % 4 === 0, "Seleccione una imagen JPG, PNG o WebP válida.");
  const data = Buffer.from(match[2], "base64");
  check(data.length > 0 && data.length <= maximumBytes, "La imagen supera el tamaño permitido.", 413);
  const format = match[1];
  const valid = format === "jpeg"
    ? data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : format === "png"
      ? data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  check(valid, "El archivo no corresponde a una imagen válida.");
  return { data, extension: format === "jpeg" ? "jpg" : format };
}

export async function storeProductImage(image: string) {
  const { data, extension } = decodeProductImage(image);
  await mkdir(productImageDirectory, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  await writeFile(join(productImageDirectory, filename), data, { flag: "wx" });
  return { url: `/api/product-images/${filename}` };
}
