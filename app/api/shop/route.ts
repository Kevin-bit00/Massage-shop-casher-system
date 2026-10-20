import { env } from 'cloudflare:workers';
import { initialState, transition } from '../../../lib/engine.mjs';
import { getSession } from '../../../lib/shop-auth.mjs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
async function read() {
  if(!env.DB) throw new Error('数据库尚未配置');
  await env.DB.prepare('INSERT OR IGNORE INTO shop_state (id, revision, data) VALUES (1, 0, ?)').bind(JSON.stringify(initialState())).run();
  const results=await env.DB.batch([
    env.DB.prepare('SELECT revision, data FROM shop_state WHERE id=1'),
    env.DB.prepare('SELECT collection, data FROM shop_records ORDER BY rowid'),
  ]);
  const row=results[0].results[0] as unknown as {revision:number,data:string};
  if(!row) throw new Error('数据库读取失败');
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
    if(!await getSession(request,env)) return Response.json({error:'请先登录。'},{status:401,headers});
  } catch {return Response.json({error:'登录服务暂不可用。'},{status:503,headers});}
  try {return Response.json(await read(),{headers});} catch {return Response.json({error:'数据库暂不可用，请稍后重试；未写入任何收款。'},{status:503,headers});}
}
export async function POST(request:Request) {
  try {
    if(!await getSession(request,env)) return Response.json({error:'请先登录。'},{status:401,headers});
  } catch {return Response.json({error:'登录服务暂不可用。'},{status:503,headers});}
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin) return Response.json({error:'不允许跨站操作'},{status:403,headers});
  try {
    const raw=await request.text(); if(raw.length>20000) throw new Error('请求过大');
    const body=JSON.parse(raw), current=await read();
    if(body.revision!==current.revision) return Response.json({error:'其他页面已更新数据，请刷新后重试。'},{status:409,headers});
    const state=transition(current.state,body.action,Date.now());
    const db=env.DB;
    if(!db) throw new Error('数据库尚未配置');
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
    if(!results[0].meta.changes) return Response.json({error:'数据刚被其他页面修改，请刷新后重试。'},{status:409,headers});
    return Response.json({state,revision:current.revision+1,serverNow:Date.now()},{headers});
  } catch(error) {return Response.json({error:error instanceof Error?error.message:'操作失败，请刷新后检查订单。'},{status:400,headers});}
}
