import { z } from 'zod';
import { Router } from 'express';
import { db, transaction } from '../config/db.js';
import { authorize } from '../middlewares/auth.js';
import type { Actor } from '../types/auth.js';
import { check } from '../utils/errors.js';
import { locationAccess } from '../services/access.js';
import { audit } from '../services/audit.js';
import { move } from '../services/stock.js';
export const stories=Router();
const reason=z.string().trim().min(5).max(1000);
function warehouse(a:Actor){check(['GENERAL','WAREHOUSE'].includes(a.role),'Accion reservada al administrador o al almacen.',403);}
const replenishmentInclude = { product: true, location: true, user: { select: { name: true } } } as const;
function replenishmentScope(actor: Actor) {
  return ['GENERAL', 'WAREHOUSE'].includes(actor.role)
    ? {}
    : { locationId: actor.locationId || 'none' };
}
stories.get('/replenishments', authorize('replenishments:read'), async (req, res) => {
  const data = await db.replenishmentRequest.findMany({
    where: replenishmentScope(req.actor),
    include: replenishmentInclude,
    orderBy: { createdAt: 'desc' },
    take: 1000,
  });
  res.json({ data, total: data.length });
});
stories.get('/replenishments/:id', authorize('replenishments:read'), async (req, res) => {
  const request = await db.replenishmentRequest.findFirst({
    where: { id: String(req.params.id), ...replenishmentScope(req.actor) },
    include: replenishmentInclude,
  });
  check(request, 'Solicitud de reposición no encontrada.', 404);
  res.json(request);
});
stories.post('/replenishments',authorize('replenishments:write'),async(req,res)=>{
 check(['GENERAL', 'MANAGER'].includes(req.actor.role), 'Solo el encargado de tienda o el administrador general puede registrar una reposición.', 403);
 const b=z.object({productId:z.string(),locationId:z.string(),quantity:z.coerce.number().int().min(1).max(10000),reason}).parse(req.body);locationAccess(req.actor,b.locationId);
 const r=await transaction(async tx=>{check(await tx.location.findFirst({where:{id:b.locationId,kind:'STORE',active:true}}),'Seleccione una tienda.');check(await tx.product.findFirst({where:{id:b.productId,active:true}}),'Seleccione un producto activo.');
 const r=await tx.replenishmentRequest.create({data:{...b,userId:req.actor.id}});const locations=await tx.location.findMany({where:{kind:'WAREHOUSE',active:true}});await tx.notification.createMany({data:locations.map(l=>({locationId:l.id,title:'Nueva solicitud de reposicion',type:'REPLENISHMENT',reference:r.id}))});await audit(tx,req.actor.id,'CREATE','replenishments',r.id,undefined,r);return r;});res.status(201).json(r);
});
stories.post('/replenishments/:id/:action',authorize('replenishments:write'),async(req,res)=>{warehouse(req.actor);check(['approve','reject'].includes(String(req.params.action)),'Accion invalida.');const b=z.object({resolution:reason}).parse(req.body);
 res.json(await transaction(async tx=>{const r=await tx.replenishmentRequest.findUnique({where:{id:String(req.params.id)}});check(r,'Solicitud no encontrada.',404);check(r.status==='PENDING','Solicitud ya resuelta.',409);const next=await tx.replenishmentRequest.update({where:{id:r.id},data:{status:req.params.action==='approve'?'APPROVED':'REJECTED',resolution:b.resolution}});await audit(tx,req.actor.id,'RESOLVE','replenishments',r.id,r,next);await tx.notification.create({data:{locationId:r.locationId,title:'Reposicion '+(next.status==='APPROVED'?'aprobada; pendiente de transferencia':'rechazada'),type:'REPLENISHMENT',reference:r.id}});return next;}));
});
stories.put('/inventory/:id/minimum',authorize('inventory:write'),async(req,res)=>{check(req.actor.role==='GENERAL','Solo el administrador configura minimos.',403);const {minStock}=z.object({minStock:z.coerce.number().int().min(0).max(100000).nullable()}).parse(req.body);
 res.json(await transaction(async tx=>{const r=await tx.inventory.findUnique({where:{id:String(req.params.id)},include:{product:true}});check(r,'Inventario no encontrado.',404);const next=await tx.inventory.update({where:{id:r.id},data:{minStock}});await audit(tx,req.actor.id,'MINIMUM','inventory',r.id,r,next);if(next.available<=(minStock??r.product.minStock))await tx.notification.create({data:{locationId:r.locationId,title:'Stock bajo: '+r.product.name,type:'LOW_STOCK',reference:r.productId}});return next;}));
});
stories.get('/stock-counts',authorize('stock-counts:read'),async(req,res)=>{const data=await db.stockCount.findMany({where:req.actor.role==='GENERAL'?{}:{locationId:req.actor.locationId||'none'},include:{product:true,location:true},orderBy:{createdAt:'desc'},take:1000});res.json({data,total:data.length});});
stories.post('/stock-counts',authorize('stock-counts:write'),async(req,res)=>{warehouse(req.actor);const b=z.object({productId:z.string(),locationId:z.string(),counted:z.coerce.number().int().min(0).max(100000),imeis:z.array(z.string().regex(/^\d{15}$/)).default([]),reason}).parse(req.body);locationAccess(req.actor,b.locationId);
 res.status(201).json(await transaction(async tx=>{
 const inv = await tx.inventory.findUnique({
  where: { productId_locationId: { productId: b.productId, locationId: b.locationId } },
  include: { product: { select: { active: true, serialized: true } }, location: { select: { active: true } } },
 });
 check(inv?.product.active && inv.location.active, 'Seleccione un producto y un local activos.');
 let unitIds: string[] = [];
 if (inv.product.serialized) {
  const requested = new Set(b.imeis);
  check(b.imeis.length === b.counted && requested.size === b.counted, 'Ingrese un IMEI distinto por unidad contada.');
  const units = await tx.productUnit.findMany({
   where: {
    productId: b.productId, locationId: b.locationId, status: { in: ['AVAILABLE', 'MISSING'] },
    OR: [{ imei: { in: b.imeis } }, { imei2: { in: b.imeis } }],
   },
   select: { id: true, imei: true, imei2: true },
  });
  const matched = units.flatMap(unit => [unit.imei, unit.imei2].filter(imei => imei && requested.has(imei)));
  check(
   units.length === b.counted && matched.length === b.counted && new Set(matched).size === b.counted,
   'Ingrese un solo IMEI por equipo disponible o faltante en esta ubicación.',
  );
  unitIds = units.map(unit => unit.id);
 } else {
  check(!b.imeis.length, 'Los accesorios se cuentan por cantidad.');
 }
 const r=await tx.stockCount.create({data:{productId:b.productId,locationId:b.locationId,counted:b.counted,expected:inv.available,difference:b.counted-inv.available,inventoryVersion:inv.updatedAt,unitIds,reason:b.reason,userId:req.actor.id}});await audit(tx,req.actor.id,'CREATE','stock-counts',r.id,undefined,r);return r;}));
});
stories.post('/stock-counts/:id/confirm',authorize('stock-counts:write'),async(req,res)=>{warehouse(req.actor);res.json(await transaction(async tx=>{const r=await tx.stockCount.findUnique({where:{id:String(req.params.id)},include:{product:true}});check(r,'Conteo no encontrado.',404);locationAccess(req.actor,r.locationId);check(r.status==='PENDING','Conteo ya confirmado.',409);const inv=await tx.inventory.findUniqueOrThrow({where:{productId_locationId:{productId:r.productId,locationId:r.locationId}}});check(inv.updatedAt.getTime()===r.inventoryVersion.getTime()&&inv.available===r.expected,'El stock cambio despues del conteo. Registre un nuevo conteo.',409);
 let previousUnitIds: string[] | undefined;
 if(r.product.serialized){const ids=r.unitIds as string[];const found=await tx.productUnit.count({where:{id:{in:ids},productId:r.productId,locationId:r.locationId,status:{in:['AVAILABLE','MISSING']}}});check(found===ids.length,'Un IMEI cambio de estado; repita el conteo.',409);
  const availableUnits = await tx.productUnit.findMany({ where: { productId: r.productId, locationId: r.locationId, status: 'AVAILABLE' }, select: { id: true } });
  previousUnitIds = availableUnits.map(unit => unit.id);
  await tx.productUnit.updateMany({where:{productId:r.productId,locationId:r.locationId,status:'AVAILABLE',id:{notIn:ids}},data:{status:'MISSING'}});await tx.productUnit.updateMany({where:{id:{in:ids}},data:{status:'AVAILABLE'}});}
 await move(tx,req.actor,r.productId,r.locationId,r.difference,0,'PHYSICAL_COUNT',r.id);const next=await tx.stockCount.update({where:{id:r.id},data:{status:'FINALIZED'}});
 await audit(tx,req.actor.id,'CONFIRM','stock-counts',r.id,
  previousUnitIds ? { ...r, availableUnitIds: previousUnitIds } : r,
  previousUnitIds ? { ...next, availableUnitIds: r.unitIds } : next);
 return next;}));});
