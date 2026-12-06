import 'dotenv/config';
import assert from 'node:assert/strict';
import {db} from '../dist/src/config/db.js';
import {dashboard} from '../dist/src/services/dashboard.js';
import {list} from '../dist/src/services/catalog.js';
try {
 const actor={role:'GENERAL',id:'verify',permissions:[]};
 const data=await dashboard(actor),stores=await list(actor,'stores'),products=await list(actor,'products',{active:'true'});
 assert.equal(data.totalStores,3);assert.equal(data.stockByLocation.length,4);assert.equal(data.available,176);
 assert.equal(data.stockByLocation.reduce((n,l)=>n+l.value,0),176);
 assert.equal(stores.total,3);assert.ok(stores.data.every(s=>!s.name.includes('PRUEBA')));
 assert.ok(!products.data.some(p=>['IP03-CABLE','IP03-CARGADOR'].includes(p.code)));
 assert.equal(await db.productUnit.count(),126);
 console.log(JSON.stringify({tiendas:stores.data.map(s=>s.name),grafico:data.stockByLocation,stock:data.available,imei:126,productosActivos:products.total},null,2));
}finally{await db.$disconnect();}
