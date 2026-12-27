'use client';
import { LanguageSwitch, useLanguage } from './language';
import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Leaf, LoaderCircle, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react';
export function SessionGate({ children }) {
    const { t, locale } = useLanguage();
    const [status, setStatus] = useState('checking');
    const [message, setMessage] = useState('');
    useEffect(() => {
        let alive = true;
        fetch('/api/auth', { cache: 'no-store' })
            .then(async (response) => {
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || 'Could not check login');
            if (alive)
                setStatus(result.authenticated ? 'ready' : 'login');
        })
            .catch(() => {
            if (alive) {
                setStatus('login');
                setMessage('Could not connect. Check your internet and try again.');
            }
        });
        return () => { alive = false; };
    }, []);
    const expired = () => { setStatus('login'); setMessage('Your login has ended. Please log in again.'); };
    async function logout() {
        try {
            const response = await fetch('/api/auth', { method: 'DELETE' });
            if (!response.ok)
                throw new Error();
            setMessage('You have logged out.');
            setStatus('login');
        }
        catch {
            return false;
        }
        return true;
    }
    if (status === 'checking')
        return <div className="login-check" role="status"><Leaf size={38}/><p>{t("Checking login\u2026")}</p></div>;
    if (status === 'ready')
        return children({ onSessionExpired: expired, onLogout: logout });
    return <LoginPanel message={message} onLogin={() => { setMessage(''); setStatus('ready'); }}/>;
}
export default function LoginPanel({ message, onLogin }) {
    const { t, locale } = useLanguage();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function submit(event) {
        event.preventDefault();
        if (busy)
            return;
        setBusy(true);
        setError('');
        try {
            const response = await fetch('/api/auth', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || 'Could not log in. Please try again.');
            setPassword('');
            onLogin();
        }
        catch (failure) {
            setError(failure.message || 'Could not connect. Check your internet and try again.');
        }
        finally {
            setBusy(false);
        }
    }
    return <div className="login-page"><div className="login-language"><LanguageSwitch /></div>
    <section className="login-form-area">
      <div className="login-form-card"><h1>Serenity Massage Studio</h1><h2>{t('Log in')}</h2>
        <form method="post" onSubmit={submit}>
          <label className="login-field"><span>{t("Account")}</span><div><UserRound size={19}/><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={60} placeholder={t("Enter your account")} value={username} onChange={event => setUsername(event.target.value)} required disabled={busy}/></div></label>
          <label className="login-field"><span>{t("Password")}</span><div><LockKeyhole size={18}/><input name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" maxLength={128} placeholder={t("Enter your password")} value={password} onChange={event => setPassword(event.target.value)} required disabled={busy}/><button className="password-visibility" type="button" onClick={() => setVisible(value => !value)} aria-label={t(visible ? 'Hide password' : 'Show password')} aria-pressed={visible}>{t(visible ? <EyeOff size={19}/> : <Eye size={19}/>)}</button></div></label>
          {t(error ? <p className="login-error" role="alert">{t(error)}</p> : message ? <p className="login-message" role="status">{t(message)}</p> : null)}
          <button className="login-submit" disabled={busy || !username.trim() || !password} type="submit">{t(busy ? <><LoaderCircle size={19} className="login-spinner"/>{t("Logging in\u2026")}</> : <>{t("Log in")}</>)}</button>
        </form>

      </div>

    </section>
  </div>;
}
