import 'dotenv/config';
import bcrypt from 'bcrypt';
import { db } from '../src/config/db.js';
import { defaultPermissions } from '../src/services/access.js';
const password=process.env.SEED_PASSWORD;if(!password||password.length<12)throw new Error('Configure SEED_PASSWORD (12 caracteres mínimo).');
const names:Record<string,string>={GENERAL:'Administrador general',WAREHOUSE:'Administrador de almacén',MANAGER:'Encargado de tienda',SELLER:'Vendedor'};
await db.$transaction(async tx=>{
 const permissions=[...new Set([...defaultPermissions.GENERAL,'transfers:receive'])];
 for(const code of permissions)await tx.permission.upsert({where:{code},create:{code},update:{}});
 for(const [code,name] of Object.entries(names)){
  const role=await tx.role.upsert({where:{code:code as any},create:{code:code as any,name},update:{}});
  for(const p of code==='GENERAL'?permissions:defaultPermissions[code]){const permission=await tx.permission.findUniqueOrThrow({where:{code:p}});await tx.rolePermission.upsert({where:{roleId_permissionId:{roleId:role.id,permissionId:permission.id}},create:{roleId:role.id,permissionId:permission.id},update:{}});}
 }
 const locations=[];
 for(const [i,name] of ['Almacén Central','FONNO Importaciones','FONNO Express','HIO'].entries()){
  const legacyNames=[['Almacén Central'],['Tienda Centro','FONNO Importaciones · Centro'],['Tienda Norte','FONNO Express · Norte'],['Tienda Sur','HIO · Sur']][i];const legacy=await tx.location.findFirst({where:{name:{in:legacyNames}}});if(legacy&&legacy.name!==name&&!await tx.location.findUnique({where:{name}}))await tx.location.update({where:{id:legacy.id},data:{name}});
  const loc=await tx.location.upsert({where:{name},create:{name,address:['Av. Mariscal Cáceres 450','Jr. 28 de Julio 210','Av. Independencia 830','Av. Los Libertadores 560'][i]+', Huamanga',kind:i===0?'WAREHOUSE':'STORE'},update:{}});locations.push(loc);
  if(i===0)await tx.warehouse.upsert({where:{locationId:loc.id},create:{locationId:loc.id},update:{}});else await tx.store.upsert({where:{locationId:loc.id},create:{locationId:loc.id,manager:i===1?'María Quispe':''},update:{}});
 }
 const roles=await tx.role.findMany();const hash=await bcrypt.hash(password,12);let adminId='';
 for(const [i,code] of Object.keys(names).entries()){
  const username=['admin','almacen','encargado','vendedor'][i];const u=await tx.user.upsert({where:{username},create:{username,email:`${username}@fonno.test`,name:['Jhod','Carlos','María','Ana'][i],surname:['Administrador','Huamán','Quispe','Flores'][i],passwordHash:hash,roleId:roles.find(r=>r.code===code)!.id,locationId:code==='GENERAL'?null:locations[code==='WAREHOUSE'?0:1].id},update:{}});if(i===0)adminId=u.id;
 }
 for(const name of ['Celulares','Cargadores','Audífonos','Protectores','Accesorios'])await tx.category.upsert({where:{name},create:{name},update:{}});
 for(const name of ['Samsung','Apple','Xiaomi','Motorola','Honor','FONNO','JBL'])await tx.brand.upsert({where:{name},create:{name},update:{}});
 const items=[['Samsung Galaxy A55','Samsung',1200,1599],['Samsung Galaxy S24','Samsung',2600,3299],['iPhone 13','Apple',1900,2499],['Xiaomi Redmi Note 13','Xiaomi',650,899],['Motorola G84','Motorola',800,1099],['Cargador USB-C 25W','Samsung',25,59],['Audífonos inalámbricos','FONNO',40,89]];
 for(const [i,item] of items.entries()){
  const brand=await tx.brand.findUniqueOrThrow({where:{name:String(item[1])}}),category=await tx.category.findUniqueOrThrow({where:{name:i<5?'Celulares':i===5?'Cargadores':'Audífonos'}});
  const existing=await tx.product.findUnique({where:{code:`FON-${String(i+1).padStart(4,'0')}`}});if(existing)continue;
  const product=await tx.product.create({data:{code:`FON-${String(i+1).padStart(4,'0')}`,name:String(item[0]),model:String(item[0]),brandId:brand.id,categoryId:category.id,purchasePrice:Number(item[2]),salePrice:Number(item[3]),minStock:5,serialized:i<5}});
  for(const [j,location] of locations.entries()){
   const quantity=j===0?12:j===1?6:j===2?4:3;
   const createdAt=new Date();
   await tx.inventory.create({data:{productId:product.id,locationId:location.id,available:quantity}});
   if(i<5)await tx.productUnit.createMany({data:Array.from({length:quantity},(_,k)=>({productId:product.id,locationId:location.id,imei:`000${String(i).padStart(3,'0')}${String(j).padStart(3,'0')}${String(k+1).padStart(6,'0')}`,serial:`DEMO-${i}-${j}-${k}`,createdAt}))});
   await tx.inventoryMovement.create({data:{productId:product.id,locationId:location.id,userId:adminId,type:'OPENING',quantity,balance:quantity,reference:'SEED-FICTICIO',createdAt}});
  }
 }
 await tx.supplier.upsert({where:{ruc:'20000000001'},create:{ruc:'20000000001',name:'Distribuidora Andina Demo S.A.C.',commercialName:'Andina Demo',phone:'900000001',address:'Lima, Perú'},update:{}});
 await tx.setting.upsert({where:{id:'company'},create:{id:'company',allowStoreTransfers:true},update:{}});
 if(await tx.auditLog.count()===0)await tx.auditLog.create({data:{userId:adminId,action:'SEED',module:'system',entityId:'initial',after:{message:'Datos ficticios de desarrollo'}}});
 if(await tx.notification.count()===0)await tx.notification.create({data:{title:'Revise los niveles mínimos de stock por tienda',type:'LOW_STOCK',reference:'initial'}});
},{timeout:60000});
console.log('Seed completado: cuatro roles, tres tiendas, almacén, productos e IMEI ficticios.');await db.$disconnect();
