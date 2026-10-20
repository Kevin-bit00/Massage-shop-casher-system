import {env} from 'cloudflare:workers';
import {constantEqual, createSession, getSession, revokeSession, sameOrigin, sessionCookie, takeLoginAttempt, verifyPassword} from '../../../lib/shop-auth.mjs';

export const dynamic = 'force-dynamic';
const headers = {'Cache-Control':'no-store', 'Vary':'Cookie'};
const unavailable = () => Response.json({error:'登录服务暂不可用，请稍后重试。'}, {status:503, headers});

export async function GET(request: Request) {
  try {
    const session = await getSession(request, env);
    return Response.json(session ? {authenticated:true, ...session} : {authenticated:false}, {headers});
  } catch {return unavailable();}
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({error:'不允许跨站登录。'}, {status:403, headers});
  try {
    if (!env.DB || !env.SHOP_LOGIN_USERNAME || !env.SHOP_LOGIN_PASSWORD_HASH) return unavailable();
    const raw = await request.text();
    if (raw.length > 2048) return Response.json({error:'登录信息格式不正确。'}, {status:400, headers});
    let input;
    try {input = JSON.parse(raw);} catch {return Response.json({error:'登录信息格式不正确。'}, {status:400, headers});}
    if (!input || typeof input.username !== 'string' || typeof input.password !== 'string' || input.username.length > 60 || input.password.length > 128) {
      return Response.json({error:'请输入账号和密码。'}, {status:400, headers});
    }
    if (!await takeLoginAttempt(env)) return Response.json({error:'尝试次数过多，请 1 分钟后重试。'}, {status:429, headers:{...headers, 'Retry-After':'60'}});
    const validPassword = await verifyPassword(input.password, env.SHOP_LOGIN_PASSWORD_HASH);
    if (!constantEqual(input.username.trim(), env.SHOP_LOGIN_USERNAME) || !validPassword) {
      return Response.json({error:'账号或密码不正确，请重新输入。'}, {status:401, headers});
    }
    // Rotate an existing session on re-login; logout also revokes it server-side.
    await revokeSession(request, env);
    const session = await createSession(env);
    return Response.json({authenticated:true, username:env.SHOP_LOGIN_USERNAME, expiresAt:session.expiresAt}, {
      headers:{...headers, 'Set-Cookie':sessionCookie(session.token, new URL(request.url).protocol === 'https:')},
    });
  } catch {return unavailable();}
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return Response.json({error:'不允许跨站退出。'}, {status:403, headers});
  try {
    await revokeSession(request, env);
    return Response.json({authenticated:false}, {headers:{...headers, 'Set-Cookie':sessionCookie('', new URL(request.url).protocol === 'https:', 0)}});
  } catch {return unavailable();}
}
