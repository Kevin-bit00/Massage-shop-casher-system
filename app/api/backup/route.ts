import {env} from 'cloudflare:workers';
import {getSession,sameOrigin,takeLoginAttempt,verifyPassword} from '../../../lib/shop-auth.mjs';
import {readShop,readSnapshot,saveShop} from '../../../lib/shop-store.mjs';
import {makeBackup,parseBackup,MAX_BACKUP_BYTES} from '../../../lib/backup.mjs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store','Vary':'Cookie'};
export async function GET(request:Request){
 try{if(!await getSession(request,env))return Response.json({error:'Please log in first.'},{status:401,headers});if(!env.DB)throw new Error('Shop data is not set up yet.');const url=new URL(request.url);
 if(url.searchParams.has('list')){const result=await env.DB.prepare('SELECT id,created_at,kind,revision FROM shop_snapshots ORDER BY created_at DESC,rowid DESC LIMIT 30').all();return Response.json({snapshots:result.results},{headers});}
 const id=url.searchParams.get('id');const record=id?await readSnapshot(env.DB,id):await readShop(env.DB);const backup=await makeBackup(record.state,record.revision,'createdAt' in record?record.createdAt:Date.now());return Response.json(backup,{headers:{...headers,'Content-Disposition':`attachment; filename="massage-shop-backup-${backup.createdAt.replace(/[:.]/g,'-')}.json"`}});
 }catch{return Response.json({error:'Could not download backup. Try again.'},{status:503,headers});}
}
export async function POST(request:Request){
 if(!sameOrigin(request))return Response.json({error:'This request is not allowed.'},{status:403,headers});
 try{if(!await getSession(request,env))return Response.json({error:'Please log in first.'},{status:401,headers});if(!env.DB)throw new Error('Shop data is not set up yet.');
 if(Number(request.headers.get('content-length'))>MAX_BACKUP_BYTES+4096)throw new Error('Backup file is too large.');const raw=await request.text();if(new TextEncoder().encode(raw).length>MAX_BACKUP_BYTES+4096)throw new Error('Backup file is too large.');const body=JSON.parse(raw);
 if(body.confirmation!=='RESTORE')throw new Error('Type RESTORE to confirm.');if(!await takeLoginAttempt(env))return Response.json({error:'Too many tries. Wait 1 minute, then try again.'},{status:429,headers});if(!await verifyPassword(body.password,env.SHOP_LOGIN_PASSWORD_HASH))return Response.json({error:'Account or password is wrong. Please try again.'},{status:403,headers});
 const backup=await parseBackup(body.backup);const current=await readShop(env.DB);if(body.revision!==current.revision)return Response.json({error:'Another page changed the records. Refresh and try again.'},{status:409,headers});
 return Response.json(await saveShop(env.DB,current,backup.state,{restore:true}),{headers});
 }catch(error){return Response.json({error:error instanceof Error?error.message:'Could not restore backup.'},{status:400,headers});}
}
