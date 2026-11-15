export const paymentMethods=['cash','card','transfer'];
export const refundedTotal=order=>(order.refunds||[]).reduce((sum,r)=>sum+r.amount,0);
export const netSaleTotal=order=>order.voidedAt?0:order.total-refundedTotal(order);
export const netPayment=(order,method)=>order.voidedAt?0:order.payments[method]-(order.refunds||[]).filter(r=>r.method===method).reduce((sum,r)=>sum+r.amount,0);
