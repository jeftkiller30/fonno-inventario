import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { db, transaction } from '../config/db.js';
import { check } from '../utils/errors.js';
import { audit } from '../services/audit.js';import { hasAssignedLocation } from '../services/access.js';
import { authenticate, secret, sessionSeconds } from '../middlewares/auth.js';
export const auth = Router();
const password = z.string().min(12).max(128);
auth.use(rateLimit({windowMs:15*60*1000,limit:50,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Demasiados intentos. Inténtelo más tarde.'}}));
auth.post('/login',async(req,res)=>{
 const body=z.object({username:z.string().min(1).max(120),password:z.string().min(1).max(128)}).parse(req.body);
 const outcome=await transaction(async tx=>{
  const u=await tx.user.findFirst({   where:{OR:[{username:body.username},{email:body.username}]},   include:{role:{select:{code:true}},location:{select:{kind:true,active:true}}},  });
  if(!u||!u.active||u.blocked||!hasAssignedLocation(u.role.code,u.location))return {user:null,locked:false};
  if(u.lockedUntil&&u.lockedUntil>new Date())return {user:null,locked:true};
  if(!await bcrypt.compare(body.password,u.passwordHash)){
   const count=(u.lockedUntil?0:u.failedAttempts)+1;await tx.user.update({where:{id:u.id},data:{failedAttempts:count,lockedUntil:count>=3?new Date(Date.now()+15*60000):null}});return {user:null,locked:count>=3};
  }
  await tx.user.update({where:{id:u.id},data:{failedAttempts:0,lockedUntil:null}});return {user:u,locked:false};
 });
 check(!outcome.locked,'Acceso bloqueado temporalmente por 15 minutos tras 3 intentos fallidos.',429);
 check(outcome.user,'Usuario o contraseña incorrectos.',401);const u=outcome.user;
 const s=await transaction(async tx=>{const session=await tx.session.create({data:{userId:u.id,expiresAt:new Date(Date.now()+sessionSeconds*1000)}}); await tx.user.update({where:{id:u.id},data:{lastLogin:new Date()}}); await audit(tx,u.id,'LOGIN','auth',u.id,undefined,undefined,req.ip);return session;});
 res.json({token:jwt.sign({sid:s.id},secret,{subject:u.id,expiresIn:sessionSeconds,algorithm:'HS256'})});
});
const recoveryMessage = 'Contacta al administrador general para recuperar tu acceso.';auth.post('/forgot-password', (_req, res) => res.json({message:recoveryMessage}));auth.post('/reset-password', (_req, res) => res.status(410).json({message:recoveryMessage}));
auth.get('/me',authenticate,(req,res)=>res.json(req.actor));
auth.post('/logout',authenticate,async(req,res)=>{await db.session.update({where:{id:req.actor.sessionId},data:{revoked:true}});res.json({message:'Sesión cerrada.'});});
auth.post('/change-password',authenticate,async(req,res)=>{
 const b=z.object({currentPassword:z.string().max(128),password}).parse(req.body);const u=await db.user.findUniqueOrThrow({where:{id:req.actor.id}});check(await bcrypt.compare(b.currentPassword,u.passwordHash),'Contraseña actual incorrecta.');
 await transaction(async tx=>{await tx.user.update({where:{id:u.id},data:{passwordHash:await bcrypt.hash(b.password,12)}});await tx.session.updateMany({where:{userId:u.id},data:{revoked:true}});await audit(tx,u.id,'PASSWORD_CHANGE','auth',u.id);});res.json({message:'Contraseña actualizada. Inicie sesión nuevamente.'});
});
