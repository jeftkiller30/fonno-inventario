import 'dotenv/config';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {PrismaClient} from '@prisma/client';
import request from 'supertest';
import ExcelJS from 'exceljs';
import type { IncomingMessage } from 'node:http';
const url=new URL(process.env.DATABASE_URL!);const database=`fonno_test_${Date.now()}`;const adminUrl=new URL(url);adminUrl.pathname='/postgres';
const admin=new PrismaClient({datasourceUrl:adminUrl.toString()});await admin.$executeRawUnsafe(`CREATE DATABASE "${database}"`);url.pathname='/'+database;process.env.DATABASE_URL=url.toString();
execFileSync(process.execPath,['node_modules/prisma/build/index.js','migrate','deploy'],{env:process.env,stdio:'pipe'});
execFileSync(process.execPath,['dist/prisma/seed.js'],{env:process.env,stdio:'pipe'});
const {app}=await import('../src/app.js');const {db}=await import('../src/config/db.js');
let token='',seller='',manager='',warehouse='';let look:any,product:any,accessory:any,source:any,store:any,north:any,transfer:any,unit:any;
const auth=(r:any,t=token)=>r.set('Authorization','Bearer '+t);
const get=(path:string,t=token)=>auth(request(app).get('/api/'+path),t);
const post=(path:string,b:any={},t=token)=>auth(request(app).post('/api/'+path).send(b),t);
try{
await test('Integración completa contra PostgreSQL desechable',async t=>{
 await t.test('Auth: contraseña, JWT, cuatro roles y tres tiendas',async()=>{
  assert.equal((await request(app).get('/api/products')).status,401);
  assert.equal((await request(app).post('/api/auth/login').send({username:'admin',password:'incorrecta'})).status,401);
  for(const username of ['admin','vendedor','encargado','almacen']){const r=await request(app).post('/api/auth/login').send({username,password:process.env.SEED_PASSWORD});assert.equal(r.status,200,JSON.stringify(r.body));if(username==='admin')token=r.body.token;if(username==='vendedor')seller=r.body.token;if(username==='encargado')manager=r.body.token;if(username==='almacen')warehouse=r.body.token;}
  look=(await get('lookups')).body;source=look.locations.find((x:any)=>x.kind==='WAREHOUSE');store=look.locations.find((x:any)=>x.name==='FONNO Importaciones');north=look.locations.find((x:any)=>x.name==='FONNO Express');product=look.products.find((x:any)=>x.code==='FON-0001');accessory=look.products.find((x:any)=>!x.serialized);
  assert.equal((await get('roles')).body.total,4);assert.equal((await get('stores')).body.total,3);
 });
 await t.test('Recuperación pública informa el canal de ayuda y no emite ni acepta tokens', async () => {
  const before = await db.session.count();
  const existing = await post('auth/forgot-password', { email: 'admin@fonno.test' }, '');
  const unknown = await post('auth/forgot-password', { email: 'inexistente@fonno.test' }, '');
  assert.equal(existing.status, 200);
  assert.deepEqual(existing.body, unknown.body);
  assert.deepEqual(Object.keys(existing.body), ['message']);
  assert.equal(await db.session.count(), before);
  assert.equal((await post('auth/reset-password', {}, '')).status, 410);
 });
 await t.test('Tres encargados: stock compartido, operaciones por tienda y permisos administrativos cerrados', async () => {
  const role = await db.role.findUniqueOrThrow({ where: { code: 'MANAGER' } });
  const hio = look.locations.find((location: {name: string}) => location.name === 'HIO');
  const password = process.env.SEED_PASSWORD!;
  const locations = [store, north, hio];
  const sessions = [manager];
  for (const [index, location] of locations.entries()) {
   if (index === 0) continue;
   const email = `encargado-prueba-${index}@fonno.test`;
   const created = await post('users', {
    name: 'Encargado de prueba', username: `encargado-prueba-${index}`, email,
    password, roleId: role.id, locationId: location.id,
   });
   assert.equal(created.status, 201, JSON.stringify(created.body));
   const signedIn = await request(app).post('/api/auth/login').send({ username: email, password });
   assert.equal(signedIn.status, 200);
   sessions.push(signedIn.body.token);
  }

  const adminPermission = await db.permission.findUniqueOrThrow({ where: { code: 'users:read' } });
  const grant = { roleId: role.id, permissionId: adminPermission.id };
  await db.rolePermission.create({ data: grant });
  try {
   for (const [index, location] of locations.entries()) {
    const session = sessions[index];
    const other = locations[(index + 1) % locations.length];
    const profile = await get('auth/me', session);
    assert.equal(profile.status, 200);
    assert.equal(profile.body.locationId, location.id);
    assert.ok(!profile.body.permissions.includes('users:read'));
    for (const module of ['users', 'roles', 'audit', 'settings', 'permissions', 'warehouses']) {
     assert.equal((await get(module, session)).status, 403, module);
    }
    assert.equal((await get('products', session)).status, 200);
    assert.equal((await post('products', {}, session)).status, 403);
    const storeList = await get('stores', session);
    assert.equal(storeList.status, 200);
    assert.deepEqual(storeList.body.data.map((row: {id:string}) => row.id), [location.id]);
    assert.equal((await get('stores/' + other.id, session)).status, 404);
    const dash = await get('dashboard', session);
    assert.equal(dash.status, 200);
    assert.deepEqual(new Set(dash.body.stockByLocation.map((row: {label:string}) => row.label)), new Set(locations.map(item => item.name)));
    assert.equal(dash.body.totalStores, 3);
    assert.equal((await get('inventory?locationId=' + other.id, session)).status, 200);
    for (const endpoint of ['product-units', 'movements', 'stock-outs']) {
     assert.equal((await get(endpoint + '?locationId=' + other.id, session)).status, 403, endpoint);
    }
    assert.equal((await get('reports/inventory?locationId=' + location.id, session)).status, 200);
    assert.equal((await get('reports/inventory?format=xlsx&locationId=' + other.id, session)).status, 200);
    assert.equal((await get('reports/warehouse-stock', session)).status, 403);
   }
   for (const endpoint of ['users', 'roles', 'audit', 'settings', 'warehouses', 'stores']) {
    assert.equal((await get(endpoint)).status, 200, endpoint);
   }
  } finally {
   await db.rolePermission.delete({ where: { roleId_permissionId: grant } });
  }

  const foreignUnit = await db.productUnit.findFirstOrThrow({
   where: { productId: product.id, locationId: north.id, status: 'AVAILABLE' },
  });
  assert.equal((await post('transfers', {
   originId: store.id, destinationId: source.id,
   lines: [{ productId: product.id, quantity: 1, unitIds: [foreignUnit.id] }],
  }, manager)).status, 409);
  const initialSetting = await db.setting.findUniqueOrThrow({ where: { id: 'company' } });
  await db.setting.update({ where: { id: 'company' }, data: { allowStoreTransfers: true } });
  try {
   const transfer = await post('transfers', {
    originId: store.id, destinationId: north.id,
    lines: [{ productId: accessory.id, quantity: 1 }],
   }, manager);
   assert.equal(transfer.status, 201, JSON.stringify(transfer.body));
   const path = 'transfers/' + transfer.body.id;
   assert.equal((await post(path + '/send', {}, manager)).status, 200);
   assert.equal((await get(path, sessions[2])).status, 404);
   assert.equal((await post(path + '/receive', {}, sessions[2])).status, 403);
   assert.equal((await post(path + '/receive', {}, sessions[1])).status, 200);
   assert.equal((await get(path, sessions[1])).body.status, 'RECEIVED');
  } finally {
   await db.setting.update({ where: { id: 'company' }, data: { allowStoreTransfers: initialSetting.allowStoreTransfers } });
  }

  const hioUsername = 'encargado-prueba-2';
  await db.user.update({ where: { username: hioUsername }, data: { locationId: source.id } });
  try {
   assert.equal((await get('auth/me', sessions[2])).status, 403);
   assert.equal((await request(app).post('/api/auth/login').send({ username: hioUsername, password })).status, 401);
  } finally {
   await db.user.update({ where: { username: hioUsername }, data: { locationId: hio.id } });
  }
 });
 await t.test('Productos: CRUD, validación y secretos no expuestos',async()=>{
  const data={code:'TEST-001',name:'Producto de prueba',model:'Demo',categoryId:look.categories[0].id,brandId:look.brands[0].id,minStock:3,serialized:false};
  const r=await post('products',data);assert.equal(r.status,201,JSON.stringify(r.body));assert.equal((await post('products',data)).status,409);assert.equal((await post('products',{...data,code:'NEG',minStock:-1})).status,422);
  assert.equal((await auth(request(app).put('/api/products/'+r.body.id).send({name:'Actualizado'}))).status,200);assert.equal((await get('products/'+r.body.id)).body.name,'Actualizado');assert.equal((await post('products',data,seller)).status,403);assert.ok(!JSON.stringify((await get('users')).body).includes('passwordHash'));
 });
 await t.test('Importar Excel registra el stock inicial y revierte el lote si una fila falla', async () => {
  assert.equal((await request(app).get('/api/products/import-template.xlsx')).status, 401);
  assert.equal((await get('products/import-template.xlsx', seller)).status, 403);
  const template = await get('products/import-template.xlsx').buffer(true).parse(
    (stream: IncomingMessage, callback: (error: Error | null, body?: Buffer) => void) => {
      const chunks: Buffer[] = [];
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('end', () => callback(null, Buffer.concat(chunks)));
      stream.on('error', callback);
    },
  );
  assert.equal(template.status, 200);
  assert.match(template.headers['content-type'], /spreadsheetml/);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(template.body);
  const sheet = workbook.getWorksheet('Productos')!;
  const phoneBrand = look.brands.find((brand: { id: string }) => brand.id === product.brandId).name;
  const accessoryCategory = look.categories.find((category: { id: string }) => category.id === accessory.categoryId).name;
  const phone = ['00025', '', 'Celular', phoneBrand, '', 'Modelo Excel', 'Negro', 8, '128 GB', '007780000000002', '007780000000003', source.name, 1, 2];
  const jbl = look.brands.find((brand: {name: string}) => brand.name === 'JBL');
  assert.ok(jbl, 'La marca JBL activa debe estar disponible en el catálogo');
  const accessoryRow = ['00024', 'Accesorio prueba Excel', 'Accesorio', 'JBL', accessoryCategory, '', '', '', '', '', '', source.name, 3, 2];
  sheet.addRow(phone);
  sheet.addRow(accessoryRow);
  async function upload() {
    const content = Buffer.from(await workbook.xlsx.writeBuffer());
    return auth(request(app).post('/api/products/import.xlsx'))
      .set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .send(content);
  }
  const result = await upload();
  assert.equal(result.status, 201, JSON.stringify(result.body));
  assert.equal(result.body.imported, 2);
  const importedPhone = await db.product.findUniqueOrThrow({ where: { code: '00025' } });
  assert.equal(importedPhone.ram, '8 GB');
  assert.equal(await db.productUnit.count({ where: { productId: importedPhone.id, locationId: source.id, imei: phone[9] as string, imei2: phone[10] as string } }), 1);
  const importedAccessory = await db.product.findUniqueOrThrow({ where: { code: '00024' } });
  assert.equal(importedAccessory.brandId, jbl.id);
  const editPhone = await auth(request(app).put('/api/products/'+importedPhone.id).send({brandId:jbl.id}));
  assert.equal(editPhone.status, 422);
  assert.match(editPhone.body.message, /JBL/);
  assert.equal((await db.inventory.findFirstOrThrow({ where: { productId: importedAccessory.id, locationId: source.id } })).available, 3);
  assert.equal(await db.inventoryMovement.count({ where: { productId: importedAccessory.id, locationId: source.id, type: 'INITIAL_RECEIPT' } }), 1);

  sheet.spliceRows(2, 2, ['EXCEL-ROLLBACK', ...accessoryRow.slice(1)], ['EXCEL-DUPLICATE-IMEI', ...phone.slice(1, 9), phone[10], '', source.name]);
  const rejected = await upload();
  assert.equal(rejected.status, 409, JSON.stringify(rejected.body));
  assert.match(rejected.body.message, /Fila 3/);
  assert.equal(await db.product.count({ where: { code: { in: ['EXCEL-ROLLBACK', 'EXCEL-DUPLICATE-IMEI'] } } }), 0);

  sheet.spliceRows(2, 2, ['EXCEL-JBL-PHONE', '', 'Celular', 'JBL', '', 'Modelo Excel', 'Negro', 8, '128 GB', '007780000000004', '', source.name, 1, 2]);
  const rejectedJbl = await upload();
  assert.equal(rejectedJbl.status, 422);
  assert.match(rejectedJbl.body.message, /Fila 2.*JBL/);
 });
 await t.test('Inventario: stock de las tiendas e IMEI de la tienda propia',async()=>{
  const own=await get('inventory?limit=1000',seller);assert.equal(own.status,200);assert.ok(own.body.data.every((x:any)=>x.location.kind==='STORE'));assert.equal((await get('inventory?locationId='+north.id,seller)).status,200);
  const other=(await get('product-units?locationId='+north.id)).body.data[0];assert.equal((await get('product-units/'+other.id,seller)).status,404);
  const dash=await get('dashboard',seller);assert.equal(dash.status,200);assert.equal(dash.body.available,own.body.data.reduce((n:number,s:any)=>n+s.available,0));assert.equal((await get('users',seller)).status,403);assert.equal((await get('reports/sales',warehouse)).status,404);
 });
 await t.test('Transferencias: las cuentas operativas pueden crear desde su ubicación', async () => {
   for (const account of [manager, seller]) {
     const me = await get('auth/me', account);
     const own = me.body.locationId;
     assert.ok(own && own !== source.id);
     assert.equal((await get('transfers', account)).status, 200);
     assert.equal((await get('inventory?locationId=' + own, account)).status, 200);
     assert.equal((await get('product-units?locationId=' + own, account)).status, 200);
     const lines = [{ productId: accessory.id, quantity: 1, unitIds: [] }];
     const created = await post('transfers', { originId: own, destinationId: source.id, lines }, account);
     assert.equal(created.status, 201, JSON.stringify(created.body));
     assert.equal(created.body.status, 'PENDING');
     const forbidden = await post('transfers', { originId: source.id, destinationId: own, lines }, account);
     assert.equal(forbidden.status, 403);
   }
 });
 await t.test('Compras retiradas: los enlaces y operaciones directas quedan bloqueados', async () => {
  assert.equal((await get('purchases')).status,404);
  assert.equal((await post('purchases')).status,404);
  assert.equal((await post('purchases/previous/receive')).status,404);
  assert.equal((await get('reports/purchases?format=xlsx')).status,404);
 });
 await t.test('Transferencia: envío y recepción una sola vez',async()=>{
  const initialImei = '777800000000001';
  const registered = await post('products', {
    code: 'TR-PHONE', name: 'Celular para transferencia', model: 'Modelo de prueba', color: 'Negro',
    storage: '128 GB', brandId: product.brandId, categoryId: product.categoryId, serialized: true,
    minStock: 0, initialLocationId: source.id, initialImei,
  });
  assert.equal(registered.status,201);
  unit=await db.productUnit.findUniqueOrThrow({where:{imei:initialImei}});
  const r=await post('transfers',{originId:source.id,destinationId:store.id,lines:[{productId:unit.productId,quantity:1,unitIds:[unit.id]}]},warehouse);
  assert.equal(r.status,201);transfer=r.body;
  assert.equal((await post(`transfers/${transfer.id}/send`,{},warehouse)).status,200);assert.equal((await db.productUnit.findUniqueOrThrow({where:{id:unit.id}})).status,'TRANSFERRED');assert.equal((await post(`transfers/${transfer.id}/receive`,{},seller)).status,200);assert.equal((await db.productUnit.findUniqueOrThrow({where:{id:unit.id}})).locationId,store.id);assert.equal((await post(`transfers/${transfer.id}/receive`,{},manager)).status,409);
 });





 await t.test('Reportes y exportación PDF / Excel',async()=>{
  const r=await get('reports/inventory');assert.equal(r.status,200);assert.ok(r.body.total>0);const x=await get('reports/inventory?format=xlsx');assert.equal(x.status,200);assert.match(x.headers['content-type'],/spreadsheetml/);const p=await get('reports/inventory?format=pdf');assert.equal(p.status,200);assert.match(p.headers['content-type'],/application\/pdf/);assert.ok((await get('audit')).body.total>10);
 });
 await t.test('Kardex mensual: una fila por IMEI y traslado con salida y entrada', async () => {
  const movements = await db.inventoryMovement.findMany({ where: { reference: transfer.number } });
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', dateStyle: 'short' });
  for (const [location, type, offset, balance] of [
    [source, 'TRANSFER_OUT', 2, 0], [store, 'TRANSFER_IN', 1, 1],
  ] as const) {
    const movement = movements.find(m => m.type === type)!;
    const day = date.format(movement.createdAt);
    const query = new URLSearchParams({ format: 'xlsx', month: day.slice(0, 7), locationId: location.id, productId: unit.productId });
    const response = await get('reports/kardex-celulares?' + query).buffer(true).parse((stream: IncomingMessage, callback: (error: Error | null, body?: Buffer) => void) => {
      const chunks: Buffer[] = [];
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('end', () => callback(null, Buffer.concat(chunks)));
      stream.on('error', callback);
    });
    assert.equal(response.status, 200);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const unresolved = workbook.getWorksheet('Por conciliar');
    assert.deepEqual(workbook.worksheets.map(s => s.name), ['Kardex mensual', 'Historial de movimientos', 'Stock actual'],
      unresolved ? JSON.stringify(unresolved.getSheetValues()) : undefined);
    const sheet = workbook.worksheets[0];
    const rows = sheet.getRows(5, sheet.rowCount - 4)!.filter(row => row.getCell(4).value === unit.imei);
    assert.equal(rows.length, 1);
    const first = 8 + (Number(day.slice(8)) - 1) * 3;
    assert.equal(rows[0].getCell(first + offset).value, 1);
    assert.equal(rows[0].getCell(first + 3).value, balance);
    assert.match(String(rows[0].getCell(first + offset).note), new RegExp(transfer.number));
  }
 });
 await t.test('Salidas de stock: confirmaciones simultáneas por ambos IMEI descuentan una sola unidad', async () => {
  const imei = '777700000000001', imei2 = '777700000000002';
  const registered = await post('products', {
    code: 'SS-PHONE', name: 'Celular para salida', model: 'Modelo de prueba', color: 'Negro',
    storage: '128 GB', brandId: product.brandId, categoryId: product.categoryId, serialized: true,
    minStock: 0, initialLocationId: store.id, initialImei: imei, initialImei2: imei2,
  });
  assert.equal(registered.status, 201);
  const unitsPath = 'stock-outs/units?' + new URLSearchParams({ locationId: store.id, productId: registered.body.id });
  const available = await get(unitsPath, manager);
  assert.equal(available.status, 200);
  assert.deepEqual(available.body.data.map((row: { imei: string }) => row.imei), [imei]);
  assert.equal((await get(unitsPath, seller)).status, 403);
  const lookup = await get('stock-outs/lookup?' + new URLSearchParams({ imei: imei2, locationId: store.id }));
  assert.equal(lookup.status, 200);
  assert.equal(lookup.body.imei, imei);
  const body = { locationId: store.id, unitId: lookup.body.id, externalReference: 'B001-000123' };
  assert.equal((await post('stock-outs', { ...body, imei }, seller)).status, 403);
  const attempts = await Promise.all([
    post('stock-outs', { ...body, imei }),
    post('stock-outs', { ...body, imei: imei2 }),
  ]);
  assert.deepEqual(attempts.map(r => r.status).sort(), [201, 409]);
  const { number } = attempts.find(r => r.status === 201)!.body;
  const { productId, locationId } = await db.productUnit.findUniqueOrThrow({ where: { imei } });
  assert.equal((await db.inventory.findUniqueOrThrow({ where: { productId_locationId: { productId, locationId } } })).available, 0);
  assert.equal(await db.inventoryMovement.count({ where: { productId, locationId, type: 'EXTERNAL_SALE_OUT' } }), 1);
  assert.deepEqual((await get(unitsPath, manager)).body.data, []);
  const history = await get('stock-outs', manager);
  assert.equal(history.status, 200);
  assert.ok(history.body.data.some((r: any) => r.number === number && r.imei2 === imei2 && r.externalReference === body.externalReference));
  assert.equal((await get('stock-outs?locationId=' + north.id, manager)).status, 403);
  const sale = await db.inventoryMovement.findFirstOrThrow({ where: { reference: number } });
  const month = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', dateStyle: 'short' }).format(sale.createdAt).slice(0, 7);
  const kardex = await get('reports/kardex-celulares?' + new URLSearchParams({ month, locationId, productId }));
  assert.equal(kardex.status, 200);
  const sold = kardex.body.data.find((row: any) => row['IMEI 1'] === imei);
  assert.equal(sold.Salidas, 1);
  assert.equal(sold['Saldo al cierre'], 0);
 });
 await t.test('Salida por cantidad: descuenta accesorios y respeta la tienda del encargado', async () => {
  const created = await post('products', {
    code: 'SS-ACCESSORY', name: 'Cable para salida', serialized: false,
    brandId: accessory.brandId, categoryId: accessory.categoryId, minStock: 0,
    initialLocationId: store.id, initialQuantity: 4,
  });
  assert.equal(created.status, 201);
  const body = { locationId: store.id, productId: created.body.id, quantity: 2, externalReference: 'B001-000124' };
  assert.equal((await post('stock-outs', { ...body, locationId: north.id }, manager)).status, 403);
  const result = await post('stock-outs', body, manager);
  assert.equal(result.status, 201);
  assert.equal(result.body.balance, 2);
  assert.equal((await post('stock-outs', { ...body, quantity: 3 }, manager)).status, 409);
  const history = await get('stock-outs', manager);
  assert.ok(history.body.data.some((r: any) =>
    r.number === result.body.number && r.quantity === 2 && r.imei === null && r.externalReference === body.externalReference,
  ));
 });
 await t.test('HU1: celular con datos e IMEI unico incrementa stock',async()=>{
 const b={code:'HU-PHONE',name:'Celular HU',model:'HU',color:'Negro',storage:'128 GB',initialImei:'888000000000001',initialLocationId:source.id,categoryId:look.categories[0].id,brandId:look.brands[0].id,minStock:2,serialized:true};
 assert.equal((await post('products',{...b,color:''},warehouse)).status,400);const r=await post('products',b,warehouse);assert.equal(r.status,201,JSON.stringify(r.body));assert.equal((await db.inventory.findUniqueOrThrow({where:{productId_locationId:{productId:r.body.id,locationId:source.id}}})).available,1);assert.equal((await post('products',{...b,code:'HU-DUP'},warehouse)).status,409);assert.equal(await db.product.count({where:{code:'HU-DUP'}}),0);
 });
 await t.test('HU6: diferencia bloquea recepcion hasta resolverla',async()=>{
 const r=await post('transfers',{originId:source.id,destinationId:store.id,lines:[{productId:accessory.id,quantity:1}]},warehouse);assert.equal(r.status,201);const path='transfers/'+r.body.id;
 assert.equal((await post(path+'/send',{},warehouse)).status,200);assert.equal((await post(path+'/discrepancy',{resolution:'Falta verificar caja'},manager)).status,200);assert.equal((await post(path+'/receive',{},manager)).status,409);assert.equal((await post(path+'/resolve-difference',{resolution:'Caja encontrada'},manager)).status,403);assert.equal((await post(path+'/resolve-difference',{resolution:'Caja encontrada'},warehouse)).status,200);assert.equal((await post(path+'/receive',{},manager)).status,200);
 });
 await t.test('HU7: solicitud y aprobacion con alcance de tienda',async()=>{
 const b={productId:accessory.id,locationId:store.id,quantity:3,reason:'Reponer unidades agotadas'};const r=await post('replenishments',b,manager);assert.equal(r.status,201,JSON.stringify(r.body));assert.ok((await get('replenishments',warehouse)).body.data.some((x:any)=>x.id===r.body.id));const path='replenishments/'+r.body.id;
 assert.equal((await post(path+'/approve',{resolution:'Reposicion aprobada'},manager)).status,403);assert.equal((await post(path+'/approve',{resolution:'Reposicion aprobada'},warehouse)).status,200);assert.equal((await post(path+'/reject',{resolution:'Rechazo duplicado'},warehouse)).status,409);assert.equal((await post('replenishments',{...b,locationId:north.id},manager)).status,403);
 });
 await t.test('HU12-13: minimo por local independiente y alerta',async()=>{
 const inv=await db.inventory.findUniqueOrThrow({where:{productId_locationId:{productId:accessory.id,locationId:store.id}}});const b={minStock:inv.available+1};
 assert.equal((await auth(request(app).put('/api/inventory/'+inv.id+'/minimum').send(b),seller)).status,403);assert.equal((await auth(request(app).put('/api/inventory/'+inv.id+'/minimum').send(b))).status,200);assert.ok((await get('reports/low-stock')).body.data.some((r:any)=>r.Documento===inv.id));assert.equal((await db.inventory.findUniqueOrThrow({where:{productId_locationId:{productId:accessory.id,locationId:north.id}}})).minStock,null);
 });


 await t.test('El inventario omite costos y bloquea la baja con stock',async()=>{
  const detail = await get('products/'+accessory.id);
  assert.equal(detail.status,200);
  assert.equal(Object.hasOwn(detail.body,'purchasePrice'),false);
  assert.equal(Object.hasOwn(detail.body,'salePrice'),false);
  assert.equal((await get('products/'+accessory.id+'/price-history')).status,404);
  const entry = await db.auditLog.create({data:{action:'UPDATE',module:'products',entityId:accessory.id,before:{name:accessory.name,purchasePrice:12},after:{product:{name:accessory.name,purchasePrice:14}}}});
  const history = await get('audit/'+entry.id);
  assert.equal(history.status,200);
  assert.deepEqual(history.body.before,{name:accessory.name});
  assert.deepEqual(history.body.after,{product:{name:accessory.name}});
  assert.equal((await auth(request(app).put('/api/products/'+accessory.id).send({active:false}))).status,400);
 });
 await t.test('HU24: conteo unico, diferencias y rechazo de conteos obsoletos',async()=>{
 const inv=await db.inventory.findUniqueOrThrow({where:{productId_locationId:{productId:accessory.id,locationId:source.id}}});const b={productId:accessory.id,locationId:source.id,counted:inv.available-1,reason:'Conteo semanal'};const r=await post('stock-counts',b,warehouse);assert.equal(r.status,201,JSON.stringify(r.body));assert.equal(r.body.difference,-1);assert.equal((await post('stock-counts/'+r.body.id+'/confirm',{},warehouse)).status,200);assert.equal((await post('stock-counts/'+r.body.id+'/confirm',{},warehouse)).status,409);
 const updated=await db.inventory.findUniqueOrThrow({where:{id:inv.id}});assert.equal(updated.available,inv.available-1);assert.equal(updated.reserved,inv.reserved);const stale=await post('stock-counts',b,warehouse);await db.inventory.update({where:{id:inv.id},data:{updatedAt:new Date(Date.now()+1000)}});assert.equal((await post('stock-counts/'+stale.body.id+'/confirm',{},warehouse)).status,409);
 const hu=await db.product.findUniqueOrThrow({where:{code:'HU-PHONE'}});const c=await post('stock-counts',{productId:hu.id,locationId:source.id,counted:0,imeis:[],reason:'No se encontro unidad'},warehouse);assert.equal((await post('stock-counts/'+c.body.id+'/confirm',{},warehouse)).status,200);assert.equal((await db.productUnit.findUniqueOrThrow({where:{imei:'888000000000001'}})).status,'MISSING');
 });

 await t.test('HU26: tercer fallo bloquea y 30 minutos inactivos expiran sesion',async()=>{
 const login=(password:string)=>request(app).post('/api/auth/login').send({username:'vendedor',password});assert.equal((await login('incorrecta')).status,401);assert.equal((await login('incorrecta')).status,401);assert.equal((await login('incorrecta')).status,429);assert.equal((await login(process.env.SEED_PASSWORD!)).status,429);const user=await db.user.findUniqueOrThrow({where:{username:'vendedor'}});await db.user.update({where:{id:user.id},data:{lockedUntil:new Date(Date.now()-1000)}});const r=await login(process.env.SEED_PASSWORD!);assert.equal(r.status,200);assert.equal((await get('payments',r.body.token)).status,404);assert.equal((await get('users',r.body.token)).status,403);await db.session.updateMany({where:{userId:user.id},data:{lastActivityAt:new Date(Date.now()-31*60000)}});assert.equal((await get('auth/me',r.body.token)).status,401);
 });

 await t.test('Solo inventario: rutas comerciales retiradas y stock conservado',async()=>{
 const before=await db.inventory.findMany({orderBy:{id:'asc'}});
 for(const module of ['sales','payments','customers','reservations','returns','warranties','discount-requests','invoices']){
  assert.equal((await get(module)).status,404);
  assert.equal((await post(module,{})).status,404);
 }
 assert.deepEqual(await db.inventory.findMany({orderBy:{id:'asc'}}),before);
 const dash=(await get('dashboard')).body;assert.equal('monthlySales' in dash,false);assert.equal(typeof dash.lowStockCount,'number');
 });
 await t.test('Tiendas: nombres comerciales y ubicaciones archivadas fuera del dashboard',async()=>{
 const before=(await get('dashboard')).body;
 const archived=await db.location.create({data:{name:'Ubicación archivada de prueba',address:'Prueba',kind:'STORE',active:false,store:{create:{}}}});
 await db.inventory.create({data:{locationId:archived.id,productId:accessory.id,available:77}});
 const after=(await get('dashboard')).body;assert.equal(after.totalStores,before.totalStores);assert.equal(after.available,before.available);assert.ok(!after.stockByLocation.some((l:any)=>l.label===archived.name));
 const stores=(await get('stores')).body;assert.equal(stores.total,3);assert.ok(stores.data.some((l:any)=>l.name==='FONNO Importaciones'));assert.ok(!stores.data.some((l:any)=>l.id===archived.id));
 });
 await t.test('Celular dual IMEI: tienda, sin precio, una sola unidad y duplicados bloqueados',async()=>{
 const body={code:'DUAL-TEST',name:'Dual',model:'Modelo',color:'Negro',ram:'8 GB',storage:'128 GB',initialImei:'777000000000001',initialImei2:'777000000000002',initialLocationId:store.id,categoryId:look.categories[0].id,brandId:look.brands[0].id,minStock:1,serialized:true};
 const r=await post('products',body);assert.equal(r.status,201,JSON.stringify(r.body));assert.equal(Object.hasOwn(r.body,"purchasePrice"),false);
 const persisted=await db.product.findUniqueOrThrow({where:{id:r.body.id}});assert.equal(persisted.ram,'8 GB');assert.equal(persisted.storage,'128 GB');
 assert.equal((await auth(request(app).put('/api/products/'+r.body.id).send({ram:'12 GB',storage:'256 GB'}))).status,200);
 assert.equal((await auth(request(app).put('/api/products/'+r.body.id).send({description:'Memoria conservada'}))).status,200);
 const reloaded=(await get('products/'+r.body.id)).body;assert.equal(reloaded.ram,'12 GB');assert.equal(reloaded.storage,'256 GB');
 assert.equal((await auth(request(app).put('/api/products/'+r.body.id).send({ram:'ocho'}))).status,422);
 assert.equal((await get('products/'+product.id)).body.ram,'');
 const units=await db.productUnit.findMany({where:{productId:r.body.id}});assert.equal(units.length,1);assert.equal(units[0].imei2,body.initialImei2);assert.equal(units[0].locationId,store.id);
 assert.equal((await db.inventory.findUniqueOrThrow({where:{productId_locationId:{productId:r.body.id,locationId:store.id}}})).available,1);
 assert.equal((await get('product-units?search='+body.initialImei2)).body.total,1);
 const count = { productId:r.body.id, locationId:store.id, counted:1, reason:'Conteo por IMEI secundario' };
 assert.equal((await post('stock-counts',{...count,imeis:[body.initialImei,body.initialImei2],counted:2})).status,400);
 assert.equal((await post('stock-counts',{...count,imeis:[body.initialImei2]})).status,201);
 for(const imei of [body.initialImei,body.initialImei2]){const failed=await post('products',{...body,code:'DUP-'+imei,initialImei:imei,initialImei2:undefined});assert.equal(failed.status,409,JSON.stringify(failed.body));assert.equal(await db.product.count({where:{code:'DUP-'+imei}}),0);}
 assert.equal((await post('products',{...body,code:'SAME',initialImei:'777000000000003',initialImei2:'777000000000003'})).status,400);
 const one=await post('products',{...body,code:'ONE',initialImei:'777000000000004',initialImei2:undefined,initialLocationId:source.id});assert.equal(one.status,201);assert.equal((await db.productUnit.findFirstOrThrow({where:{productId:one.body.id}})).imei2,null);
 const invalid=await post('products',{...body,code:'BAD',initialImei:'777000000000005',initialImei2:'123'});assert.equal(invalid.status,422);
 await assert.rejects(db.productUnit.create({data:{productId:r.body.id,locationId:store.id,imei:body.initialImei2}}));
 });
 await t.test('Logout revoca la sesión en backend',async()=>{assert.equal((await post('auth/logout',{},seller)).status,200);assert.equal((await get('auth/me',seller)).status,401);});
});
}finally{await db.$disconnect();await admin.$executeRawUnsafe(`DROP DATABASE "${database}" WITH (FORCE)`);await admin.$disconnect();}
