import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {spawnSync} from 'node:child_process';
import {mkdir,stat,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {move} from '../dist/src/services/stock.js';
import {audit} from '../dist/src/services/audit.js';
const db=new PrismaClient();
const pairs=[['Tienda Centro','FONNO Importaciones'],['Tienda Norte','FONNO Express'],['Tienda Sur','HIO']];
const testNames=['PRUEBA IP03 - Almacen','PRUEBA IP03 - Tienda'];
const apply=process.argv.includes('--apply'),removeStock=process.argv.includes('--remove-stock');
try {
 if(!apply||!removeStock)throw new Error('Usar --apply --remove-stock únicamente con autorización de baja de accesorios.');
 const backup=resolve('../backups/tiendas-2026-10-19');await mkdir(backup,{recursive:true});
 const file=join(backup,'antes-tiendas.dump');
 try{await stat(file);}catch(e){
  if(e.code!=='ENOENT')throw e;
  const url=new URL(process.env.DATABASE_URL);const env={...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGDATABASE:url.pathname.slice(1)};
  const result=spawnSync('C:/Program Files/PostgreSQL/17/bin/pg_dump.exe',['--format=custom','--file',file],{env,encoding:'utf8',windowsHide:true});if(result.status!==0)throw new Error(result.stderr);
  if(spawnSync('C:/Program Files/PostgreSQL/17/bin/pg_restore.exe',['--list',file],{windowsHide:true}).status!==0)throw new Error('Respaldo inválido');
 }
 const result=await db.$transaction(async tx=>{
  const actor=await tx.user.findUniqueOrThrow({where:{username:'admin'},include:{role:true}});
  if(actor.role.code!=='GENERAL')throw new Error('Se requiere administrador general.');
  const a={id:actor.id,role:'GENERAL',permissions:[]};
  const before=await tx.inventory.aggregate({_sum:{available:true,reserved:true}});
  const unitsBefore=await tx.productUnit.count();
  const archived=[];const removedProducts=[];let removed=0;
  for(const name of testNames){
   const origin=await tx.location.findUnique({where:{name}});if(!origin?.active)continue;
   if(await tx.transfer.count({where:{OR:[{originId:origin.id},{destinationId:origin.id}],status:{in:['PENDING','SENT']}}}))throw new Error('Hay transferencias pendientes en '+name);
   const stocks=await tx.inventory.findMany({where:{locationId:origin.id},include:{product:true}});
   if(stocks.some(s=>s.reserved))throw new Error('Hay reservas en '+name);
   const positive=stocks.filter(s=>s.available>0);
   if(removeStock&&positive.length){
    for(const s of positive){
     if(s.product.serialized||!['IP03-CABLE','IP03-CARGADOR'].includes(s.product.code))throw new Error('Solo se eliminan los dos accesorios de prueba identificados.');
     if(await tx.inventory.count({where:{productId:s.productId,locationId:{not:origin.id},OR:[{available:{gt:0}},{reserved:{gt:0}}]}}))throw new Error('El accesorio tiene stock en otra ubicación.');
     await move(tx,a,s.productId,origin.id,-s.available,0,'TEST_STOCK_REMOVAL','BAJA-PRUEBA-IP03-2026-10-19');removed+=s.available;
     const product=await tx.product.update({where:{id:s.productId},data:{active:false}});removedProducts.push(product.name);
     await audit(tx,actor.id,'DEACTIVATE','products',product.id,s.product,product);
    }
   }
   await tx.location.update({where:{id:origin.id},data:{active:false}});
   await audit(tx,actor.id,'ARCHIVE','locations',origin.id,origin,{...origin,active:false});archived.push(name);
  }
  for(const [oldName,newName] of pairs){
   const old=await tx.location.findUnique({where:{name:oldName}});if(!old)continue;
   const updated=await tx.location.update({where:{id:old.id},data:{name:newName}});
   await audit(tx,actor.id,'UPDATE','stores',old.id,old,updated);
  }
  const after=await tx.inventory.aggregate({_sum:{available:true,reserved:true}});
  if(after._sum.available!==before._sum.available-removed||after._sum.reserved!==before._sum.reserved||unitsBefore!==await tx.productUnit.count())throw new Error('La baja no coincide con el stock autorizado.');
  const stores=await tx.location.findMany({where:{kind:'STORE',active:true},select:{id:true,name:true}});
  if(stores.length!==3)throw new Error('Se esperaban tres tiendas activas.');
  return {archived,removed,removedProducts,stores,stock:after._sum,units:unitsBefore};
 },{isolationLevel:'Serializable',timeout:30000});
 await writeFile(join(backup,'resultado.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{await db.$disconnect();}
