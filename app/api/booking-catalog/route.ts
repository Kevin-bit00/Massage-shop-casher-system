import {env} from 'cloudflare:workers';
import {initialState} from '../../../lib/engine.mjs';
import {bookingServices,catalogVersion} from '../../../lib/booking-catalog.mjs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
export async function GET(){
 try{
  if(!env.DB)throw new Error();
  const result=await env.DB.batch([env.DB.prepare('SELECT data FROM shop_state WHERE id=1'),env.DB.prepare("SELECT data FROM shop_records WHERE collection='services' ORDER BY rowid")]);
  const records=result[1].results as {data:string}[];
  const meta=result[0].results[0] as {data:string}|undefined;
  const saved=records.length?records.map(r=>JSON.parse(r.data)):meta?JSON.parse(meta.data).services:initialState().services;
  const services=bookingServices(saved||[]);
  return Response.json({services,version:await catalogVersion(services)},{headers});
 }catch{return Response.json({error:'Service list is not available. Please try again.'},{status:503,headers});}
}
