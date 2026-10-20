import zh from './zh.json' with {type:'json'};

export const LANGUAGE_KEY = 'shop-language';
export const validLanguage = value => value === 'zh' || value === 'en';

const templates = [
  ['{count} paid sale', '{count} 笔已收款订单'],
  ['{count} paid sales', '{count} 笔已收款订单'],
  ['{ready} ready · {busy} busy', '{ready} 位空闲 · {busy} 位服务中'],
  ['{count} paid, waiting to start', '{count} 单已付款，等待开始'],
  ['Includes extra pay（补足） {amount}', '含保底补足 {amount}'],
  ['In: {time} · Out: {end}', '上班 {time} · 下班 {end}'],
  ['In: {time}', '上班 {time}'],
  ['{name} clocked in', '{name} 已上班打卡'],
  ['{name} Clock out?', '{name} 下班打卡？'],
  ['{name} will not count as working today and will not get today’s minimum pay.', '{name} 将不计今天出勤，也不会产生今天的保底工资。'],
  ['Left: {time}', '剩余 {time}'],
  ['{minutes} min', '{minutes} 分钟'],
  ['Over by {amount}', '多填 {amount}'],
  ['Still to pay {amount}', '还差 {amount}'],
  ['Amount received: {amount}. This only records the payment. It does not charge a card or move money.', '本单实收 {amount}。系统只记录付款，不会操作刷卡机或银行账户。'],
  ['{count} sale', '{count} 笔订单'],
  ['{count} sales', '{count} 笔订单'],
  ['Sale {id} receipt', '订单 {id} 收据'],
];

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = templates.map(([english,chinese]) => {
  const names=[];
  const pieces=english.split(/(\{\w+\})/g);
  const pattern=pieces.map(piece => {
    if (/^\{\w+\}$/.test(piece)) {names.push(piece.slice(1,-1));return '(.+?)';}
    return escape(piece);
  }).join('');
  return {regex:new RegExp('^'+pattern+'$'), names, chinese};
});

// Only UI text is sent here. Custom names, typed input, money values and
// server records are never changed. Non-string React children pass through.
export function translate(value, locale='en') {
  if (locale !== 'zh' || typeof value !== 'string' || !value) return value;
  if (Object.hasOwn(zh,value)) return zh[value];
  const trimmed=value.trim();
  if (Object.hasOwn(zh,trimmed)) {
    const before=value.match(/^\s*/)[0], after=value.match(/\s*$/)[0];
    return before+zh[trimmed]+after;
  }
  const normalized=trimmed.replace(/\s+/g,' ');
  for (const {regex,names,chinese} of patterns) {
    const match=normalized.match(regex);
    if (!match) continue;
    const values=Object.fromEntries(names.map((name,index)=>[name,match[index+1]]));
    return chinese.replace(/\{(\w+)\}/g,(_,name)=>values[name]);
  }
  const paymentParts=trimmed.split(' + ');
  if (paymentParts.length>1 && paymentParts.every(part=>['Cash','Card','Transfer（转账）'].includes(part))) {
    return paymentParts.map(part=>zh[part]).join(' + ');
  }
  return value;
}
