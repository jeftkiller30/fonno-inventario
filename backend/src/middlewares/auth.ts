import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../config/db.js';
import { check } from '../utils/errors.js';
import { can, hasAssignedLocation, roleAllowsPermission } from '../services/access.js';
export const secret = process.env.JWT_SECRET || '';
check(secret.length >= 32, 'JWT_SECRET debe tener al menos 32 caracteres.');
const expiration=/^(\d+)([smhd])$/.exec(process.env.JWT_EXPIRES_IN||'8h');
check(expiration,'JWT_EXPIRES_IN debe usar segundos, minutos, horas o días: 8h.');
export const sessionSeconds=Number(expiration[1])*({s:1,m:60,h:3600,d:86400}[expiration[2]]||1);
check(sessionSeconds>0&&sessionSeconds<=2592000,'La sesión debe durar como máximo 30 días.');
export const authenticate: RequestHandler = async (req, _res, next) => {
 try {
  const token = req.headers.authorization?.replace(/^Bearer /,''); check(token, 'Inicie sesión.', 401);
  let payload: jwt.JwtPayload; try { payload = jwt.verify(token, secret, {algorithms:['HS256']}) as jwt.JwtPayload; } catch { throw Object.assign(new Error('Sesión inválida o vencida.'),{status:401}); }
  const session = await db.session.findUnique({
    where: { id: String(payload.sid) },
    include: { user: { include: {
      role: { include: { permissions: { include: { permission: true } } } },
      location: { select: { kind: true, active: true } },
    } } },
  });
  check(session && !session.revoked && session.expiresAt > new Date() && session.lastActivityAt.getTime()>Date.now()-30*60000 && session.user.active && !session.user.blocked && session.user.id === payload.sub, 'Sesión inválida o vencida.', 401);
  const u = session.user;
  check(hasAssignedLocation(u.role.code, u.location), 'Su cuenta no tiene una ubicación activa válida.', 403);
  await db.session.update({where:{id:session.id},data:{lastActivityAt:new Date()}});
  req.actor = {id:u.id,name:u.name,surname:u.surname,email:u.email,username:u.username,role:u.role.code,roleName:u.role.name,locationId:u.locationId,permissions:u.role.permissions.map(p=>p.permission.code).filter(permission=>roleAllowsPermission(u.role.code, permission)),sessionId:session.id}; next();
 } catch(e) { next(e); }
};
export const authorize = (p: string): RequestHandler => (req,_res,next)=>{ try { check(can(req.actor,p),'No tiene permiso para esta acción.',403); next(); } catch(e) {next(e);} };
