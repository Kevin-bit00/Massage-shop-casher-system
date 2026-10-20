import test from 'node:test';
import assert from 'node:assert/strict';
import {constantEqual, passwordVerifier, verifyPassword, tokenDigest, sessionToken, sessionCookie, getSession, createSession, revokeSession, sameOrigin, SESSION_SECONDS} from '../lib/shop-auth.mjs';

test('salted password verifiers accept exact passwords and reject mistakes', async () => {
  const first = await passwordVerifier('test-only-password');
  const second = await passwordVerifier('test-only-password');
  assert.notEqual(first, second);
  assert.equal(await verifyPassword('test-only-password', first), true);
  assert.equal(await verifyPassword('incorrect', first), false);
  assert.equal(await verifyPassword('test-only-password ', first), false);
  assert.equal(await verifyPassword('test-only-password', 'malformed'), false);
  assert.equal(await verifyPassword('x'.repeat(129), first), false);
});

test('session tokens are exact 32-byte opaque values, not arbitrary cookies', () => {
  const token = 'a'.repeat(64);
  assert.equal(sessionToken(new Request('https://shop.test', {headers:{cookie:`other=123; shop_session=${token}; x=1`}})), token);
  for (const cookie of ['', 'shop_session=abc', `shop_session=${token}x`, 'shop_session=%61']) assert.equal(sessionToken(new Request('https://shop.test', {headers:{cookie}})), null);
});

test('production cookies are HttpOnly, Secure, SameSite strict and expirable', () => {
  const value = sessionCookie('test');
  assert.match(value, /HttpOnly/); assert.match(value, /Secure/); assert.match(value, /SameSite=Strict/); assert.match(value, /Max-Age=43200/);
  assert.doesNotMatch(sessionCookie('test', false), /; Secure/);
  assert.match(sessionCookie('', true, 0), /Max-Age=0/);
});

test('forged, expired, and wrong-account sessions cannot access the store', async () => {
  const token = 'b'.repeat(64), request = new Request('https://shop.test', {headers:{cookie:`shop_session=${token}`}});
  let result = null;
  const env = {SHOP_LOGIN_USERNAME:'testuser',SHOP_LOGIN_PASSWORD_HASH:'configured',DB:{prepare(){return {bind(){return {async first(){return result;}};}};}}};
  assert.equal(await getSession(request, env, 100), null);
  result = {username:'testuser',expires_at:100}; assert.equal(await getSession(request, env, 100), null);
  result = {username:'someone-else',expires_at:200}; assert.equal(await getSession(request, env, 100), null);
  result = {username:'testuser',expires_at:200}; assert.deepEqual(await getSession(request, env, 100), {username:'testuser',expiresAt:200});
  assert.equal(await getSession(new Request('https://shop.test'), {}, 100), null);
});

test('new sessions store only a digest and expire after twelve hours', async () => {
  const bound=[];
  const env={SHOP_LOGIN_USERNAME:'testuser',DB:{prepare(sql){return {bind(...values){bound.push({sql,values});return {sql,values};}};},async batch(statements){assert.equal(statements.length,2);}}};
  const session=await createSession(env,123);
  assert.match(session.token,/^[a-f0-9]{64}$/);assert.equal(session.expiresAt,123+SESSION_SECONDS*1000);
  const insertion=bound.find(item=>item.sql.includes('INSERT'));
  assert.equal(insertion.values[0],await tokenDigest(session.token));assert.notEqual(insertion.values[0],session.token);
});

test('logout deletes the server-side token digest', async () => {
  const token='c'.repeat(64);let removed;
  const env={DB:{prepare(sql){assert.match(sql,/DELETE FROM shop_sessions/);return {bind(value){removed=value;return {async run(){}};}};}}};
  await revokeSession(new Request('https://shop.test',{headers:{cookie:`shop_session=${token}`}}),env);
  assert.equal(removed,await tokenDigest(token));
});

test('cross-site logins and logouts are rejected', () => {
  assert.equal(sameOrigin(new Request('https://shop.test/api/auth',{headers:{origin:'https://other.test'}})),false);
  assert.equal(sameOrigin(new Request('https://shop.test/api/auth',{headers:{'sec-fetch-site':'cross-site'}})),false);
  assert.equal(sameOrigin(new Request('https://shop.test/api/auth',{headers:{origin:'https://shop.test'}})),true);
});

test('comparison rejects different user names and lengths',()=>{assert.equal(constantEqual('test','test'),true);assert.equal(constantEqual('test','tesT'),false);assert.equal(constantEqual('test','test '),false);});
