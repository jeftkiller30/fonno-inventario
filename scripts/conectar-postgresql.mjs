import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const backend = fileURLToPath(new URL('../backend/', import.meta.url));
const require = createRequire(resolve(backend, 'package.json'));
const { PrismaClient } = require('@prisma/client');
const dotenv = require('dotenv');
const envPath = resolve(backend, '.env');
const original = readFileSync(envPath, 'utf8');
const settings = dotenv.parse(original);
const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
if (!password) throw new Error('Debes ingresar la contrasena de PostgreSQL.');
const url = new URL('postgresql://postgres@127.0.0.1:5432/postgres?schema=public');
url.password = password;
const admin = new PrismaClient({ datasourceUrl: url.toString() });
let database;
try {
  await admin.$connect();
  const existing = await admin.$queryRaw`SELECT datname FROM pg_database WHERE datname = 'fonno_inventory'`;
  if (!existing.length) {
    await admin.$executeRawUnsafe('CREATE DATABASE "fonno_inventory"');
    console.log('Base fonno_inventory creada en PostgreSQL instalado.');
  }
  url.pathname = '/fonno_inventory';
  database = new PrismaClient({ datasourceUrl: url.toString() });
  const tables = await database.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  if (tables.length) {
    throw new Error('La base fonno_inventory ya contiene tablas. Se conserva sin cambios; solicita revisar esa base antes de conectarla.');
  }
  const childEnv = { ...process.env, ...settings, DATABASE_URL: url.toString() };
  function run(script, args = []) {
    const result = spawnSync(process.execPath, [resolve(backend, script), ...args], {
      cwd: backend, env: childEnv, encoding: 'utf8', windowsHide: true,
    });
    // Do not print connection strings or credentials from child diagnostics.
    if (result.status !== 0) throw new Error('No se pudo completar ' + script + '. La conexion anterior sigue guardada.');
  }
  console.log('Creando tablas y usuarios iniciales...');
  run('node_modules/typescript/bin/tsc');
  run('scripts/migrate.mjs', []);
  run('dist/prisma/seed.js');
  const users = await database.user.count();
  const products = await database.product.count();
  const line = 'DATABASE_URL="' + url.toString() + '"';
  const updated = /^DATABASE_URL=.*$/m.test(original)
    ? original.replace(/^DATABASE_URL=.*$/m, () => line)
    : original + '\n' + line + '\n';
  writeFileSync(envPath, updated, { mode: 0o600 });
  console.log(`Conexion verificada: ${users} usuarios y ${products} productos.`);
  console.log('Sistema conectado a PostgreSQL en 127.0.0.1:5432/fonno_inventory.');
  console.log('La base anterior del puerto 54329 se conserva. Esta base contiene datos iniciales nuevos.');
  console.log('Para abrir el sistema ejecuta npm run start:local desde fonno-inventario.');
} catch (error) {
  if (error.errorCode === 'P1000' || error.code === 'P1000') {
    console.error('PostgreSQL rechazo la contrasena del usuario postgres.');
  } else if (error.errorCode === 'P1001' || error.code === 'P1001') {
    console.error('No se pudo conectar con PostgreSQL en 127.0.0.1:5432.');
  } else {
    console.error(String(error.message).split(password).join('[oculta]').split(url.toString()).join('[conexion]'));
  }
  process.exitCode = 1;
} finally {
  await admin.$disconnect();
  if (database) await database.$disconnect();
}
