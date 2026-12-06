import 'dotenv/config';
import EmbeddedPostgres from 'embedded-postgres';
import { PrismaClient } from '@prisma/client';
import { existsSync,writeFileSync,unlinkSync } from 'node:fs';
import { spawn,spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const url=new URL(process.env.DATABASE_URL||'');
if(!['localhost','127.0.0.1'].includes(url.hostname))throw new Error('db:start solo administra una base local.');
const name=url.pathname.slice(1);if(!/^[a-zA-Z0-9_]+$/.test(name))throw new Error('Nombre de base inválido.');
let stop:()=>Promise<unknown>;
if(process.platform==='win32'){
 const bin=resolve('node_modules/@embedded-postgres/windows-x64/native/bin');
 if(!existsSync('.postgres/PG_VERSION')){const passwordFile='.pg-pass-init';writeFileSync(passwordFile,decodeURIComponent(url.password),{mode:0o600});try{const init=spawnSync(resolve(bin,'initdb.exe'),['-D','.postgres','-U',decodeURIComponent(url.username),'--pwfile='+passwordFile,'--auth=scram-sha-256','--encoding=UTF8','--locale=C'],{stdio:'inherit',windowsHide:true});if(init.status!==0)throw new Error('No se pudo inicializar PostgreSQL.');}finally{unlinkSync(passwordFile);}}
 const child=spawn(resolve(bin,'postgres.exe'),['-D','.postgres','-h','127.0.0.1','-p',url.port||'5432'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 await new Promise<void>((done,reject)=>{const timeout=setTimeout(()=>reject(new Error('PostgreSQL no respondió en 30 segundos.')),30000);child.stderr.on('data',(b:Buffer)=>{const s=b.toString();process.stderr.write(s);if(s.includes('ready to accept connections')){clearTimeout(timeout);done();}});child.on('error',reject);child.on('exit',code=>{clearTimeout(timeout);reject(new Error('PostgreSQL terminó: '+code));});});
 stop=async()=>{spawnSync(resolve(bin,'pg_ctl.exe'),['-D','.postgres','-m','fast','stop'],{windowsHide:true,stdio:'inherit'});};
}else{
 const pg=new EmbeddedPostgres({databaseDir:'.postgres',user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),port:Number(url.port)||5432,persistent:true,authMethod:'scram-sha-256',postgresFlags:['-h','127.0.0.1']});if(!existsSync('.postgres/PG_VERSION'))await pg.initialise();await pg.start();stop=()=>pg.stop();
}
const adminUrl=new URL(url);adminUrl.pathname='/postgres';const client=new PrismaClient({datasourceUrl:adminUrl.toString()});
try{const rows=await client.$queryRaw<{datname:string}[]>`SELECT datname FROM pg_database WHERE datname=${name}`;if(!rows.length)await client.$executeRawUnsafe(`CREATE DATABASE "${name}"`);}finally{await client.$disconnect();}
console.log(`PostgreSQL local: 127.0.0.1:${url.port||5432}/${name}`);for(const event of ['SIGINT','SIGTERM'])process.on(event,()=>{void stop().then(()=>process.exit(0));});await new Promise(()=>{});
