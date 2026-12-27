import {env} from 'cloudflare:workers';
import {getSession,sameOrigin} from '../../../lib/shop-auth.mjs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store','Vary':'Cookie'};
async function forward(request:Request){
 try {
  if(!await getSession(request,env)) return Response.json({error:'Please log in first.'},{status:401,headers});
  if(request.method==='POST'&&!sameOrigin(request)) return Response.json({error:'Request not allowed.'},{status:403,headers});
  const secrets=env as unknown as Record<string,string>;
  if(!secrets.BOOKING_LINK_KEY) throw new Error();
  const input=new URL(request.url),url=new URL('/api/link',secrets.BOOKING_SITE_ORIGIN||'https://harbor-still-massage.kv210153361.chatgpt.site');
  for(const key of ['date','service','action']) if(input.searchParams.has(key)) url.searchParams.set(key,input.searchParams.get(key)!);
  const auth:Record<string,string>={'Authorization':'Bearer '+secrets.BOOKING_LINK_KEY,'Content-Type':'application/json'};
  if(secrets.BOOKING_PLATFORM_TOKEN) auth['OAI-Sites-Authorization']='Bearer '+secrets.BOOKING_PLATFORM_TOKEN;
  const body=request.method==='POST'?await request.text():undefined;
  if(body&&body.length>2048) return Response.json({error:'Too much information.'},{status:400,headers});
  const response=await fetch(url,{method:request.method,headers:auth,body,redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(response.status>=300&&response.status<400)throw new Error('Booking endpoint redirected.');
  const result=await response.json();
  return Response.json(result,{status:response.status,headers});
 }catch(error){console.error('Appointment connection failed',error instanceof Error?error.name:'unknown');return Response.json({error:'Booking connection is not available. Please refresh and check before trying again.'},{status:503,headers});}
}
export const GET=forward;
export const POST=forward;
