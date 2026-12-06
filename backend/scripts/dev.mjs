import { spawn,spawnSync } from 'node:child_process';
const result=spawnSync(process.execPath,['node_modules/typescript/bin/tsc'],{stdio:'inherit',windowsHide:true});if(result.status!==0)process.exit(result.status||1);
const compiler=spawn(process.execPath,['node_modules/typescript/bin/tsc','--watch','--preserveWatchOutput'],{stdio:'inherit',windowsHide:true});
const server=spawn(process.execPath,['--watch','dist/src/server.js'],{stdio:'inherit',windowsHide:true});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{compiler.kill();server.kill();process.exit();});
