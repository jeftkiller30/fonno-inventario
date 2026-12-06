import { retiredModules } from "./inventory-scope.js";
import { move } from './stock.js';

import bcrypt from 'bcrypt';

import { db,transaction } from '../config/db.js';
import type { Tx } from '../config/db.js';
import type { Prisma } from '@prisma/client';

import { check } from '../utils/errors.js';

import type { Actor } from '../types/auth.js';

import { hasAssignedLocation, inventoryLocationWhere, locationWhere, managesAllTransfers, scoped, locationAccess } from './access.js';

import { schemas } from '../validators/schemas.js';

import { audit } from './audit.js';

export const safeUser={id:true,name:true,surname:true,dni:true,username:true,email:true,role:true,locationId:true,location:true,active:true,blocked:true,lastLogin:true,createdAt:true,updatedAt:true};

const productInclude={category:true,brand:true};
const isJbl = (name: string) => name.trim().toLowerCase() === 'jbl';

const transferInclude = { origin: true, destination: true, details: {
  include: { product: true, units: { include: { unit: true } } },
} } as const;
type TransferWithDetails = Prisma.TransferGetPayload<{ include: typeof transferInclude }>;

function scopedTransfer(row: TransferWithDetails) {
  const location = ({ id, name, kind }: TransferWithDetails["origin"]) => ({ id, name, kind });
  const verifyOrigin = row.status === "PENDING" || row.status === "CANCELLED";
  return {
    ...row,
    origin: location(row.origin),
    destination: location(row.destination),
    details: row.details.map(detail => ({
      ...detail,
      units: detail.units
        .filter(({ unit }) => unit.productId === detail.productId &&
          (!verifyOrigin || unit.locationId === row.originId))
        .map(({ unit, ...link }) => ({ ...link, unit: { id: unit.id, imei: unit.imei, imei2: unit.imei2 } })),
    })),
  };
}

export const config:Record<string,any>={

 products:{model:'product',search:['name','code','model'],include:productInclude},categories:{model:'category',search:['name']},brands:{model:'brand',search:['name']},

 suppliers:{model:'supplier',search:['name','ruc','commercialName']},

 users:{model:'user',search:['name','username','email'],select:safeUser},roles:{model:'role',search:['name'],include:{permissions:{where:{permission:{NOT:retiredModules.map(module=>({code:{startsWith:module+":"}}))}},include:{permission:true}}},sort:'name'},

 stores:{model:'location',where:{kind:'STORE',active:true},search:['name','address'],include:{store:true}},warehouses:{model:'location',where:{kind:{in:['WAREHOUSE','STORE']},active:true},search:['name'],include:{warehouse:true}},

 inventory:{model:'inventory',scope:'location',where:{product:{active:true},location:{active:true}},search:[],include:{product:{include:productInclude},location:true},sort:'updatedAt'},

 'product-units':{model:'productUnit',scope:'location',search:['imei','imei2','serial'],include:{product:true,location:true}},

 movements:{model:'inventoryMovement',scope:'location',search:['type','reference'],include:{product:true,location:true,user:{select:{name:true}}}},




 transfers:{model:'transfer',scope:'transfer',search:['number'],include:transferInclude},




 audit:{model:'auditLog',where:{module:{notIn:retiredModules}},search:['action','module'],include:{user:{select:{name:true}}}},

 notifications:{model:'notification',where:{type:{not:'PURCHASE'}},scope:'notification',search:['title'],include:{location:true}},settings:{model:'setting',search:['name'],sort:'updatedAt'}

};

