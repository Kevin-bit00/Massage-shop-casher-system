import {z} from 'zod';
export const SITE_ID='appgprj_6ad4994600a081919a8703f410e7355e';
export const MAX_BACKUP_BYTES=10*1024*1024;
const id=z.string().min(1).max(100),name=z.string().min(1).max(200),money=z.number().int().min(0).max(100000000),time=z.number().int().positive(),date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>!Number.isNaN(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s);
const extra=z.object({id,name,price:money}).strict();
const nullableTime=time.nullable().optional();
const stateSchema=z.object({shop:name,closed:z.array(date).max(20000),employees:z.array(z.object({id,name}).strict()).max(1000),services:z.array(z.object({id,name,options:z.array(z.object({minutes:z.number().int().min(1).max(720),price:money}).strict()).min(1).max(12),extras:z.array(extra).max(10)}).strict()).max(1000),attendance:z.array(z.object({id,employeeId:id,day:date,inAt:time,outAt:nullableTime,withdrawn:z.boolean(),withdrawnAt:time.optional(),breaks:z.array(z.object({outAt:time,inAt:time}).strict()).optional()}).strict()).max(30000),orders:z.array(z.object({id,requestId:id,day:date,employeeId:id,employeeName:name,serviceName:name,minutes:z.number().int().min(1).max(720),base:money,extras:z.array(extra).max(10),listed:money,total:money,adjustment:z.number().int().min(-100000000).max(100000000),reason:z.string().max(200),payments:z.object({cash:money,card:money,transfer:money}).strict(),paidAt:time,startedAt:nullableTime,endsAt:nullableTime,pausedAt:nullableTime,pausedRemainingMs:z.number().int().min(1).max(43200000).nullable().optional(),completedAt:nullableTime,voidedAt:time.optional(),voidReason:z.string().trim().min(1).max(200).optional(),voidedBy:z.string().min(1).max(60).optional(),pauses:z.array(z.object({from:time,to:time}).strict()).optional()}).strict()).max(30000)}).strict();
export function validateState(input){
  const parsed=stateSchema.safeParse(input);if(!parsed.success)throw new Error('Backup data is invalid. No records were changed.');const state=parsed.data;
  for(const key of ['employees','services','attendance','orders'])if(new Set(state[key].map(r=>r.id)).size!==state[key].length)throw new Error('Backup contains duplicate records.');
  const employees=new Set(state.employees.map(e=>e.id));
  for(const r of [...state.attendance,...state.orders])if(!employees.has(r.employeeId))throw new Error('Backup staff records do not match.');
  const attendance=new Set();for(const r of state.attendance){if(r.outAt&&r.outAt<r.inAt)throw new Error('Backup times are invalid.');if(!r.withdrawn){const key=r.day+'|'+r.employeeId;if(attendance.has(key))throw new Error('Backup contains duplicate attendance.');attendance.add(key);}}
  const requests=new Set();for(const o of state.orders){if((!!o.voidedAt!==!!o.voidReason)||(!!o.voidedAt!==!!o.voidedBy)||(o.voidedAt&&o.voidedAt<o.paidAt))throw new Error('Backup void records are invalid.');if(requests.has(o.requestId))throw new Error('Backup contains duplicate payments.');requests.add(o.requestId);if(o.payments.cash+o.payments.card+o.payments.transfer!==o.total||o.listed!==o.base+o.extras.reduce((sum,e)=>sum+e.price,0)||o.total-o.listed!==o.adjustment)throw new Error('Backup payment amounts do not match.');if(!!o.startedAt!==!!o.endsAt||(o.startedAt&&o.endsAt<o.startedAt)||!!o.pausedAt!==!!o.pausedRemainingMs||(o.pausedAt&&(!o.startedAt||o.completedAt))||(o.completedAt&&(!o.startedAt||o.completedAt<o.startedAt)))throw new Error('Backup service times are invalid.');}
  return state;
}
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';return JSON.stringify(value);}
async function digest(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value))))].map(n=>n.toString(16).padStart(2,'0')).join('');}
export async function makeBackup(state,revision,createdAt=Date.now()) {const data={format:'massage-shop-backup',version:1,siteId:SITE_ID,createdAt:new Date(createdAt).toISOString(),revision,state};return {...data,checksum:await digest(data)};}
export async function parseBackup(input){
 if(!input||input.format!=='massage-shop-backup'||input.version!==1||input.siteId!==SITE_ID||!Number.isSafeInteger(input.revision)||input.revision<0||typeof input.createdAt!=='string'||!Number.isFinite(Date.parse(input.createdAt)))throw new Error('This is not a backup for this shop.');
 const {checksum,...data}=input;if(typeof checksum!=='string'||await digest(data)!==checksum)throw new Error('Backup file is damaged or has been changed.');return {...input,state:validateState(input.state)};
}
export function reportCsv(state,from,to){
 const cell=value=>'"'+String(value).replace(/^(?:\s*[=+@-]|[\t\r\n])/,"'$&").replaceAll('"','""')+'"';
 const rows=[['Sale ID','Date','Staff','Service','Minutes','Recorded total AUD','Recorded cash AUD','Recorded card AUD','Recorded transfer AUD','Sales counted AUD','Sale status','Void reason','Voided at (UTC)','Voided by']];
 for(const o of state.orders.filter(o=>o.day>=from&&o.day<=to))rows.push([o.id,o.day,o.employeeName,o.serviceName,o.minutes,(o.total/100).toFixed(2),...['cash','card','transfer'].map(k=>(o.payments[k]/100).toFixed(2)),(o.voidedAt?0:o.total/100).toFixed(2),o.voidedAt?'Voided':'Valid',o.voidReason||'',o.voidedAt?new Date(o.voidedAt).toISOString():'',o.voidedBy||'']);
 return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n');
}
