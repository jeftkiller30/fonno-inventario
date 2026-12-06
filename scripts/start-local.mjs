import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
const root=process.cwd(),backend=resolve(root,'backend'),frontend=resolve(root,'frontend');
if(!existsSync(resolve(backend,'.env')))throw new Error('Ejecute npm run configure primero.');
const require=createRequire(resolve(backend,'package.json'));require('dotenv').config({path:resolve(backend,'.env')});
const {PrismaClient}=require('@prisma/client');const db=new PrismaClient();
const children=[];const run=(file,args,cwd)=>{const r=spawnSync(process.execPath,[file,...args],{cwd,stdio:'inherit',windowsHide:true});if(r.status!==0)throw new Error('Falló: '+file);};
const launch=(file,args,cwd)=>{const child=spawn(process.execPath,[file,...args],{cwd,stdio:'inherit',windowsHide:true});children.push(child);return child;};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let closing=false;let ownsDatabase=false;async function stop(){if(closing)return;closing=true;if(ownsDatabase&&process.platform==='win32')spawnSync(resolve(backend,'node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe'),['-D',resolve(backend,'.postgres'),'-m','fast','stop'],{stdio:'inherit',windowsHide:true});for(const c of children.reverse())c.kill('SIGINT');await db.$disconnect();setTimeout(()=>process.exit(),1000);}
process.on('SIGINT',()=>void stop());process.on('SIGTERM',()=>void stop());
try{
 run('node_modules/typescript/bin/tsc',[],backend);
 let connected=false;try{await db.$queryRaw`SELECT 1`;connected=true;}catch{const u=new URL(process.env.DATABASE_URL);if(!['localhost','127.0.0.1'].includes(u.hostname))throw new Error('Inicie el PostgreSQL externo configurado.');ownsDatabase=true;launch('dist/scripts/postgres.js',[],backend);}
 for(let i=0;!connected&&i<40;i++){await delay(500);try{await db.$queryRaw`SELECT 1`;connected=true;}catch{/* Espera del servicio local. */}}
 if(!connected)throw new Error('No se pudo conectar a PostgreSQL.');
 run('scripts/migrate.mjs',[],backend);
 if(await db.user.count()===0)run('dist/prisma/seed.js',[],backend);
 await db.$disconnect();
 launch('dist/src/server.js',[],backend);
 launch('node_modules/@angular/cli/bin/ng.js',['serve','--host','127.0.0.1','--port','4200','--prebundle=false'],frontend);
 console.log('\nFONNO: http://localhost:4200 · API: http://localhost:3000/api\nPresione Ctrl+C para detener los servicios iniciados por este comando.');
 for(const child of children)child.on('exit',code=>{if(!closing){console.error('Un servicio se cerró con código',code);void stop();}});
}catch(error){console.error(error.message);await stop();process.exitCode=1;}
