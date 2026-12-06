import type { Tx } from '../config/db.js';
export async function number(tx:Tx,type:string){const s=await tx.setting.findUnique({where:{id:'company'}});const rows=await tx.$queryRaw<{value:bigint}[]>`SELECT nextval('document_number') as value`;return `${s?.documentPrefix||'FONNO'}-${type}-${String(rows[0].value).padStart(7,'0')}`;}
