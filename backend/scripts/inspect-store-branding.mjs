import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
const db=new PrismaClient();
try {
 for(const l of await db.location.findMany({orderBy:{createdAt:'asc'},include:{store:true}})){
  const stocks=await db.inventory.findMany({where:{locationId:l.id,OR:[{available:{not:0}},{reserved:{not:0}}]},include:{product:{select:{name:true,serialized:true}}}});
  const pendingTransfers = await db.transfer.count({where:{OR:[{originId:l.id},{destinationId:l.id}],status:{in:['PENDING','SENT']}}});
  console.log(JSON.stringify({id:l.id,name:l.name,kind:l.kind,active:l.active,stock:stocks.map(s=>({productId:s.productId,name:s.product.name,serialized:s.product.serialized,available:s.available,reserved:s.reserved})),units:await db.productUnit.count({where:{locationId:l.id}}),users:await db.user.count({where:{locationId:l.id}}),pendingTransfers}));
 }
}finally{await db.$disconnect();}
