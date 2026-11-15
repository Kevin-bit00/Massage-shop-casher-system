import {netSaleTotal} from './refunds.mjs';
// Include every calendar day, even when no sales were recorded.
export function dailySales(orders, from, to) {
  const totals = new Map();
  for (const order of orders) {
    if (!order.voidedAt && order.day >= from && order.day <= to) totals.set(order.day, (totals.get(order.day) || 0) + netSaleTotal(order));
  }
  const rows = [];
  const end = Date.parse(to + 'T00:00:00Z');
  for (let time = Date.parse(from + 'T00:00:00Z'); time <= end; time += 86400000) {
    const day = new Date(time).toISOString().slice(0, 10);
    rows.push({day, revenue: totals.get(day) || 0});
  }
  return rows;
}
