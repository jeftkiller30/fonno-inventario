import "dotenv/config";
import { Prisma, PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const backend = fileURLToPath(new URL("../", import.meta.url));
const backupDirectory = new URL("../../backups/tablas-comerciales-retiradas/", import.meta.url);
const tables = ["Compra", "DetalleCompra", "DevolucionProveedor", "UnidadDevolucionProveedor", "HistorialPrecio"];
const db = new PrismaClient();

try {
  const snapshot = await db.$transaction(async tx => {
    const records = {};
    let hasPurchases = false;
    for (const name of tables) {
      // Identifiers come only from the fixed list above.
      const qualified = `public."${name}"`;
      const [{ exists }] = await tx.$queryRaw`SELECT to_regclass(${qualified}) IS NOT NULL AS "exists"`;
      if (!exists) continue;
      if (name === "Compra") hasPurchases = true;
      const [{ data }] = await tx.$queryRaw(Prisma.sql`
        SELECT COALESCE(json_agg(record), '[]'::json)::text AS data
        FROM ${Prisma.raw(qualified)} AS record
      `);
      if (data !== "[]") records[name] = data;
    }
    if (hasPurchases) {
      const [{ data }] = await tx.$queryRaw`
        SELECT COALESCE(json_agg(relation), '[]'::json)::text AS data
        FROM (SELECT id, "purchaseDetailId" FROM public."UnidadProducto" WHERE "purchaseDetailId" IS NOT NULL) AS relation
      `;
      if (data !== "[]") records.UnidadProductoCompra = data;
    }
    return records;
  }, { isolationLevel: "RepeatableRead", timeout: 20000 });

  if (Object.keys(snapshot).length) {
    await mkdir(backupDirectory, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backup = new URL(`antes-${stamp}-${randomUUID()}.json`, backupDirectory);
    const entries = Object.entries(snapshot).map(([name, records]) => `  ${JSON.stringify(name)}: ${records}`);
    await writeFile(backup, "{\n" + entries.join(",\n") + "\n}\n", { flag: "wx", mode: 0o600 });
    console.log("Respaldo de tablas comerciales: " + fileURLToPath(backup));
  }
} catch (error) {
  console.error("No se pudo preparar el respaldo de la base. Verifica que PostgreSQL esté activo y que la carpeta backups permita escritura.");
  if (error?.code || error?.errorCode) console.error("Código: " + (error.code ?? error.errorCode));
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}

if (!process.exitCode) {
  const prisma = fileURLToPath(new URL("../node_modules/prisma/build/index.js", import.meta.url));
  const migration = spawnSync(process.execPath, [prisma, "migrate", "deploy"], {
    cwd: backend,
    stdio: "inherit",
    windowsHide: true,
  });
  process.exitCode = migration.status ?? 1;
}
