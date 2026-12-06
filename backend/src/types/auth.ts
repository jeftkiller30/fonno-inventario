import { RoleCode } from '@prisma/client';
export interface Actor { id: string; name: string; surname: string; email: string; username: string; role: RoleCode; roleName: string; locationId: string | null; permissions: string[]; sessionId: string; }
declare module 'express-serve-static-core' { interface Request { actor: Actor } }