function filters(a:Actor,module:string,q:any){

 check(Object.hasOwn(config,module),'Módulo no encontrado.',404);const c=config[module];const AND:any[]=[c.where||{}];

 const allTransferLocations = managesAllTransfers(a) && ['transfers', 'product-units'].includes(module);
 if (module === 'inventory') AND.push(inventoryLocationWhere(a));
 if (scoped(a)) {
   if (c.scope === 'location' && module !== 'inventory' && !allTransferLocations) AND.push(locationWhere(a));
   if (c.scope === 'sale') AND.push({ sale: locationWhere(a) });
   if (c.scope === 'transfer' && !allTransferLocations) AND.push({
     OR: [{ originId: a.locationId || 'none' }, { destinationId: a.locationId || 'none' }],
   });
   if (c.scope === 'notification') AND.push({ OR: [{ locationId: a.locationId || 'none' }, { locationId: null }] });
   if (module === 'warehouses' || module === 'stores') AND.push({ id: a.locationId || 'none' });
 }

 if (q.locationId) {
   const locationId = String(q.locationId);
   if (module !== 'inventory' && !allTransferLocations) locationAccess(a, locationId);
   if (c.scope === 'location') AND.push({ locationId });
   if (c.scope === 'sale') AND.push({ sale: { locationId } });
   if (c.scope === 'transfer') AND.push({ OR: [{ originId: locationId }, { destinationId: locationId }] });
 }

 if(q.search){const search=String(q.search).slice(0,150);if(module==='product-units')AND.push({OR:[{imei:{contains:search}},{imei2:{contains:search}},{serial:{contains:search,mode:'insensitive'}},{product:{OR:[{name:{contains:search,mode:'insensitive'}},{model:{contains:search,mode:'insensitive'}}]}}]});else if(c.search.length)AND.push({OR:c.search.map((k:string)=>({[k]:{contains:search,mode:'insensitive'}}))});else if(['inventory','product-units'].includes(module))AND.push({product:{OR:[{name:{contains:search,mode:'insensitive'}},{model:{contains:search,mode:'insensitive'}}]}});}

 if(q.status&&['product-units','sales','transfers','reservations','returns','warranties'].includes(module))AND.push({status:String(q.status)});

 if(q.active!==undefined&&['products','categories','brands','suppliers','customers','users'].includes(module))AND.push({active:q.active==='true'});

 if(q.productId&&['inventory','product-units','movements'].includes(module))AND.push({productId:String(q.productId)});

 for(const field of ['categoryId','brandId'])if(q[field]){if(module==='products')AND.push({[field]:String(q[field])});if(['inventory','product-units','movements'].includes(module))AND.push({product:{[field]:String(q[field])}});}

 if(['sales','transfers'].includes(module)){const product:any={};if(q.categoryId)product.categoryId=String(q.categoryId);if(q.brandId)product.brandId=String(q.brandId);if(q.productId||Object.keys(product).length)AND.push({details:{some:{...(q.productId?{productId:String(q.productId)}:{}),...(Object.keys(product).length?{product}:{})}}});}


 if(q.userId&&['sales','transfers','reservations','movements','returns','warranties','audit'].includes(module))AND.push({userId:String(q.userId)});




 if(module==='notifications'&&q.after){
  const after=new Date(String(q.after));
  check(Number.isFinite(after.getTime()),'Fecha de notificación inválida.');
  AND.push({createdAt:{gt:after}});
 }

 if(q.from || q.to){
  const range: { gte?: Date; lte?: Date } = {};
  if(q.from){
   const from = String(q.from);
   range.gte = new Date(/^\d{4}-\d{2}-\d{2}$/.test(from) ? from + 'T00:00:00.000-05:00' : from);
   check(!isNaN(range.gte.getTime()), 'Fecha inicial inválida.');
  }
  if(q.to){
   range.lte = new Date(String(q.to).slice(0,10) + 'T23:59:59.999-05:00');
   check(!isNaN(range.lte.getTime()), 'Fecha final inválida.');
  }
  if(!['inventory','roles','settings'].includes(module)) AND.push({createdAt:range});
 }

 return {AND};

}

export async function list(a:Actor,module:string,q:any={}, options: { serializedOnly?: boolean } = {}){

 const where=filters(a,module,q);const c=config[module];const take=Math.min(1000,Math.max(1,Number(q.limit)||20));const page=Math.max(1,Number(q.page)||1);

 if(options.serializedOnly) where.AND.push({product:{serialized:true}});
 const sort = typeof q.sort === "string" && ["name", "createdAt", "updatedAt", "code"].includes(q.sort)
  ? q.sort
  : c.sort || "createdAt";
 const direction = q.order === "asc" ? "asc" : "desc";
 const primaryOrder = { [sort]: direction };
 const orderBy = options.serializedOnly ? [primaryOrder, { id: direction }] : primaryOrder;
 const model=(db as any)[c.model];const [data,total]=await Promise.all([model.findMany({where,...(c.include?{include:c.include}:{}),...(c.select?{select:c.select}:{}),skip:(page-1)*take,take,orderBy}),model.count({where})]);return {data:module==='transfers'&&scoped(a)?data.map(scopedTransfer):data,total,page,limit:take};

}

export async function detail(a:Actor,module:string,id:string){check(Object.hasOwn(config,module),'Módulo no encontrado.',404);const c=config[module];const row=await (db as any)[c.model].findFirst({where:{AND:[filters(a,module,{}),{id}]},...(c.include?{include:c.include}:{}),...(c.select?{select:c.select}:{})});check(row,'Registro no encontrado.',404);return module==='transfers'&&scoped(a)?scopedTransfer(row):row;}

export async function save(a:Actor,module:string,id:string|undefined,body:unknown){
 return transaction(tx=>saveRecord(tx,a,module,id,body));
}

export async function createProduct(tx:Tx,a:Actor,body:unknown){
 return saveRecord(tx,a,'products',undefined,body);
}

