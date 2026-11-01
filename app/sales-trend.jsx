'use client';
import {LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer} from 'recharts';
import {useLanguage} from './language';
import {dailySales} from '../lib/sales-trend.mjs';
const money = cents => new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD'}).format(cents/100);
const shortDate = day => `${Number(day.slice(8))}/${Number(day.slice(5,7))}`;
export default function SalesTrend({orders,from,to}) {
  const {t}=useLanguage();
  const data=dailySales(orders,from,to);
  return <section className="panel sales-trend"><div className="section-head"><div><h2>{t('Daily sales trend（每日营业额）')}</h2><p>{t('Tap a point to see the sales for that day. Days without sales show $0.')}</p></div><span className="muted">AUD</span></div><div className="trend-chart" role="img" aria-label={t('Daily sales line chart')}><ResponsiveContainer width="100%" height={280}><LineChart data={data} margin={{top:12,right:20,bottom:10,left:4}} accessibilityLayer><CartesianGrid stroke="#e5ebdd" strokeDasharray="4 4" vertical={false}/><XAxis dataKey="day" tickFormatter={shortDate} minTickGap={22} tick={{fontSize:12,fill:'#657c61'}} axisLine={false} tickLine={false}/><YAxis tickFormatter={value=>'$'+(value/100).toLocaleString('en-AU',{maximumFractionDigits:0})} width={68} tick={{fontSize:11,fill:'#657c61'}} axisLine={false} tickLine={false} domain={[0,'auto']}/><Tooltip labelFormatter={day=>String(day)} formatter={value=>[money(Number(value)),t('Sales total')]} contentStyle={{borderRadius:10,border:'1px solid #dce6d4',fontSize:13}}/><Line type="linear" dataKey="revenue" name={t('Sales total')} stroke="#2b674d" strokeWidth={3} dot={{r:3,fill:'#2b674d'}} activeDot={{r:6}} isAnimationActive={false}/></LineChart></ResponsiveContainer></div><details className="trend-data"><summary>{t('View daily amounts')}</summary><div className="table-wrap"><table><thead><tr><th>{t('Date')}</th><th>{t('Sales total')}</th></tr></thead><tbody>{data.map(row=><tr key={row.day}><td>{row.day}</td><td>{money(row.revenue)}</td></tr>)}</tbody></table></div></details></section>;
}
