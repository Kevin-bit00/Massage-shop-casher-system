import { env } from 'cloudflare:workers';
import { transition } from '../../../lib/engine.mjs';
import { getSession } from '../../../lib/shop-auth.mjs';
import {readShop,saveShop} from '../../../lib/shop-store.mjs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
async function read(){if(!env.DB)throw new Error('Shop data is not set up yet.');return readShop(env.DB);}
export async function GET(request:Request) {
  try {
    if(!await getSession(request,env)) return Response.json({error:'Please log in first.'},{status:401,headers});
  } catch {return Response.json({error:'Login is not available. Try again shortly.'},{status:503,headers});}
  try {return Response.json(await read(),{headers});} catch {return Response.json({error:'Shop data is not available. Try again shortly. No payment was saved by this request.'},{status:503,headers});}
}
export async function POST(request:Request) {
  let session;
  try {
    session=await getSession(request,env);
    if(!session) return Response.json({error:'Please log in first.'},{status:401,headers});
  } catch {return Response.json({error:'Login is not available. Try again shortly.'},{status:503,headers});}
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin) return Response.json({error:'This request is not allowed.'},{status:403,headers});
  try {
    const raw=await request.text(); if(raw.length>20000) throw new Error('Too much information was sent.');
    const body=JSON.parse(raw), current=await read();
    if(body.revision!==current.revision) return Response.json({error:'Another page changed the records. Refresh and try again.'},{status:409,headers});
    const state=transition(current.state,{...body.action,actor:session.username},Date.now());
    const db=env.DB;
    if(!db) throw new Error('Shop data is not set up yet.');
    return Response.json(await saveShop(db,current,state,{close:body.action.type==='close',voidSale:body.action.type==='void',refund:body.action.type==='refund'}),{headers});
  } catch(error) {return Response.json({error:error instanceof Error?error.message:'Could not save. Refresh and check Sales before trying again.'},{status:400,headers});}
}
