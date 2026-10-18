export const ZONE = 'Australia/Sydney';
export const GUARANTEE = 18000;
export const dayOf = (time = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year:'numeric',month:'2-digit',day:'2-digit' }).format(new Date(time));
export const initialState = () => ({ shop:'按摩店', employees:[], services:[{id:'back',name:'背部按摩',options:[{minutes:30,price:5000},{minutes:60,price:9000}],extras:[{id:'firm',name:'大力',price:1000}]}],attendance:[],orders:[],closed:[] });
export const running = (order, now=Date.now()) => !!order.startedAt && order.endsAt > now;
export function employeeStatus(state, employeeId, day=dayOf(), now=Date.now()) {
  const attendance=state.attendance.find(a=>a.employeeId===employeeId&&a.day===day&&!a.withdrawn);
  const order=state.orders.find(o=>o.employeeId===employeeId&&o.day===day&&(!o.startedAt||running(o,now)));
  if(order) return {kind:order.startedAt?'busy':'waiting',order};
  return {kind:!attendance?'absent':attendance.outAt?'off':'idle',attendance};
}
const fail = message => { throw new Error(message); };
const required = (condition,message) => { if(!condition) fail(message); };
const validMoney = value => Number.isSafeInteger(value)&&value>=0&&value<=100000000;
const nameOf = name => { required(typeof name==='string'&&name.trim().length>0&&name.trim().length<=60,'名称需为 1–60 个字'); return name.trim(); };
export function transition(input, action, now=Date.now(), id=()=>crypto.randomUUID()) {
  const state=structuredClone(input), day=dayOf(now), type=action.type;
  required(action&&typeof type==='string','无效操作');
  if(['checkin','checkout','withdraw','pay','start','close'].includes(type)) required(!state.closed.includes(day),'今天已结束营业，记录已锁定');
  if(type==='employee') {
    const name=nameOf(action.name); required(!state.employees.some(e=>e.name===name),'员工姓名已存在'); state.employees.push({id:id(),name});
  } else if(type==='shop') state.shop=nameOf(action.name);
  else if(type==='service') {
    const name=nameOf(action.name); required(Array.isArray(action.options)&&action.options.length>0&&action.options.length<=12,'至少设置一个时长价格');
    required(action.options.every(o=>Number.isInteger(o.minutes)&&o.minutes>=1&&o.minutes<=720&&validMoney(o.price)),'时长应为 1–720 分钟，价格不能为负数');
    required(new Set(action.options.map(o=>o.minutes)).size===action.options.length,'时长不能重复');
    const extras=action.extras||[]; required(Array.isArray(extras)&&extras.length<=10,'加价项最多 10 项');
    const service={id:action.id||id(),name,options:action.options.map(o=>({minutes:o.minutes,price:o.price})),extras:extras.map(e=>({id:e.id||id(),name:nameOf(e.name),price:validMoney(e.price)?e.price:fail('加价金额无效')}))};
    if(action.id) { const index=state.services.findIndex(s=>s.id===action.id); required(index>=0,'项目不存在'); state.services[index]=service; } else state.services.push(service);
  } else if(['checkin','checkout','withdraw'].includes(type)) {
    required(state.employees.some(e=>e.id===action.employeeId),'员工不存在');
    const attendance=state.attendance.find(a=>a.employeeId===action.employeeId&&a.day===day&&!a.withdrawn);
    if(type==='checkin') {
      required(!attendance,'该员工今天已有打卡记录'); state.attendance.push({id:id(),employeeId:action.employeeId,day,inAt:now,outAt:null,withdrawn:false});
    } else {
      required(attendance&&!attendance.outAt,'没有可操作的出勤记录');
      const status=employeeStatus(state,action.employeeId,day,now);
      required(!['busy','waiting'].includes(status.kind),'有进行中或待开始的服务，暂不能下班或撤回');
      if(type==='withdraw') { required(!state.orders.some(o=>o.day===day&&o.employeeId===action.employeeId),'已有订单，不能撤回出勤'); attendance.withdrawn=true; attendance.withdrawnAt=now; }
      else attendance.outAt=now;
    }
  } else if(type==='pay') {
    required(employeeStatus(state,action.employeeId,day,now).kind==='idle','技师当前不可接单，请刷新后重新选择');
    const employee=state.employees.find(e=>e.id===action.employeeId), service=state.services.find(s=>s.id===action.serviceId), option=service?.options.find(o=>o.minutes===action.minutes);
    required(option,'项目或时长不存在');
    required(dayOf(now+option.minutes*60000)===day,'该时长将跨日，营业归属规则待确认，暂不能收款开单');
    const selected=action.extraIds||[]; required(Array.isArray(selected)&&new Set(selected).size===selected.length,'加价项无效');
    const extras=selected.map(extraId=>{ const extra=service.extras.find(e=>e.id===extraId); required(extra,'加价项不存在'); return extra; });
    const listed=option.price+extras.reduce((sum,e)=>sum+e.price,0);
    required(validMoney(action.total),'实收金额无效');
    if(action.total!==listed) required(typeof action.reason==='string'&&action.reason.trim().length>0&&action.reason.trim().length<=200,'临时改价请填写说明');
    required(action.payments&&['cash','card','transfer'].every(k=>validMoney(action.payments[k])),'付款金额无效');
    required(['cash','card','transfer'].reduce((sum,k)=>sum+action.payments[k],0)===action.total,'各付款方式合计必须等于实收金额');
    const key=action.requestId; required(typeof key==='string'&&key.length>=8&&key.length<=100,'请求编号无效');
    required(!state.orders.some(o=>o.requestId===key),'本笔收款已登记，请到订单记录查看');
    state.orders.push({id:id(),requestId:key,day,employeeId:employee.id,employeeName:employee.name,serviceName:service.name,minutes:option.minutes,base:option.price,extras,listed,total:action.total,adjustment:action.total-listed,reason:action.reason?.trim()||'',payments:{cash:action.payments.cash,card:action.payments.card,transfer:action.payments.transfer},paidAt:now,startedAt:null,endsAt:null});
  } else if(type==='start') {
    const order=state.orders.find(o=>o.id===action.orderId); required(order&&order.day===day,'找不到今天的订单'); required(!order.startedAt,'项目已经开始');
    required(!state.orders.some(o=>o.id!==order.id&&o.employeeId===order.employeeId&&running(o,now)),'同一技师不能同时开始两个项目');
    required(dayOf(now+order.minutes*60000)===day,'跨日服务规则尚未确认，当前不支持跨日开始');
    const attendance=state.attendance.find(a=>a.day===day&&a.employeeId===order.employeeId&&!a.withdrawn&&!a.outAt); required(attendance,'技师未上班');
    order.startedAt=now; order.endsAt=now+order.minutes*60000;
  } else if(type==='close') {
    required(!state.orders.some(o=>o.day===day&&(!o.startedAt||running(o,now))),'仍有服务进行中或尚未开始，请结束后再关店');
    state.attendance.filter(a=>a.day===day&&!a.withdrawn&&!a.outAt).forEach(a=>a.outAt=now); state.closed.push(day);
  } else fail('不支持的操作');
  return state;
}
export function report(state, from, to) {
  const orders=state.orders.filter(o=>o.day>=from&&o.day<=to);
  const rows=state.employees.map(e=>{
    const days=[...new Set(state.attendance.filter(a=>a.employeeId===e.id&&!a.withdrawn&&a.day>=from&&a.day<=to).map(a=>a.day))];
    const daily=days.map(day=>{const revenue=orders.filter(o=>o.employeeId===e.id&&o.day===day).reduce((s,o)=>s+o.total,0);const commission=Math.round(revenue/2);return {day,revenue,commission,topup:Math.max(0,GUARANTEE-commission),wages:Math.max(GUARANTEE,commission)};});
    return {id:e.id,name:e.name,days:days.length,daily,...['revenue','commission','topup','wages'].reduce((result,key)=>({...result,[key]:daily.reduce((sum,d)=>sum+d[key],0)}),{})};
  });
  return {orders:orders.length,revenue:orders.reduce((sum,o)=>sum+o.total,0),payments:['cash','card','transfer'].reduce((result,key)=>({...result,[key]:orders.reduce((sum,o)=>sum+o.payments[key],0)}),{}),rows,wages:rows.reduce((sum,r)=>sum+r.wages,0),topup:rows.reduce((sum,r)=>sum+r.topup,0)};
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
