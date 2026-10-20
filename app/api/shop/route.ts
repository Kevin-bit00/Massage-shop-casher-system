import { env } from 'cloudflare:workers';
import { initialState, transition } from '../../../lib/engine.mjs';
import { getSession } from '../../../lib/shop-auth.mjs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
async function read() {
  if(!env.DB) throw new Error('Shop data is not set up yet.');
  await env.DB.prepare('INSERT OR IGNORE INTO shop_state (id, revision, data) VALUES (1, 0, ?)').bind(JSON.stringify(initialState())).run();
  const results=await env.DB.batch([
    env.DB.prepare('SELECT revision, data FROM shop_state WHERE id=1'),
    env.DB.prepare('SELECT collection, data FROM shop_records ORDER BY rowid'),
  ]);
  const row=results[0].results[0] as unknown as {revision:number,data:string};
  if(!row) throw new Error('Could not load shop data.');
  const state=JSON.parse(row.data);
  for(const key of ['employees','services','attendance','orders']) {
    const records=(results[1].results as {collection:string,data:string}[]).filter(record=>record.collection===key);
    if(records.length) state[key]=records.map(record=>JSON.parse(record.data as string));
    else if(key!=='services') state[key]=[];
  }
  return {revision:row.revision,state,serverNow:Date.now()};
}
export async function GET(request:Request) {
  try {
    if(!await getSession(request,env)) return Response.json({error:'Please log in first.'},{status:401,headers});
  } catch {return Response.json({error:'Login is not available. Try again shortly.'},{status:503,headers});}
  try {return Response.json(await read(),{headers});} catch {return Response.json({error:'Shop data is not available. Try again shortly. No payment was saved by this request.'},{status:503,headers});}
}
export async function POST(request:Request) {
  try {
    if(!await getSession(request,env)) return Response.json({error:'Please log in first.'},{status:401,headers});
  } catch {return Response.json({error:'Login is not available. Try again shortly.'},{status:503,headers});}
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin) return Response.json({error:'This request is not allowed.'},{status:403,headers});
  try {
    const raw=await request.text(); if(raw.length>20000) throw new Error('Too much information was sent.');
    const body=JSON.parse(raw), current=await read();
    if(body.revision!==current.revision) return Response.json({error:'Another page changed the records. Refresh and try again.'},{status:409,headers});
    const state=transition(current.state,body.action,Date.now());
    const db=env.DB;
    if(!db) throw new Error('Shop data is not set up yet.');
    const writeToken=crypto.randomUUID();
    const statements=[db.prepare('UPDATE shop_state SET data=?, revision=revision+1, write_token=? WHERE id=1 AND revision=?').bind(JSON.stringify({shop:state.shop,closed:state.closed,services:initialState().services}),writeToken,current.revision)];
    for(const key of ['employees','services','attendance','orders']) {
      const oldById=new Map(current.state[key].map((record:{id:string})=>[record.id,JSON.stringify(record)]));
      for(const record of state[key]) {
        const serialized=JSON.stringify(record);
        if(oldById.get(record.id)===serialized&&key!=='services') continue;
        statements.push(db.prepare('INSERT OR REPLACE INTO shop_records (collection,id,data) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM shop_state WHERE id=1 AND write_token=?)').bind(key,record.id,serialized,writeToken));
      }
    }
    const results=await db.batch(statements);
    if(!results[0].meta.changes) return Response.json({error:'Another page just saved a change. Refresh and try again.'},{status:409,headers});
    return Response.json({state,revision:current.revision+1,serverNow:Date.now()},{headers});
  } catch(error) {return Response.json({error:error instanceof Error?error.message:'Could not save. Refresh and check Sales before trying again.'},{status:400,headers});}
}
