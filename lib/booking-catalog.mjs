import {displayName} from './display-names.mjs';
const title=name=>({en:displayName(name,'en'),zh:displayName(name,'zh')});
// Only publish menu information; business and customer records never leave this boundary.
export function bookingServices(services){
 return services.flatMap(service=>service.options.map(option=>({
  id:service.id+':'+option.minutes,cashierServiceId:service.id,title:title(service.name),
  description:{en:'',zh:''},duration:option.minutes,price:option.price/100,priceCents:option.price,
  extras:service.extras.map(extra=>({id:extra.id,title:title(extra.name),price:extra.price/100,priceCents:extra.price})),
 })));
}
export async function catalogVersion(services){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(services)));
 return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
