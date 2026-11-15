import {refundedTotal,netSaleTotal,netPayment,paymentMethods} from './refunds.mjs';
export const ZONE = 'Australia/Sydney';
export const dayOf = (time = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year:'numeric',month:'2-digit',day:'2-digit' }).format(new Date(time));
export const initialState = () => ({ shop:'Massage Shop', employees:[], services:[{id:'back',name:'Back massage',options:[{minutes:30,price:5000},{minutes:60,price:9000}],extras:[{id:'firm',name:'Firm pressure（大力）',price:1000}]}],attendance:[],orders:[],closed:[] });
export const running = (order, now=Date.now()) => !!order.startedAt && !order.completedAt && (!!order.pausedAt || order.endsAt > now);
export const serviceKind = (order, now=Date.now()) => !order.startedAt ? 'waiting' : running(order,now) ? order.pausedAt ? 'paused' : 'busy' : 'completed';
export const remainingMs = (order, now=Date.now()) => !running(order,now) ? 0 : order.pausedAt ? order.pausedRemainingMs : Math.max(0,order.endsAt-now);
export function employeeStatus(state, employeeId, day=dayOf(), now=Date.now()) {
  const attendance=state.attendance.find(a=>a.employeeId===employeeId&&a.day===day&&!a.withdrawn);
  const order=state.orders.find(o=>o.employeeId===employeeId&&((o.day===day&&!o.startedAt)||running(o,now)));
  if(order) return {kind:serviceKind(order,now),order};
  return {kind:!attendance?'absent':attendance.outAt?'off':'idle',attendance};
}
const fail = message => { throw new Error(message); };
const required = (condition,message) => { if(!condition) fail(message); };
const validMoney = value => Number.isSafeInteger(value)&&value>=0&&value<=100000000;
const nameOf = name => { required(typeof name==='string'&&name.trim().length>0&&name.trim().length<=60,'Enter a name with 1–60 characters.'); return name.trim(); };
export function transition(input, action, now=Date.now(), id=()=>crypto.randomUUID()) {
  const state=structuredClone(input), day=dayOf(now), type=action.type;
  required(action&&typeof type==='string','This action is not valid.');
  if(['checkin','checkout','withdraw','pay','start','close','resume','pause-service','resume-service','finish-service'].includes(type)) required(!state.closed.includes(day),'Today is closed. Today’s records cannot be changed.');
  if(type==='employee') {
    const name=nameOf(action.name); required(!state.employees.some(e=>e.name===name),'This staff name is already in the list.'); state.employees.push({id:id(),name});
  } else if(type==='shop') state.shop=nameOf(action.name);
  else if(type==='service') {
    const name=nameOf(action.name); required(Array.isArray(action.options)&&action.options.length>0&&action.options.length<=12,'Add at least one time and price.');
    required(action.options.every(o=>Number.isInteger(o.minutes)&&o.minutes>=1&&o.minutes<=720&&validMoney(o.price)),'Time must be 1–720 minutes. Price must be zero or more.');
    required(new Set(action.options.map(o=>o.minutes)).size===action.options.length,'Each time option must be different.');
    const extras=action.extras||[]; required(Array.isArray(extras)&&extras.length<=10,'You can add up to 10 extras.');
    const service={id:action.id||id(),name,options:action.options.map(o=>({minutes:o.minutes,price:o.price})),extras:extras.map(e=>({id:e.id||id(),name:nameOf(e.name),price:validMoney(e.price)?e.price:fail('Check the extra charge.')}))};
    if(action.id) { const index=state.services.findIndex(s=>s.id===action.id); required(index>=0,'This service was not found.'); state.services[index]=service; } else state.services.push(service);
  } else if(['checkin','checkout','withdraw'].includes(type)) {
    required(state.employees.some(e=>e.id===action.employeeId),'This staff member was not found.');
    const attendance=state.attendance.find(a=>a.employeeId===action.employeeId&&a.day===day&&!a.withdrawn);
    if(type==='checkin') {
      required(!attendance,'This staff member already has a clock-in for today.'); state.attendance.push({id:id(),employeeId:action.employeeId,day,inAt:now,outAt:null,withdrawn:false});
    } else {
      required(attendance&&!attendance.outAt,'There is no open clock-in to change.');
      const status=employeeStatus(state,action.employeeId,day,now);
      required(!['busy','waiting','paused'].includes(status.kind),'This staff member has a service running or waiting to start. They cannot clock out or undo a clock-in yet.');
      if(type==='withdraw') { required(!state.orders.some(o=>o.day===day&&o.employeeId===action.employeeId),'This staff member has sales today. You cannot undo their clock-in.'); attendance.withdrawn=true; attendance.withdrawnAt=now; }
      else attendance.outAt=now;
    }
  } else if(type==='resume') {
    const attendance=state.attendance.find(a=>a.employeeId===action.employeeId&&a.day===day&&!a.withdrawn);
    required(attendance&&attendance.outAt,'This staff member is not clocked out.');
    attendance.breaks=[...(attendance.breaks||[]),{outAt:attendance.outAt,inAt:now}];
    attendance.outAt=null;
  } else if(type==='reopen') {
    required(state.closed.includes(day),'Today is already open.');
    state.closed=state.closed.filter(d=>d!==day);
  } else if(type==='pay') {
    required(employeeStatus(state,action.employeeId,day,now).kind==='idle','This staff member is not ready. Refresh and choose again.');
    const employee=state.employees.find(e=>e.id===action.employeeId), service=state.services.find(s=>s.id===action.serviceId), option=service?.options.find(o=>o.minutes===action.minutes);
    required(option,'This service or time was not found.');
    required(dayOf(now+option.minutes*60000)===day,'This service would end after midnight. It cannot be added yet.');
    const selected=action.extraIds||[]; required(Array.isArray(selected)&&new Set(selected).size===selected.length,'Check the selected extras.');
    const extras=selected.map(extraId=>{ const extra=service.extras.find(e=>e.id===extraId); required(extra,'This extra was not found.'); return extra; });
    const listed=option.price+extras.reduce((sum,e)=>sum+e.price,0);
    required(validMoney(action.total),'Check the final price.');
    if(action.total!==listed) required(typeof action.reason==='string'&&action.reason.trim().length>0&&action.reason.trim().length<=200,'Add a reason for the price change（改价原因）.');
    required(action.payments&&['cash','card','transfer'].every(k=>validMoney(action.payments[k])),'Check the payment amounts.');
    required(['cash','card','transfer'].reduce((sum,k)=>sum+action.payments[k],0)===action.total,'Payment amounts must add up to the final price.');
    const key=action.requestId; required(typeof key==='string'&&key.length>=8&&key.length<=100,'This sale could not be checked. Refresh and try again.');
    required(!state.orders.some(o=>o.requestId===key),'This payment is already saved. Check Sales.');
    state.orders.push({id:id(),requestId:key,day,employeeId:employee.id,employeeName:employee.name,serviceName:service.name,minutes:option.minutes,base:option.price,extras,listed,total:action.total,adjustment:action.total-listed,reason:action.reason?.trim()||'',payments:{cash:action.payments.cash,card:action.payments.card,transfer:action.payments.transfer},paidAt:now,startedAt:now,endsAt:now+option.minutes*60000});
  } else if(type==='start') {
    const order=state.orders.find(o=>o.id===action.orderId); required(order&&order.day===day,'This sale was not found for today.'); required(!order.startedAt,'This service has already started.');
    required(!state.orders.some(o=>o.id!==order.id&&o.employeeId===order.employeeId&&running(o,now)),'A staff member cannot start two services at once.');
    required(dayOf(now+order.minutes*60000)===day,'This service would run past midnight. It cannot start yet.');
    const attendance=state.attendance.find(a=>a.day===day&&a.employeeId===order.employeeId&&!a.withdrawn&&!a.outAt); required(attendance,'This staff member has not clocked in.');
    order.startedAt=now; order.endsAt=now+order.minutes*60000;
  } else if(['pause-service','resume-service','finish-service'].includes(type)) {
    const order=state.orders.find(o=>o.id===action.orderId);
    required(order&&order.day<=day,'This sale was not found.');
    required(!state.closed.includes(order.day),'Reopen the sale date before changing this service.');
    required(running(order,now),'This service is already finished or has not started.');
    if(type==='pause-service') {
      required(!order.pausedAt,'This service is already paused.');
      order.pausedRemainingMs=remainingMs(order,now); order.pausedAt=now;
    } else if(type==='resume-service') {
      required(!!order.pausedAt,'This service is not paused.');
      required(dayOf(now+order.pausedRemainingMs)===day,'This service would run past midnight. Finish it or resume earlier.');
      order.pauses=[...(order.pauses||[]),{from:order.pausedAt,to:now}];
      order.endsAt=now+order.pausedRemainingMs;order.pausedAt=null;order.pausedRemainingMs=null;
    } else {
      if(order.pausedAt) order.pauses=[...(order.pauses||[]),{from:order.pausedAt,to:now}];
      order.completedAt=now;order.pausedAt=null;order.pausedRemainingMs=null;
    }
  } else if(type==='refund') {
    const order=state.orders.find(o=>o.id===action.orderId);
    required(order,'This sale was not found.');
    required(!order.voidedAt,'Voided sales cannot be refunded.');
    required(typeof action.requestId==='string'&&action.requestId.length>=8&&action.requestId.length<=100,'This refund could not be checked. Refresh and try again.');
    required(!state.orders.some(o=>(o.refunds||[]).some(r=>r.requestId===action.requestId)),'This refund is already saved. Check Sales.');
    required(validMoney(action.amount)&&action.amount>0,'Enter a refund amount greater than zero.');
    required(action.amount<=order.total-refundedTotal(order),'The refund is more than the amount left to refund.');
    required(paymentMethods.includes(action.method),'Choose a refund method.');
    required(typeof action.reason==='string'&&action.reason.trim().length>0&&action.reason.trim().length<=200,'Enter a refund reason with 1–200 characters.');
    required((order.refunds||[]).length<1000,'This sale has reached the refund record limit.');
    order.refunds=[...(order.refunds||[]),{id:id(),requestId:action.requestId,amount:action.amount,method:action.method,reason:action.reason.trim(),recordedAt:now,day,by:typeof action.actor==='string'&&action.actor.trim()?action.actor.trim().slice(0,60):'Shop user'}];
  } else if(type==='void') {
    const order=state.orders.find(o=>o.id===action.orderId);
    required(order,'This sale was not found.');
    required(!order.voidedAt,'This sale is already voided.');
    required(!refundedTotal(order),'Refunded sales cannot be voided.');
    required(typeof action.reason==='string'&&action.reason.trim().length>0&&action.reason.trim().length<=200,'Enter a void reason with 1–200 characters.');
    order.voidedAt=now;order.voidReason=action.reason.trim();
    order.voidedBy=typeof action.actor==='string'&&action.actor.trim()?action.actor.trim().slice(0,60):'Shop user';
  } else if(type==='close') {
    required(!state.orders.some(o=>((o.day===day&&!o.startedAt)||running(o,now))),'Some services are running or waiting to start. Finish them before closing.');
    state.attendance.filter(a=>a.day===day&&!a.withdrawn&&!a.outAt).forEach(a=>a.outAt=now); state.closed.push(day);
  } else fail('This action is not available.');
  return state;
}
export function report(state, from, to) {
  const orders=state.orders.filter(o=>!o.voidedAt&&o.day>=from&&o.day<=to);
  const staff=new Map(state.employees.map(e=>[e.id,{id:e.id,name:e.name}]));
  for(const order of orders) if(!staff.has(order.employeeId)) staff.set(order.employeeId,{id:order.employeeId,name:order.employeeName});
  const rows=[...staff.values()].map(e=>{
    const sales=orders.filter(o=>o.employeeId===e.id);
    const days=[...new Set(sales.map(o=>o.day))].sort();
    const daily=days.map(day=>{const items=sales.filter(o=>o.day===day);return {day,orders:items.length,revenue:items.reduce((sum,o)=>sum+netSaleTotal(o),0)};});
    return {...e,orders:sales.length,revenue:sales.reduce((sum,o)=>sum+netSaleTotal(o),0),daily};
  });
  return {grossRevenue:orders.reduce((sum,o)=>sum+o.total,0),refunds:orders.reduce((sum,o)=>sum+refundedTotal(o),0),orders:orders.length,revenue:orders.reduce((sum,o)=>sum+netSaleTotal(o),0),payments:['cash','card','transfer'].reduce((result,key)=>({...result,[key]:orders.reduce((sum,o)=>sum+netPayment(o,key),0)}),{}),rows};
}
export function periodRange(anchor, period) {
  const date=new Date(anchor+'T12:00:00Z'), year=date.getUTCFullYear(), month=date.getUTCMonth();
  const iso=d=>d.toISOString().slice(0,10);
  if(period==='week') { const start=new Date(date);start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7));const end=new Date(start);end.setUTCDate(end.getUTCDate()+6);return [iso(start),iso(end)]; }
  if(period==='month') return [iso(new Date(Date.UTC(year,month,1))),iso(new Date(Date.UTC(year,month+1,0)))];
  if(period==='half') {const start=month<6?0:6;return [iso(new Date(Date.UTC(year,start,1))),iso(new Date(Date.UTC(year,start+6,0)))];}
  if(period==='year') return [year+'-01-01',year+'-12-31'];
  return [anchor,anchor];
}
