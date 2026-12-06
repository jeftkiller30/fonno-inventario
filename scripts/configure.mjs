import {existsSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
if(existsSync('backend/.env'))console.log('backend/.env ya existe; se conserva la configuración.');
else{writeFileSync('backend/.env',`DATABASE_URL="postgresql://fonno:${randomBytes(18).toString('hex')}@127.0.0.1:54329/fonno_inventory"\nJWT_SECRET="${randomBytes(48).toString('hex')}"\nJWT_EXPIRES_IN=8h\nPORT=3000\nFRONTEND_URL=http://localhost:4200\nSEED_PASSWORD="${randomBytes(24).toString('base64url')}"\n`,{mode:0o600});console.log('Configuración de desarrollo creada con claves aleatorias.');}
