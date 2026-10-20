'use client';

import {useEffect, useState} from 'react';
import {ArrowRight, Eye, EyeOff, Leaf, LoaderCircle, LockKeyhole, ShieldCheck, UserRound} from 'lucide-react';

export function SessionGate({children}) {
  const [status, setStatus] = useState('checking');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    fetch('/api/auth', {cache:'no-store'})
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || '无法检查登录状态');
        if (alive) setStatus(result.authenticated ? 'ready' : 'login');
      })
      .catch(() => {
        if (alive) {setStatus('login'); setMessage('暂时无法连接，请检查网络后重试。');}
      });
    return () => {alive = false;};
  }, []);

  const expired = () => {setStatus('login'); setMessage('登录已失效，请重新登录。');};
  async function logout() {
    try {
      const response = await fetch('/api/auth', {method:'DELETE'});
      if (!response.ok) throw new Error();
      setMessage('已安全退出登录。');
      setStatus('login');
    } catch {return false;}
    return true;
  }

  if (status === 'checking') return <div className="login-check" role="status"><Leaf size={38}/><p>正在检查登录状态…</p></div>;
  if (status === 'ready') return children({onSessionExpired:expired, onLogout:logout});
  return <LoginPanel message={message} onLogin={() => {setMessage(''); setStatus('ready');}}/>;
}

export default function LoginPanel({message, onLogin}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/auth', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({username, password}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '登录失败，请重试。');
      setPassword('');
      onLogin();
    } catch (failure) {setError(failure.message || '连接失败，请检查网络后重试。');}
    finally {setBusy(false);}
  }

  return <div className="login-page">
    <section className="login-story" aria-label="按摩店收银管理系统">
      <div className="login-brand"><span><Leaf size={25}/></span><div><strong>按摩店</strong><small>收银管理工作台</small></div></div>
      <div className="login-story-copy"><span className="login-eyebrow">A CALMER WAY TO WORK</span><h1>让每一刻，<br/>从容有序。</h1><p>照顾好每一位客人，<br/>也记下今天的每一份努力。</p></div>
      <div className="login-art" aria-hidden="true"><div className="login-orbit orbit-one"/><div className="login-orbit orbit-two"/><div className="login-orbit orbit-three"/><Leaf size={150} strokeWidth={.8}/></div>
      <div className="login-story-footer"><span/>一家店，一份安心。</div>
    </section>
    <section className="login-form-area">
      <div className="login-mobile-brand"><Leaf size={25}/><strong>按摩店 · 收银工作台</strong></div>
      <div className="login-form-card">
        <div className="login-welcome-icon"><LockKeyhole size={24} strokeWidth={1.5}/></div>
        <span className="login-eyebrow">WELCOME BACK</span>
        <h2>欢迎回来</h2><p className="login-description">登录工作台，开始今天的营业。</p>
        <form method="post" onSubmit={submit}>
          <label className="login-field"><span>账号</span><div><UserRound size={19}/><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={60} placeholder="请输入账号" value={username} onChange={event => setUsername(event.target.value)} required disabled={busy}/></div></label>
          <label className="login-field"><span>密码</span><div><LockKeyhole size={18}/><input name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" maxLength={128} placeholder="请输入密码" value={password} onChange={event => setPassword(event.target.value)} required disabled={busy}/><button className="password-visibility" type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? '隐藏密码' : '显示密码'} aria-pressed={visible}>{visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></label>
          {error ? <p className="login-error" role="alert">{error}</p> : message ? <p className="login-message" role="status">{message}</p> : null}
          <button className="login-submit" disabled={busy || !username.trim() || !password} type="submit">{busy ? <><LoaderCircle size={19} className="login-spinner"/>正在登录…</> : <>登录工作台<ArrowRight size={19}/></>}</button>
        </form>
        <div className="login-session-note"><ShieldCheck size={16}/><span>门店内部使用 · 登录后 12 小时内有效</span></div>
      </div>
      <footer className="login-footer"><Leaf size={13}/><span>让经营简单一点。</span></footer>
    </section>
  </div>;
}
