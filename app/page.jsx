'use client';
import Appointments from './appointments.jsx';
import { useState, useEffect, useRef } from 'react';
import { LayoutDashboard, Receipt, Users, ChartNoAxesCombined, Settings, ArrowUpRight, Plus, Check, Timer, Banknote, CreditCard, Landmark, Printer, ArrowLeft, Leaf, X, Lock, RefreshCw, CalendarDays, ChevronRight, CircleHelp, LogOut, Ban, RotateCcw } from 'lucide-react';
import { displayName } from '../lib/display-names.mjs';
import { LanguageProvider, LanguageSwitch, useLanguage } from './language';
import { SessionGate } from './login-panel';
import SalesTrend from './sales-trend';
import VoidSaleDialog from './void-sale-dialog';
import RefundDialog from './refund-dialog';
import {refundedTotal,netSaleTotal} from '../lib/refunds.mjs';
import BackupPanel,{downloadFile} from './backup-panel';
import {reportCsv} from '../lib/backup.mjs';
import { dayOf, employeeStatus, running, serviceKind, remainingMs, report, periodRange, ZONE } from '../lib/engine.mjs';
const money = cents => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format((cents || 0) / 100);
const toCents = text => /^\d+(\.\d{0,2})?$/.test(String(text)) ? Math.round(Number(text) * 100) : NaN;
const clock = (value, locale = 'en') => value ? new Date(value).toLocaleTimeString(locale === 'zh' ? 'zh-CN' : 'en-AU', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hour12: false }) : '—';
const dateLabel = (value, locale = 'en') => new Date(value + 'T12:00:00Z').toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-AU', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'long' });
const paymentNames = { cash: 'Cash', card: 'Card', transfer: 'Transfer（转账）' };
const labels = { idle: 'Ready', busy: 'Busy', paused: 'Paused', waiting: 'Paid · Not started', absent: 'Not in today', off: 'Clocked out' };
const navigation = [['home', 'Checkout', Banknote], ['staff', 'Staff', Users], ['appointments', 'Bookings', CalendarDays], ['orders', 'Sales', Receipt], ['reports', 'Reports', ChartNoAxesCombined], ['settings', 'Settings', Settings]];
function Term({ children }) {
    const { t, locale } = useLanguage();
    return String(children ?? '').split(/(（[^）]+）)/g).map((part, index) => part.startsWith('（') ? <span key={index} className="chinese-hint" lang="zh-CN">{part}</span> : part);
}
function Empty({ icon: Icon = Leaf, title, children, action }) { const { t, locale } = useLanguage(); return <div className="empty"><span className="empty-icon"><Icon size={30}/></span><h3>{t(title)}</h3><p>{t(children)}</p>{t(action)}</div>; }
function Pill({ kind, children }) { const { t, locale } = useLanguage(); return <span className={'pill ' + kind}><i />{t(children || labels[kind])}</span>; }
function Stat({ title, value, caption, icon: Icon, accent }) { const { t, locale } = useLanguage(); return <article className={'stat ' + (accent ? 'accent' : '')}><div className="stat-top"><span><Term>{t(title)}</Term></span><Icon size={19}/></div><strong>{t(value)}</strong><small><Term>{t(caption)}</Term></small></article>; }
function ReceiptView({ order, shop, onClose }) {
    const { t, locale } = useLanguage();
    const ref = useRef(null);
    useEffect(() => {
        ref.current?.focus();
        const handler = e => {
            if (e.key === 'Escape')
                onClose();
        };
        document.addEventListener('keydown', handler);
        return () => document.removeEventListener('keydown', handler);
    }, [onClose]);
    return <div className="modal-backdrop" onClick={onClose}><section className="receipt-modal" role="dialog" aria-modal="true" aria-label={t("Receipt")} tabIndex={-1} ref={ref} onClick={e => e.stopPropagation()}><button className="icon-button receipt-close" onClick={onClose} aria-label={t("Close receipt")}><X /></button><div id="print-receipt" lang="en"><Leaf className="receipt-leaf"/><h2>{displayName(shop,'en')}</h2><p className="muted">PAYMENT RECEIPT</p>{order.voidedAt&&<p className="receipt-void">VOIDED — Excluded from sales<br/>Original payment record retained</p>}<div className="receipt-rule"/><p>Sale ID: {order.id}</p><p>Paid on: {order.day} {clock(order.paidAt,'en')}</p><div className="receipt-rule"/><h3>{displayName(order.serviceName,'en')} · {order.minutes} min</h3><p className="muted">Staff: {order.employeeName}</p><div className="line"><span>Base price</span><span>{money(order.base)}</span></div>{order.extras.map(e=><div className="line" key={e.id}><span>{displayName(e.name,'en').replace(/（[^）]*）/g,'')}</span><span>+{money(e.price)}</span></div>)}{order.adjustment!==0&&<div className="line"><span>Price change</span><span>{money(order.adjustment)}</span></div>}<div className="receipt-rule"/><div className="line receipt-total"><span>Amount paid</span><strong>{money(order.total)}</strong></div>{Object.entries(order.payments).filter(([,v])=>v>0).map(([k,v])=><div className="line" key={k}><span>{{cash:'Cash',card:'Card',transfer:'Transfer'}[k]}</span><span>{money(v)}</span></div>)}<div className="receipt-rule"/>{refundedTotal(order)>0&&<><h3>REFUND RECORD</h3>{order.refunds.map(r=><div className="line" key={r.id}><span>{new Date(r.recordedAt).toLocaleDateString('en-AU',{timeZone:ZONE})} · {{cash:'Cash',card:'Card',transfer:'Transfer'}[r.method]}</span><span>{money(r.amount)}</span></div>)}<div className="line"><span>Total refunded</span><strong>{money(refundedTotal(order))}</strong></div><div className="line receipt-total"><span>Net paid</span><strong>{money(netSaleTotal(order))}</strong></div><div className="receipt-rule"/></>}<p className="receipt-thanks">Thank you. We hope to see you again.</p><p className="muted center">All amounts in AUD · Not a tax invoice</p></div><button className="primary wide no-print" onClick={() => window.print()}><Printer size={18}/>{t("Print / Save receipt")}</button></section></div>;
}
export default function App() {
    return <LanguageProvider><SessionGate>{props => <Workspace {...props}/>}</SessionGate></LanguageProvider>;
}
function Workspace({ onSessionExpired, onLogout }) {
    const { t, locale } = useLanguage();
    const [voidOrder,setVoidOrder]=useState(null);
    const [refundOrder,setRefundOrder]=useState(null);
    const [data, setData] = useState(null), [now, setNow] = useState(Date.now()), [tab, setTab] = useState('home'), [busy, setBusy] = useState(false), [notice, setNotice] = useState(null), [error, setError] = useState(''), [connected, setConnected] = useState(true), [receipt, setReceipt] = useState(null), [anchor, setAnchor] = useState(dayOf()), [period, setPeriod] = useState('week');
    const [sale, setSale] = useState({ serviceId: '', minutes: null, employeeId: '', extraIds: [], total: '', reason: '', payments: { cash: '', card: '', transfer: '' }, requestId: '' });
    const [employeeName, setEmployeeName] = useState(''), [shopName, setShopName] = useState(''), [editor, setEditor] = useState(null), [confirm, setConfirm] = useState(null);
    const offset = useRef(0), inFlight = useRef(false), loadedOnce = useRef(false);
    const load = async () => {
        try {
            const response = await fetch('/api/shop', { cache: 'no-store' });
            if (response.status === 401) {
                onSessionExpired();
                return;
            }
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error);
            setData(previous => previous && previous.revision > result.revision ? previous : result);
            offset.current = result.serverNow - Date.now();
            setConnected(true);
            setError('');
            if (!loadedOnce.current) {
                setShopName(displayName(result.state.shop, locale));
                loadedOnce.current = true;
            }
        }
        catch (e) {
            setConnected(false);
            setError(e.message || 'Could not connect. Please try again.');
        }
    };
    useEffect(() => {
        load();
        const tick = setInterval(() => setNow(Date.now() + offset.current), 1000);
        const poll = setInterval(() => {
            if (!inFlight.current)
                load();
        }, 15000);
        const focus = () => {
            if (!inFlight.current)
                load();
        };
        window.addEventListener('focus', focus);
        document.addEventListener('visibilitychange', focus);
        return () => { clearInterval(tick); clearInterval(poll); window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', focus); };
    }, []);
    useEffect(() => {
        if (!notice)
            return;
        const timer = setTimeout(() => setNotice(null), 4500);
        return () => clearTimeout(timer);
    }, [notice]);
    async function mutate(action, message) {
        if (inFlight.current || !data)
            return null;
        inFlight.current = true;
        setBusy(true);
        setError('');
        try {
            const response = await fetch('/api/shop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: data.revision, action }) });
            const result = await response.json();
            if (response.status === 401) {
                onSessionExpired();
                return null;
            }
            if (!response.ok) {
                if (response.status === 409)
                    await load();
                throw new Error(result.error || 'Could not save. Please try again.');
            }
            setData(previous => previous && previous.revision > result.revision ? previous : result);
            offset.current = result.serverNow - Date.now();
            setConnected(true);
            if (message)
                setNotice(message);
            return result.state;
        }
        catch (e) {
            setError(e.message || 'Connection lost. Check Sales before trying again, so the payment is not saved twice.');
            return null;
        }
        finally {
            setBusy(false);
            inFlight.current = false;
        }
    }
    const state = data?.state, today = dayOf(now), closed = state?.closed.includes(today);
    const statusOf = e => employeeStatus(state, e.id, today, now);
    const onDuty = state?.employees.filter(e => ['idle', 'busy', 'paused', 'waiting'].includes(statusOf(e).kind)) || [];
    const idle = onDuty.filter(e => statusOf(e).kind === 'idle');
    const todayOrders = state?.orders.filter(o => o.day === today) || [];
    const service = state?.services.find(s => s.id === sale.serviceId), option = service?.options.find(o => o.minutes === sale.minutes);
    const listed = (option?.price || 0) + (service?.extras.filter(e => sale.extraIds.includes(e.id)).reduce((s, e) => s + e.price, 0) || 0);
    const total = sale.total === '' ? listed : toCents(sale.total);
    const paymentTotal = Object.values(sale.payments).reduce((s, v) => s + (v === '' ? 0 : toCents(v)), 0);
    const step = !service ? 1 : !option ? 2 : !sale.employeeId ? 3 : 4;
    const canOperate = connected && !busy && !closed;
    function resetSale() { setSale({ serviceId: '', minutes: null, employeeId: '', extraIds: [], total: '', reason: '', payments: { cash: '', card: '', transfer: '' }, requestId: crypto.randomUUID() }); }
    async function pay() {
        const next = await mutate({ type: 'pay', serviceId: sale.serviceId, minutes: sale.minutes, employeeId: sale.employeeId, extraIds: sale.extraIds, total, payments: Object.fromEntries(Object.entries(sale.payments).map(([k, v]) => [k, v === '' ? 0 : toCents(v)])), reason: sale.reason, requestId: sale.requestId || crypto.randomUUID() }, 'Payment saved');
        if (next) {
            resetSale();
            setTab('home');
        }
        return next;
    }
    async function exportReport(){try{const response=await fetch('/api/shop',{cache:'no-store'});const result=await response.json();if(!response.ok)throw new Error(result.error);downloadFile(reportCsv(result.state,from,to),`sales-${from}-${to}.csv`,'text/csv;charset=utf-8');}catch(e){setError(e.message);}}
    const ask = (title, text, action) => setConfirm({ title, text, action });
    const start = order => mutate({ type: 'start', orderId: order.id }, 'Service started. The timer is now running.');
    const newEditor = () => ({ name: '', id: null, options: [{ minutes: 30, price: '50.00' }], extras: [] });
    const serviceAction = (order, type) => type === 'finish-service' ? ask('Finish this service?', 'The staff member will be available again.', () => mutate({type, orderId:order.id}, 'Service finished.')) : mutate({type, orderId:order.id}, type === 'pause-service' ? 'Service paused.' : 'Service resumed.');
    const remaining = o => { const seconds = Math.max(0, Math.ceil(remainingMs(o,now) / 1000)); return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; };
    const [from, to] = periodRange(anchor, period), summary = state ? report(state, from, to) : null;
    if (!state)
        return <div className="loading-screen"><Leaf size={42}/><h1>{t("Massage Shop")}</h1><p>{t(error || 'Loading shop data…')}</p>{t(error && <button className="primary" onClick={load}><RefreshCw size={18}/>{t("Try again")}</button>)}</div>;
    return <div className="app-shell simple-shop">
    <header className="shop-header"><strong>{displayName(state.shop,locale)}</strong><div className="shop-header-actions"><LanguageSwitch/><span className="time-display">{clock(now,locale)}</span><button className="secondary" onClick={async()=>{if(!await onLogout())setError('Could not log out. Check your connection and try again.');}}>{t('Log out')}</button></div></header>
    <nav className="shop-navigation" aria-label={t('Main menu')}>{navigation.map(([key,label])=><button key={key} aria-current={tab===key?'page':undefined} className={tab===key?'selected':''} onClick={()=>setTab(key)}>{t(label)}</button>)}</nav>
    <div className="workspace"><main><div className="page-heading"><div><h1>{t(navigation.find(n=>n[0]===tab)?.[1])}</h1><span className="shop-date">{dateLabel(today,locale)}</span></div><button className="secondary close-business" disabled={busy||!connected} onClick={()=>closed?ask('Reopen today?','Saved sales stay unchanged.',()=>mutate({type:'reopen'},'Today is open again.')):ask('Close today?（结束营业）','All staff will be clocked out. Finish services first.',()=>mutate({type:'close'},'Today is closed.'))}>{t(closed?'Reopen today':'Close day')}</button></div>
    {t(error && <div className="alert error" role="alert">{t(error)}<button onClick={() => { load(); }}>{t("Refresh")}</button></div>)}
    {t(!connected && <div className="alert error">{t("The latest data is not available. Payments and clock-ins are paused until you reconnect.")}</div>)}
    {t(closed && <div className="alert success"><Check size={18}/>{t("Today is closed.")}</div>)}
    {tab === 'appointments' && <Appointments today={today} locale={locale}/>}
    {tab==='home'&&<>
      <section className="panel staff-board"><div className="section-head"><h2>{t('Staff at work')}</h2><button className="secondary" onClick={()=>setTab('staff')}>{t('Clock in / out')}</button></div>
      {!onDuty.length?<div className="board-empty">{t('No one has clocked in today')}</div>:<div className="staff-board-list">{onDuty.map(e=>{const status=statusOf(e),order=status.order;return <article className={'staff-board-card '+status.kind} key={e.id}><div className="staff-board-title"><strong>{e.name}</strong><Pill kind={status.kind}/></div>{order&&<><p>{displayName(order.serviceName,locale)} · {order.minutes}{t(' min')}</p>{order.startedAt?<><strong className="board-timer">{remaining(order)}</strong><ServiceControls order={order} disabled={!canOperate} onAction={serviceAction}/></>:<button className="primary" disabled={!canOperate} onClick={()=>start(order)}>{t('Start service')}</button>}</>}</article>;})}</div>}
      </section>
      <div className="sale-layout"><div className="sale-main">
        <section className="panel"><div className="section-head"><h2>{t('Service')}</h2></div><div className="service-options">{state.services.map(item=><button key={item.id} className={'service-option '+(service?.id===item.id?'chosen':'')} aria-pressed={service?.id===item.id} disabled={!canOperate} onClick={()=>setSale({...sale,serviceId:item.id,minutes:null,employeeId:'',extraIds:[],total:'',reason:'',payments:{cash:'',card:'',transfer:''}})}><strong>{displayName(item.name,locale)}</strong><span>{item.options.map(o=>o.minutes).join(' / ')}{t(' min')}</span></button>)}</div></section>
        {service&&<section className="panel"><div className="section-head"><h2>{t('Duration')}</h2></div><div className="duration-options">{service.options.map(o=><button key={o.minutes} disabled={!canOperate} aria-pressed={sale.minutes===o.minutes} className={sale.minutes===o.minutes?'chosen':''} onClick={()=>setSale({...sale,minutes:o.minutes,employeeId:'',total:'',reason:'',payments:{cash:'',card:'',transfer:''}})}><strong>{o.minutes}{t(' min')}</strong><span>{money(o.price)}</span></button>)}</div></section>}
        {option&&<section className="panel"><div className="section-head"><h2>{t('Staff')}</h2></div>{!onDuty.length?<div className="board-empty">{t('No one has clocked in today')}</div>:<div className="employee-options">{onDuty.map(e=>{const status=statusOf(e);return <button key={e.id} disabled={!canOperate||status.kind!=='idle'} aria-pressed={sale.employeeId===e.id} className={sale.employeeId===e.id?'chosen':''} onClick={()=>setSale({...sale,employeeId:e.id})}><strong>{e.name}</strong><span>{t(labels[status.kind])}{status.kind==='busy'?' · '+remaining(status.order):''}</span></button>;})}</div>}</section>}
        {option&&sale.employeeId&&<section className="panel"><div className="section-head"><h2>{t('Price')}</h2></div><div className="form-content">{service.extras.map(e=><label className="check-row" key={e.id}><input type="checkbox" disabled={!canOperate} checked={sale.extraIds.includes(e.id)} onChange={event=>setSale({...sale,extraIds:event.target.checked?[...sale.extraIds,e.id]:sale.extraIds.filter(id=>id!==e.id),total:'',payments:{cash:'',card:'',transfer:''}})}/><span>{displayName(e.name,locale)}</span><strong>+{money(e.price)}</strong></label>)}<details className="price-adjust"><summary>{t('Change price')}</summary><label className="field">{t('Final price (AUD)')}<input inputMode="decimal" disabled={!canOperate} value={sale.total===''?(listed/100).toFixed(2):sale.total} onChange={e=>setSale({...sale,total:e.target.value,payments:{cash:'',card:'',transfer:''}})}/></label>{total!==listed&&<label className="field">{t('Why change the price?（改价原因，必填）')}<input disabled={!canOperate} maxLength={200} value={sale.reason} onChange={e=>setSale({...sale,reason:e.target.value})}/></label>}</details></div></section>}
      </div><aside className="panel checkout-panel"><div className="section-head"><h2>{t('Payment')}</h2><button className="text-button" disabled={busy} onClick={resetSale}>{t('Clear sale')}</button></div><div className="checkout-content"><div className="order-preview"><h3>{service?displayName(service.name,locale):t('Choose a service')}</h3>{option&&<p>{option.minutes}{t(' min')}{sale.employeeId?' · '+state.employees.find(e=>e.id===sale.employeeId)?.name:''}</p>}</div>{service?.extras.filter(e=>sale.extraIds.includes(e.id)).map(e=><div className="line" key={e.id}><span>{displayName(e.name,locale)}</span><span>+{money(e.price)}</span></div>)}<div className="checkout-total"><span>{t('Total to pay')}</span><strong>{option&&Number.isFinite(total)?money(total):'—'}</strong></div>
      <div className="quick-pay-buttons">{['cash','card'].map(key=><button className="secondary" key={key} aria-pressed={sale.payments[key]!==''&&Number(sale.payments[key])===total/100} disabled={step<4||!Number.isFinite(total)||!canOperate} onClick={()=>setSale({...sale,payments:{cash:'',card:'',transfer:'',[key]:(total/100).toFixed(2)}})}>{t(paymentNames[key])}</button>)}</div>
      {Object.keys(paymentNames).map(key=><label key={key} className="payment-input"><span>{t(paymentNames[key])}</span><div><b>$</b><input aria-label={t(paymentNames[key]+' amount')} inputMode="decimal" placeholder="0.00" value={sale.payments[key]} disabled={step<4||!canOperate} onChange={e=>setSale({...sale,payments:{...sale.payments,[key]:e.target.value}})}/></div></label>)}
      {step===4&&<div className={'payment-balance '+(paymentTotal===total?'balanced':'')}><span>{t('Recorded ')}{Number.isFinite(paymentTotal)?money(paymentTotal):t('Check amount')}</span><span>{t(Number.isFinite(paymentTotal)&&Number.isFinite(total)?paymentTotal===total?'Amounts match':paymentTotal>total?`Over by ${money(paymentTotal-total)}`:`Still to pay ${money(total-paymentTotal)}`:'Check the amounts')}</span></div>}
      <button className="primary wide" disabled={step<4||!canOperate||!Number.isFinite(total)||paymentTotal!==total||(total!==listed&&!sale.reason.trim())||!idle.some(e=>e.id===sale.employeeId)} onClick={()=>ask('Has the customer paid?',`Amount received: ${money(total)}`,pay)}>{t(busy?'Saving…':'Confirm payment')}</button></div></aside></div>
    </>}
    {t(tab === 'staff' && <section className="panel"><div className="section-head"><div><h2>{t("Staff list ")}<span className="count">{t(state.employees.length)}</span></h2></div><button className="secondary" onClick={() => setTab('settings')}><Plus size={17}/>{t("Add staff")}</button></div>{t(!state.employees.length ? <Empty icon={Users} title={t("Add your first staff member")}>{t("Go to Settings and enter a name.")}</Empty> : <div className="attendance-list">{t(state.employees.map((e, index) => { const status = statusOf(e), attendance = state.attendance.find(a => a.employeeId === e.id && a.day === today && !a.withdrawn), hasOrder = todayOrders.some(o => o.employeeId === e.id); return <div className="attendance-row" key={e.id}><div className={'avatar tone-' + index % 4}>{t(e.name.slice(0, 1))}</div><div className="staff-name"><strong>{e.name}</strong><small>{t(attendance ? `In: ${clock(attendance.inAt, locale)}${attendance.outAt ? ' · Out: ' + clock(attendance.outAt, locale) : ''}` : 'Not clocked in today')}</small></div><Pill kind={status.kind}/><div className="attendance-actions">{t(status.kind === 'absent' ? <button className="primary" disabled={!canOperate} onClick={() => mutate({ type: 'checkin', employeeId: e.id }, `${e.name} clocked in`)}><Check size={17}/>{t("Clock in")}</button> : status.kind === 'off' ? <button className="secondary" disabled={!canOperate} onClick={() => mutate({type: 'resume', employeeId:e.id}, 'Staff member is back at work.')}>{t("Back to work")}</button> : <><button className="secondary" disabled={!canOperate || ['busy', 'paused', 'waiting'].includes(status.kind)} onClick={() => ask(`${e.name} Clock out?`, 'Today’s work and sales stay saved. Use Back to work if this staff member returns.', () => mutate({ type: 'checkout', employeeId: e.id }, 'Clock-out saved'))}>{t("Clock out")}</button><button className="text-button danger" disabled={!canOperate || hasOrder} onClick={() => ask('Undo this clock-in?（撤回打卡）', `${e.name} will not count as working today.`, () => mutate({ type: 'withdraw', employeeId: e.id }, 'Clock-in removed'))}>{t("Undo clock-in")}</button></>)}</div></div>; }))}</div>)}</section>)}
    {t(tab === 'orders' && <section className="panel"><div className="section-head"><div><h2>{t("Sales")}</h2></div><label className="date-control"><CalendarDays size={17}/><input aria-label={t("Sale date")} type="date" value={anchor} onChange={e => e.target.value && setAnchor(e.target.value)}/></label></div>{t(state.orders.filter(o => o.day === anchor).length ? <div className="table-wrap"><table><thead><tr><th>{t("Time / Sale")}</th><th>{t("Service")}</th><th>{t("Staff")}</th><th>{t("Paid")}</th><th>{t("Status")}</th><th>{t("Actions")}</th></tr></thead><tbody>{t(state.orders.filter(o => o.day === anchor).reverse().map(o => <OrderRow key={o.id} order={o} now={now} onReceipt={() => setReceipt(o)} onStart={() => start(o)} onServiceAction={serviceAction} onRefund={()=>{setError('');setRefundOrder(o);}} onVoid={()=>{setError('');setVoidOrder(o);}} voidDisabled={busy||!connected} disabled={!canOperate || o.day !== today}/>))}</tbody></table></div> : <Empty icon={Receipt} title={t("No sales on this day")}>{t("Sales are saved here after payment.")}</Empty>)}</section>)}
    {t(tab === 'reports' && <><div className="report-toolbar"><button className="secondary" onClick={exportReport}>{t("Export sales CSV")}</button><div className="period-switch">{t([['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['half', '6 months'], ['year', 'Year']].map(([key, label]) => <button key={key} className={period === key ? 'active' : ''} onClick={() => setPeriod(key)}>{t(label)}</button>))}</div><label className="date-control"><CalendarDays size={18}/><input type="date" aria-label={t("Report date")} value={anchor} onChange={e => e.target.value && setAnchor(e.target.value)}/></label></div><div className="range-line">{t(from)} — {t(to)}</div><div className="stats-grid report-stats"><Stat title={t("Net sales（净营业额）")} value={money(summary.revenue)} caption={t(`${summary.orders} ${summary.orders === 1 ? 'sale' : 'sales'}`)} icon={Banknote} accent/><Stat title={t("Paid sales")} value={summary.orders} caption={t("Each sale is counted once")} icon={Receipt}/></div><div className="refund-report-note"><span>{t('Sales before refunds')}: <b>{money(summary.grossRevenue)}</b></span><span>{t('Refunds')}: <b>{money(summary.refunds)}</b></span></div><section className="panel"><div className="section-head"><h2>{t("Net money by payment type")}</h2><span className="muted">{t("AUD")}</span></div><div className="payment-summary">{t(Object.entries(summary.payments).map(([key, value]) => <div key={key}><span><Term>{t(paymentNames[key])}</Term></span><strong>{t(money(value))}</strong><div className="progress"><span style={{ width: summary.revenue ? `${Math.max(0,Math.min(100,value / summary.revenue * 100))}%` : '0%' }}/></div></div>))}</div></section>{['week','month'].includes(period) && <SalesTrend orders={state.orders} from={from} to={to}/>}<section className="panel staff-sales-panel"><div className="section-head"><div><h2>{t("Staff sales（员工业绩）")}</h2></div></div><div className="table-wrap"><table><thead><tr><th>{t("Staff")}</th><th>{t("Paid sales")}</th><th>{t("Sales total")}</th></tr></thead><tbody>{summary.rows.filter(r => r.orders).map(r => <tr key={r.id}><td><strong>{r.name}</strong></td><td>{r.orders}</td><td className="strong-green">{money(r.revenue)}</td></tr>)}{!summary.orders && <tr><td colSpan={3} className="table-empty">{t("No sales for these dates.")}</td></tr>}</tbody><tfoot><tr><td>{t("Total")}</td><td>{summary.orders}</td><td>{money(summary.revenue)}</td></tr></tfoot></table></div></section><section className="panel daily-details"><div className="section-head"><h2>{t("Staff sales by day")}</h2></div>{summary.rows.filter(r => r.orders).map(r => <details key={r.id}><summary>{r.name}<span>{t(`${r.orders} paid sales`)} · {money(r.revenue)}</span></summary>{r.daily.map(d => <div className="daily-row" key={d.day}><span>{d.day}</span><span>{t(`${d.orders} paid sales`)}</span><strong>{money(d.revenue)}</strong></div>)}</details>)}{!summary.orders && <p className="fine">{t("No sales for these dates.")}</p>}</section></>)}
    {t(tab === 'settings' && <><section className="panel language-panel"><div><h2>{t('Language')}</h2></div><LanguageSwitch /></section><div className="settings-grid"><section className="panel"><div className="section-head"><h2>{t("Shop details")}</h2><Leaf size={20}/></div><form className="form-content" onSubmit={async (e) => { e.preventDefault(); await mutate({ type: 'shop', name: shopName }, 'Shop name saved'); }}><label className="field">{t("Shop name")}<input required maxLength={60} value={shopName} onChange={e => setShopName(e.target.value)}/></label><div className="settings-facts"><span>{t("Money unit（币种）")}<strong>{t("AUD · Australian dollars")}</strong></span><span>{t("Time zone（时区）")}<strong>{t("Australia/Sydney")}</strong></span></div><button className="primary" disabled={busy || !connected}>{t("Save shop details")}</button></form></section><section className="panel"><div className="section-head"><h2>{t("Add staff")}</h2><Users size={20}/></div><form className="form-content" onSubmit={async (e) => {
                e.preventDefault();
                if (await mutate({ type: 'employee', name: employeeName }, 'Staff member added'))
                    setEmployeeName('');
            }}><label className="field">{t("Staff name")}<input required maxLength={60} placeholder={t("e.g. Amy")} value={employeeName} onChange={e => setEmployeeName(e.target.value)}/></label><button className="primary" disabled={busy || !connected}><Plus size={18}/>{t("Add to staff list")}</button><div className="name-chips">{t(state.employees.map(e => <span key={e.id}>{e.name}</span>))}</div></form></section></div><section className="panel"><div className="section-head"><div><h2>{t("Services & prices")}</h2></div><button className="secondary" onClick={() => setEditor(newEditor())}><Plus size={17}/>{t("Add service")}</button></div><div className="service-list">{t(state.services.map(s => <div key={s.id}><div className="service-list-title"><span className="service-leaf"><Leaf size={22}/></span><strong>{displayName(s.name, locale)}</strong><button className="text-button" onClick={() => setEditor({ ...s, name: displayName(s.name, locale), options: s.options.map(o => ({ ...o, price: (o.price / 100).toFixed(2) })), extras: s.extras.map(e => ({ ...e, name: displayName(e.name, locale), price: (e.price / 100).toFixed(2) })) })}>{t("Edit")}</button></div><div className="price-chips">{t(s.options.map(o => <span key={o.minutes}>{t(o.minutes)}{t(" min ")}<b>{t(money(o.price))}</b></span>))}{t(s.extras.map(e => <span className="extra-chip" key={e.id}>{displayName(e.name, locale)} +{t(money(e.price))}</span>))}</div></div>))}</div></section><details className="backup-disclosure"><summary>{t('Data & backups（数据备份）')}<small>{t('Click to open')}</small></summary><BackupPanel revision={data.revision} onRefresh={load} onRestored={next=>{setData(next);resetSale();setReceipt(null);setError('');}}/></details></>)}
    </main></div>
    {t(notice && <div className="toast" role="status"><Check size={18}/>{t(notice)}</div>)}
    {t(receipt && <ReceiptView order={receipt} shop={displayName(state.shop, locale)} onClose={() => setReceipt(null)}/>)}
    {t(confirm && <div className="modal-backdrop"><section className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"><div className="confirm-icon"><CircleHelp size={28}/></div><h2 id="confirm-title">{t(confirm.title)}</h2><p>{t(confirm.text)}</p>{t(error && <div className="alert error" role="alert">{t(error)}</div>)}<div className="modal-actions"><button className="secondary" disabled={busy} onClick={() => setConfirm(null)}>{t("Cancel")}</button><button className="primary" disabled={busy} onClick={async () => {
                const result = await confirm.action();
                if (result !== null)
                    setConfirm(null);
            }}>{t(busy ? 'Saving…' : 'Confirm')}</button></div></section></div>)}
    {refundOrder&&<RefundDialog key={refundOrder.id} order={state.orders.find(o=>o.id===refundOrder.id)||refundOrder} busy={busy} error={error} onClose={()=>{setRefundOrder(null);setError('');}} onSave={async refund=>{const result=await mutate({type:'refund',orderId:refundOrder.id,...refund},'Refund recorded. The original sale is kept.');if(result)setRefundOrder(null);}}/>}
    {voidOrder&&<VoidSaleDialog key={voidOrder.id} order={voidOrder} busy={busy} error={error} onClose={()=>{setVoidOrder(null);setError('');}} onSave={async reason=>{const result=await mutate({type:'void',orderId:voidOrder.id,reason},'Sale voided. The record is kept.');if(result)setVoidOrder(null);}}/>}
    {t(editor && <div className="modal-backdrop"><form className="editor-modal" role="dialog" aria-modal="true" aria-label={t("Edit service")} onSubmit={async (e) => {
                e.preventDefault();
                const result = await mutate({ type: 'service', ...editor, options: editor.options.map(o => ({ minutes: Number(o.minutes), price: toCents(o.price) })), extras: editor.extras.map(x => ({ ...x, price: toCents(x.price) })) }, 'Prices saved. Past sales keep their original prices.');
                if (result)
                    setEditor(null);
            }}><div className="section-head"><h2>{t(editor.id ? 'Edit service' : 'Add service')}</h2><button className="icon-button" type="button" onClick={() => setEditor(null)} aria-label={t("Close editor")}><X /></button></div><div className="form-content">{t(error && <div className="alert error" role="alert">{t(error)}</div>)}<label className="field">{t("Service name")}<input required maxLength={60} value={editor.name} onChange={e => setEditor({ ...editor, name: e.target.value })}/></label><h3>{t("Time & base price")}</h3>{t(editor.options.map((o, index) => <div className="editor-row" key={index}><label className="field">{t("min")}<input required type="number" min="1" max="720" value={o.minutes} onChange={e => setEditor({ ...editor, options: editor.options.map((v, i) => i === index ? { ...v, minutes: e.target.value } : v) })}/></label><label className="field">{t("Price (AUD)")}<input required inputMode="decimal" value={o.price} onChange={e => setEditor({ ...editor, options: editor.options.map((v, i) => i === index ? { ...v, price: e.target.value } : v) })}/></label><button type="button" className="icon-button" aria-label={t("Remove this time")} disabled={editor.options.length === 1} onClick={() => setEditor({ ...editor, options: editor.options.filter((_, i) => i !== index) })}><X size={18}/></button></div>))}<button type="button" className="text-button" onClick={() => setEditor({ ...editor, options: [...editor.options, { minutes: 60, price: '' }] })}><Plus size={16}/>{t("Add time")}</button><h3>{t("Extras（加价项） · No extra time")}</h3>{t(editor.extras.map((x, index) => <div className="editor-row" key={index}><label className="field">{t("Name")}<input required maxLength={60} value={x.name} onChange={e => setEditor({ ...editor, extras: editor.extras.map((v, i) => i === index ? { ...v, name: e.target.value } : v) })}/></label><label className="field">{t("Extra charge (AUD)")}<input required inputMode="decimal" value={x.price} onChange={e => setEditor({ ...editor, extras: editor.extras.map((v, i) => i === index ? { ...v, price: e.target.value } : v) })}/></label><button type="button" className="icon-button" aria-label={t("Remove this extra")} onClick={() => setEditor({ ...editor, extras: editor.extras.filter((_, i) => i !== index) })}><X size={18}/></button></div>))}<button type="button" className="text-button" onClick={() => setEditor({ ...editor, extras: [...editor.extras, { name: '', price: '' }] })}><Plus size={16}/>{t("Add extra")}</button><div className="modal-actions"><button type="button" className="secondary" onClick={() => setEditor(null)}>{t("Cancel")}</button><button className="primary" disabled={busy || !connected}>{t("Save service")}</button></div></div></form></div>)}
  </div>;
}
function OrderRow({ order: o, now, onReceipt, onStart, onServiceAction, onRefund, onVoid, voidDisabled, disabled }) { const { t, locale } = useLanguage(); const kind = serviceKind(o,now),refunded=refundedTotal(o),canRefund=!o.voidedAt&&refunded<o.total; return <tr className={o.voidedAt?'voided-order':''}><td><strong>{t(clock(o.paidAt, locale))}</strong><small className="order-id">#{t(o.id.slice(0, 8).toUpperCase())}</small></td><td><strong>{displayName(o.serviceName, locale)}</strong>{o.voidedAt&&<span className="void-badge">{t('Voided（已作废）')}</span>}{!o.voidedAt&&!refunded&&<button type="button" className="icon-button void-icon mobile-void" title={t('Void sale')} aria-label={t('Void sale')} disabled={voidDisabled} onClick={onVoid}><Ban size={15}/></button>}{canRefund&&<button type="button" className="icon-button refund-icon mobile-refund" title={t('Record refund')} aria-label={t('Record refund')} disabled={voidDisabled} onClick={onRefund}><RotateCcw size={15}/></button>}{refunded>0&&<><span className="refund-badge">{t(refunded===o.total?'Refunded':'Partly refunded')} · {money(refunded)}</span><details className="refund-history"><summary>{t('Refund history')}</summary>{o.refunds.map(r=><div key={r.id}><strong>{money(r.amount)} · {t({cash:'Cash',card:'Card',transfer:'Transfer（转账）'}[r.method])}</strong><span>{r.reason}</span><small>{new Date(r.recordedAt).toLocaleString(locale==='zh'?'zh-CN':'en-AU',{timeZone:ZONE,hour12:false})} · {r.by}</small></div>)}</details></>}{o.voidedAt&&<div className="void-details"><span>{t('Void reason: ')}{o.voidReason}</span><small>{new Date(o.voidedAt).toLocaleString(locale==='zh'?'zh-CN':'en-AU',{timeZone:ZONE,hour12:false})} · {o.voidedBy}</small></div>}<small className="order-id">{t(o.minutes)}{t(" min")}{t(o.extras.length ? ' · ' + o.extras.map(e => displayName(e.name, locale)).join(', ') : '')}</small></td><td>{o.employeeName}</td><td><strong>{t(money(o.total))}</strong>{refunded>0&&<small className="order-id">{t('Net paid: ')}{money(netSaleTotal(o))}</small>}<small className="order-id">{t(Object.entries(o.payments).filter(([, v]) => v > 0).map(([k]) => paymentNames[k]).join(' + '))}</small></td><td><Pill kind={kind}>{t(kind === 'completed' ? 'Done' : labels[kind])}</Pill></td><td><div className="row-actions">{canRefund&&<button type="button" className="icon-button refund-icon desktop-refund" title={t('Record refund')} aria-label={t('Record refund')} disabled={voidDisabled} onClick={onRefund}><RotateCcw size={15}/></button>}{!o.voidedAt&&!refunded&&<button type="button" className="icon-button void-icon desktop-void" title={t('Void sale')} aria-label={t('Void sale')} disabled={voidDisabled} onClick={onVoid}><Ban size={15}/></button>}{t(!o.startedAt && <button className="text-button" disabled={disabled} onClick={onStart}>{t("Start service")}</button>)}{['busy','paused'].includes(kind) && <ServiceControls order={o} disabled={disabled} onAction={onServiceAction}/>}<button className="icon-button" title={t("View / Print receipt")} aria-label={t('Sale ' + o.id.slice(0, 8) + ' receipt')} onClick={onReceipt}><Printer size={18}/></button></div></td></tr>; }

function ServiceControls({order,disabled,onAction}) {const {t}=useLanguage();return <div className="service-controls"><button type="button" className="secondary" disabled={disabled} onClick={()=>onAction(order,order.pausedAt?'resume-service':'pause-service')}>{t(order.pausedAt?'Resume service':'Pause service')}</button><button type="button" className="primary" disabled={disabled} onClick={()=>onAction(order,'finish-service')}>{t('Finish service')}</button></div>;}
