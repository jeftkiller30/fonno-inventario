import type { Tx } from '../config/db.js';
import type { Actor } from '../types/auth.js';
import { check } from '../utils/errors.js';
import { audit } from './audit.js';import { externalSaleOut } from './stock-out-history.js';
export type Line = {productId:string;quantity:number;unitIds:string[]};export function movementLabel(type: string) {  if (type === externalSaleOut) return "Salida por venta externa";  if (type === "PURCHASE") return "Ingreso de inventario";  if (type === "SUPPLIER_RETURN") return "Salida de inventario";  return type;}
export async function validateLines(tx: Tx, lines: Line[], locationId: string) {
 check(new Set(lines.map(l=>l.productId)).size===lines.length,'Agrupe cada producto en una sola línea.');
 for(const l of lines){
  const p=await tx.product.findUnique({where:{id:l.productId}});check(p?.active,'Producto inexistente o inactivo.');
  check(new Set(l.unitIds).size === l.unitIds.length, 'IMEI repetido en el documento.');  check(p.serialized ? l.unitIds.length === l.quantity : l.unitIds.length === 0,    'Seleccione un IMEI por unidad de celular; los accesorios no usan IMEI.');  if (p.serialized) {   const selected = await tx.productUnit.count({    where: { id: { in: l.unitIds }, productId: l.productId, locationId, status: 'AVAILABLE' },   });   check(selected === l.unitIds.length, 'Alguna unidad no está disponible para este producto en el origen.', 409);  }  const stock = await tx.inventory.findUnique({   where: { productId_locationId: { productId: l.productId, locationId } },   select: { available: true },  });  check(stock && stock.available >= l.quantity, 'La cantidad supera el stock disponible en el origen.', 409);
 }
}
export async function move(tx:Tx,a:Pick<Actor,'id'>,productId:string,locationId:string,delta:number,reservedDelta:number,type:string,reference:string,createdAt?:Date){
 const before=await tx.inventory.upsert({where:{productId_locationId:{productId,locationId}},create:{productId,locationId},update:{}});
 check(before.available+delta>=0 && before.reserved+reservedDelta>=0,'Stock insuficiente o reserva ya procesada.',409);
 const stock=await tx.inventory.update({where:{id:before.id},data:{available:{increment:delta},reserved:{increment:reservedDelta}}});
 await tx.inventoryMovement.create({data:{  productId,locationId,userId:a.id,type,quantity:delta,balance:stock.available,reference,  ...(createdAt ? {createdAt} : {}), }});
 await audit(tx,a.id,type,'inventory',stock.id,before,stock);
 const product=await tx.product.findUniqueOrThrow({where:{id:productId}});
 const minimum=stock.minStock??product.minStock;
 if(stock.available<=minimum && (before.available>minimum || delta<0))await tx.notification.create({data:{locationId,title:`Stock bajo: ${product.name}`,type:'LOW_STOCK',reference:productId}});
 return stock;
}
export async function changeUnits(tx:Tx,ids:string[],productId:string,locationId:string,from:'AVAILABLE'|'TRANSFERRED'|'RESERVED',to:'AVAILABLE'|'TRANSFERRED'|'RESERVED'|'SOLD',destinationId?:string){
 if(!ids.length)return;
 const r=await tx.productUnit.updateMany({where:{id:{in:ids},productId,locationId,status:from},data:{status:to,...(destinationId?{locationId:destinationId}:{})}});
 check(r.count===ids.length,'Uno de los IMEI ya fue vendido, reservado o movido. Actualice la lista.',409);
}