async function saveRecord(tx:Tx,a:Actor,module:string,id:string|undefined,body:unknown){

 check(Object.hasOwn(schemas,module),'Este módulo se modifica mediante sus operaciones de negocio.',405);

 const model=(tx as any)[config[module].model];const before=id?await model.findUnique({where:{id},...(module==='users'?{select:safeUser}:{})}):undefined;check(!id||before,'Registro no encontrado.',404);

 const data:any=(id?schemas[module].partial():schemas[module]).parse(body);

 if(module==='users'){

  const role=await tx.role.findUnique({where:{id:data.roleId||before?.roleId||before?.role?.id}});check(role,'Seleccione un rol válido.');

  const locationId=data.locationId===undefined?before?.locationId:data.locationId;

  if(role.code!=='GENERAL'){const loc=await tx.location.findUnique({where:{id:locationId||'none'}});check(hasAssignedLocation(role.code,loc),'Asigne una ubicación válida para este rol.');}

  check(id||data.password,'La contraseña es obligatoria.');
  if(data.password){
    data.passwordHash=await bcrypt.hash(data.password,12);
    data.failedAttempts=0;
    data.lockedUntil=null;
    delete data.password;
  }

  if(id===a.id)check(data.active!==false&&data.blocked!==true&&role.code==='GENERAL','No puede deshabilitar su propia administración.');

 }

 if(module==='brands'&&data.name&&isJbl(data.name)){
  if(id&&!isJbl(before.name)){
   check(!await tx.product.findFirst({where:{brandId:id,serialized:true},select:{id:true}}),'JBL solo está disponible para accesorios.',422);
  }
  data.name='JBL';
 }

 if(module==='products'&&id&&data.serialized!==undefined&&data.serialized!==before.serialized){check(await tx.inventory.count({where:{productId:id,OR:[{available:{gt:0}},{reserved:{gt:0}}]}})===0&&await tx.productUnit.count({where:{productId:id}})===0,'No cambie la serialización de un producto con historial.');}

 if(module==='stores'){check(id,'Las tres tiendas están predefinidas. Edite una existente.');check(before.kind==='STORE','Ubicación incorrecta.');const manager=data.manager;delete data.manager;if(manager!==undefined)await tx.store.update({where:{locationId:id},data:{manager}});}

 let initial:any;

 if(module==='products'){
  const brandId=data.brandId??before?.brandId;
  const serialized=data.serialized??before?.serialized;
  if(serialized&&(!id||serialized!==before.serialized||brandId!==before.brandId)){
   const brand=await tx.brand.findUnique({where:{id:brandId},select:{name:true}});
   check(!brand||!isJbl(brand.name),'JBL solo está disponible para accesorios.',422);
  }

  const imei2=data.initialImei2,imei=data.initialImei,locationId=data.initialLocationId,quantity=data.initialQuantity||0;delete data.initialImei;delete data.initialImei2;delete data.initialLocationId;delete data.initialQuantity;
  // Legacy product columns are required by the database. Existing values remain archival.
  if(!id)Object.assign(data,{purchasePrice:0,salePrice:0});
  check(!id || !quantity,'El stock inicial solo se registra al crear el producto.');
  if(!id){check(!data.serialized || !quantity,'Los celulares ingresan por IMEI, no por cantidad.');check(data.serialized || (!imei&&!imei2),'Los accesorios no utilizan IMEI.');}
  if(!id && data.serialized)check(data.model?.trim(),'Indique el modelo del celular.');
  if(!id&&data.serialized&&imei){const keys=[imei,...(imei2?[imei2]:[])];check(!await tx.productUnit.findFirst({where:{OR:[{imei:{in:keys}},{imei2:{in:keys}}]}}),'Uno de los IMEI ya está registrado en otro equipo.',409);}
  if(!id && !data.serialized && quantity>0){locationAccess(a,locationId||'');check(await tx.location.findFirst({where:{id:locationId||'none',kind:{in:['WAREHOUSE','STORE']},active:true}}),'Seleccione una tienda o bodega activa para el ingreso inicial.');initial={quantity,locationId};}

  if(!id && data.serialized){check(data.color?.trim()&&data.storage?.trim(),'Indique color y capacidad de almacenamiento.');check(imei,'Registre el IMEI inicial del celular.');locationAccess(a,locationId||'');check(await tx.location.findFirst({where:{id:locationId||'none',kind:{in:['WAREHOUSE','STORE']},active:true}}),'Seleccione una tienda o bodega activa.');check(!imei2||imei2!==imei,'Los dos IMEI deben ser diferentes.');initial={imei,imei2,locationId};}

  if(id&&data.active===false)check(await tx.inventory.count({where:{productId:id,OR:[{available:{gt:0}},{reserved:{gt:0}}]}})===0&&await tx.productUnit.count({where:{productId:id,status:'TRANSFERRED'}})===0,'No puede dar de baja un producto con stock, reservas o transferencias pendientes.');

 }

 const result=id?await model.update({where:{id},data,...(module==='users'?{select:safeUser}:{})}):await model.create({data,...(module==='users'?{select:safeUser}:{})});

 if(module==='products'&&!id){const locations=await tx.location.findMany({where:{active:true}});await tx.inventory.createMany({data:locations.map(l=>({productId:result.id,locationId:l.id})),skipDuplicates:true});}
 if(module==='products'&&initial){
  const createdAt=new Date();
  if(initial.imei)await tx.productUnit.create({data:{imei:initial.imei,imei2:initial.imei2||null,locationId:initial.locationId,productId:result.id,createdAt}});
  await move(tx,a,result.id,initial.locationId,initial.quantity||1,0,'INITIAL_RECEIPT',result.code,createdAt);
 }

 if(module==='users'&&id)await tx.session.updateMany({where:{userId:id},data:{revoked:true}});

 await audit(tx,a.id,id?'UPDATE':'CREATE',module,result.id,before,result);return result;

}

