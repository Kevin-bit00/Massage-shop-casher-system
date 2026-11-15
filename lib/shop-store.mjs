import {initialState,dayOf} from './engine.mjs';
export const collections=['employees','services','attendance','orders'];
export async function readShop(db){
 await db.prepare('INSERT OR IGNORE INTO shop_state (id,revision,data) VALUES (1,0,?)').bind(JSON.stringify(initialState())).run();
 const results=await db.batch([db.prepare('SELECT revision,data FROM shop_state WHERE id=1'),db.prepare('SELECT collection,data FROM shop_records ORDER BY rowid')]);
 const row=results[0].results[0];if(!row)throw new Error('Could not load shop data.');const state=JSON.parse(row.data);
 for(const key of collections){const records=results[1].results.filter(r=>r.collection===key);if(records.length)state[key]=records.map(r=>JSON.parse(r.data));else if(key!=='services')state[key]=[];}
 return {revision:row.revision,state,serverNow:Date.now()};
}
function snapshotStatements(db,current,token,id,kind,now){
 const meta=JSON.stringify({shop:current.state.shop,closed:current.state.closed,services:current.state.services});
 return [db.prepare('INSERT OR IGNORE INTO shop_snapshots (id,created_at,kind,revision,meta,write_token) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM shop_state WHERE id=1 AND write_token=?)').bind(id,now,kind,current.revision,meta,token,token),db.prepare('INSERT OR IGNORE INTO shop_snapshot_records (snapshot_id,collection,id,data) SELECT ?,collection,id,data FROM shop_records WHERE EXISTS (SELECT 1 FROM shop_snapshots WHERE id=? AND write_token=?)').bind(id,id,token)];
}
export async function saveShop(db,current,state,{restore=false,close=false,voidSale=false,refund=false,now=Date.now()}={}){
 const token=crypto.randomUUID(),meta=JSON.stringify({shop:state.shop,closed:state.closed,services:state.services});
 const statements=[db.prepare('UPDATE shop_state SET data=?,revision=revision+1,write_token=? WHERE id=1 AND revision=?').bind(meta,token,current.revision)];
 statements.push(...snapshotStatements(db,current,token,'day-'+dayOf(now),'Daily safety copy',now));
 if(restore||close||voidSale||refund)statements.push(...snapshotStatements(db,current,token,crypto.randomUUID(),restore?'Before restore':voidSale?'Before void':refund?'Before refund':'Before closing',now));
 if(restore)statements.push(db.prepare('DELETE FROM shop_records WHERE EXISTS (SELECT 1 FROM shop_state WHERE id=1 AND write_token=?)').bind(token));
 for(const key of collections){const old=new Map(current.state[key].map(r=>[r.id,JSON.stringify(r)]));let chunk=[];const flush=()=>{if(!chunk.length)return;statements.push(db.prepare("INSERT OR REPLACE INTO shop_records (collection,id,data) SELECT ?,json_extract(value,'$.id'),value FROM json_each(?) WHERE EXISTS (SELECT 1 FROM shop_state WHERE id=1 AND write_token=?)").bind(key,JSON.stringify(chunk),token));chunk=[];};let size=0;for(const record of state[key]){const serialized=JSON.stringify(record);if(!restore&&old.get(record.id)===serialized&&key!=='services')continue;if(size+serialized.length>200000){flush();size=0;}chunk.push(record);size+=serialized.length;}flush();}
 // Keep the most recent 30 restore points. Cleanup participates in the same guarded transaction.
 statements.push(db.prepare('DELETE FROM shop_snapshot_records WHERE snapshot_id IN (SELECT id FROM shop_snapshots ORDER BY created_at DESC,rowid DESC LIMIT -1 OFFSET 30) AND EXISTS (SELECT 1 FROM shop_state WHERE id=1 AND write_token=?)').bind(token));
 statements.push(db.prepare('DELETE FROM shop_snapshots WHERE id IN (SELECT id FROM shop_snapshots ORDER BY created_at DESC,rowid DESC LIMIT -1 OFFSET 30) AND EXISTS (SELECT 1 FROM shop_state WHERE id=1 AND write_token=?)').bind(token));
 const results=await db.batch(statements);if(!results[0].meta.changes)throw new Error('Another page changed the records. Refresh and try again.');
 return {state,revision:current.revision+1,serverNow:now};
}
export async function readSnapshot(db,id){const results=await db.batch([db.prepare('SELECT * FROM shop_snapshots WHERE id=?').bind(id),db.prepare('SELECT collection,data FROM shop_snapshot_records WHERE snapshot_id=? ORDER BY rowid').bind(id)]);const row=results[0].results[0];if(!row)throw new Error('Backup was not found.');const state=JSON.parse(row.meta);for(const key of collections){const items=results[1].results.filter(r=>r.collection===key);if(items.length||key!=='services')state[key]=items.map(r=>JSON.parse(r.data));}return {state,revision:row.revision,createdAt:row.created_at};}
