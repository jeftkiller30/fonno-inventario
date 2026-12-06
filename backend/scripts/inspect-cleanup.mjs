import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { spawnSync } from 'node:child_process';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
const db = new PrismaClient();
const backup = resolve('../../limpieza-inventario-2026-10-18/postgresql');
const names = ['Venta','DetalleVenta','UnidadVenta','Pago','Cliente','Reserva','Devolucion','Garantia','AutorizacionDescuento','Comprobante'];
try {
  const counts = {};
  for (const name of names) {
    const exists = await db.$queryRawUnsafe('SELECT to_regclass($1)::text AS name', 'public."'+name+'"');
    counts[name] = exists[0].name ? Number((await db.$queryRawUnsafe('SELECT count(*) AS n FROM public."'+name+'"'))[0].n) : null;
  }
  const totals = { products: await db.product.count(), units: await db.productUnit.count(), inventory: await db.inventory.aggregate({_sum:{available:true,reserved:true}}), transfers: await db.transfer.count() };
  console.log(JSON.stringify({tables: counts, inventory:totals}, null, 2));
  if (process.argv.includes('--backup')) {
    await mkdir(backup,{recursive:true});
    const url=new URL(process.env.DATABASE_URL);
    const env={...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGDATABASE:decodeURIComponent(url.pathname.slice(1))};
    const dump=join(backup,'fonno_inventory-antes-limpieza.dump');
    try {await stat(dump); throw new Error('El respaldo ya existe; no se sobrescribe.');} catch(e){if(e.code!=='ENOENT')throw e;}
    const result=spawnSync('C:/Program Files/PostgreSQL/17/bin/pg_dump.exe',['--format=custom','--file',dump],{env,encoding:'utf8',windowsHide:true});
    if(result.status!==0)throw new Error(result.stderr||'Fallo pg_dump');
    const verify=spawnSync('C:/Program Files/PostgreSQL/17/bin/pg_restore.exe',['--list',dump],{encoding:'utf8',windowsHide:true});
    if(verify.status!==0)throw new Error('No se pudo verificar el respaldo.');
    await writeFile(join(backup,'inventario-antes.json'),JSON.stringify({tables:counts,inventory:totals},null,2));
    console.log('Respaldo completo verificado: '+dump+' ('+(await stat(dump)).size+' bytes)');
  }
} finally {await db.$disconnect();}
