import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { resolve, join, basename } from 'node:path';
const db=new PrismaClient();
const backup=resolve('../../limpieza-inventario-2026-10-18');
const tables=['Producto','UnidadProducto','Inventario','Compra','DetalleCompra','Transferencia','DetalleTransferencia','UnidadTransferencia','MovimientoInventario'];
try {
  const fingerprints={};
  for(const name of tables){
    const rows=await db.$queryRawUnsafe('SELECT * FROM public."'+name+'"');
    // Únicamente esta relación de ventas se retira de UnidadProducto.
    const canonical=rows.map(row=>{const copy={...row};delete copy.saleDetailId;return JSON.stringify(Object.fromEntries(Object.entries(copy).sort(([a],[b])=>a.localeCompare(b))));}).sort();
    fingerprints[name]={count:rows.length,sha256:createHash('sha256').update(JSON.stringify(canonical)).digest('hex')};
  }
  const file=join(backup,'postgresql','huellas-inventario.json');
  await mkdir(join(backup,'postgresql'),{recursive:true});
  if(process.argv.includes('--before')){
    await writeFile(file,JSON.stringify(fingerprints,null,2),{flag:'wx'});
    console.log('Huellas del inventario guardadas.');
  } else {
    const before=JSON.parse(await readFile(file,'utf8'));
    if(JSON.stringify(before)!==JSON.stringify(fingerprints))throw new Error('El inventario cambió durante la limpieza; revisar huellas antes de continuar.');
    const removed=['Venta','DetalleVenta','UnidadVenta','Pago','Cliente','Reserva','Devolucion','Garantia','AutorizacionDescuento','Comprobante'];
    for(const name of removed){const rows=await db.$queryRawUnsafe('SELECT to_regclass($1)::text AS name','public."'+name+'"');if(rows[0].name)throw new Error('Aún existe '+name);}
    console.log('Las diez tablas de ventas fueron retiradas. Inventario, IMEI, compras, transferencias y movimientos: idénticos al respaldo previo.');
  }
  const imageRows=await db.product.findMany({select:{image:true}});
  const logo=await db.setting.findUnique({where:{id:'company'},select:{logo:true}});
  const used=new Set([...imageRows.map(p=>p.image),logo?.logo||'']);
  const staleAssets=['earth-day.jpg','earth-night.png','peru-relieve.png'];
  if([...used].some(url=>staleAssets.some(name=>url.includes(name))))throw new Error('Una imagen antigua sigue referenciada en PostgreSQL; revisar antes de cerrar la limpieza.');
  const directory=resolve('uploads/products');
  let files=[];try{files=await readdir(directory);}catch(e){if(e.code!=='ENOENT')throw e;}
  let archived=0;
  for(const name of files){
    if(name!==basename(name)||!/^[-a-f0-9]{36}\.(jpg|png|webp)$/.test(name))continue;
    if([...used].some(url=>url.includes('/api/product-images/'+name)))continue;
    const path=join(directory,name);
    if(!(await stat(path)).isFile())continue;
    if(process.argv.includes('--archive-images')){
      const destination=join(backup,'imagenes-productos-sin-uso');await mkdir(destination,{recursive:true});
      const target=join(destination,name);try{await stat(target);throw new Error('No se sobrescribe una imagen ya archivada.');}catch(e){if(e.code!=='ENOENT')throw e;}
      await rename(path,target);archived++;
    }
  }
  console.log(JSON.stringify({imagenesProductosReferenciadas:imageRows.filter(p=>p.image).length,imagenesHuerfanasArchivadas:archived}));
}finally{await db.$disconnect();}
