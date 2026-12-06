import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const db=new PrismaClient();
const pairs=[['FONNO Importaciones · Centro','FONNO Importaciones'],['FONNO Express · Norte','FONNO Express'],['HIO · Sur','HIO'],['Tienda Centro','FONNO Importaciones'],['Tienda Norte','FONNO Express'],['Tienda Sur','HIO']];
try{
 const previous=await db.location.findMany({where:{kind:'STORE',name:{in:pairs.map(p=>p[0])}}});
 if(previous.length){const directory=resolve('../backups/tiendas-sin-zonas-2026-10-19');await mkdir(directory,{recursive:true});await writeFile(join(directory,'nombres-anteriores-'+Date.now()+'.json'),JSON.stringify(previous,null,2),{flag:'wx'});}
 const result=await db.$transaction(async tx=>{
  const actor=await tx.user.findUniqueOrThrow({where:{username:'admin'}});
  for(const [oldName,name]of pairs){
   const location=await tx.location.findUnique({where:{name:oldName}});if(!location)continue;
   if(location.kind!=='STORE')throw new Error('La ubicación no es una tienda.');
   const updated=await tx.location.update({where:{id:location.id},data:{name}});
   await tx.auditLog.create({data:{userId:actor.id,action:'UPDATE',module:'stores',entityId:location.id,before:{name:oldName},after:{name:updated.name}}});
  }
  return tx.location.findMany({where:{kind:'STORE',active:true},select:{id:true,name:true}});
 });
 console.log(JSON.stringify(result,null,2));
}finally{await db.$disconnect();}
