import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { animate, motion, useMotionValue } from 'motion/react';
import api from '../api/axios';
import CodeField from '../components/CodeField';
import GateLayout from '../components/GateLayout';
import Loader from '../components/Loader';
import PasswordField from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { errorText } from '../lib/format';

export default function Login() {
  const { user, loading, login, refreshUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tempToken, setTempToken] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const x = useMotionValue(0);

  if (loading) return <Loader />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (tempToken) {
        await api.post('/auth/2fa/verify', { tempToken, code });
        await refreshUser();
      } else {
        const result = await login(email, password);
        if (result?.requires2FA) setTempToken(result.tempToken);
      }
    } catch (err) {
      const text = errorText(err, 'Could not log you in. Try again.');
      setError(text === 'Invalid credentials' ? 'That email and password do not match.' : text);
      setCode('');
      animate(x, [0, -9, 8, -5, 3, 0], { duration: 0.38 });
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => { setTempToken(null); setCode(''); setError(''); };

  return (
    <GateLayout seed={tempToken ? 'second-step' : 'welcome-back'} caption={tempToken ? 'Your password was right. The code proves it is you holding the phone.' : 'Play money, real locks.'}>
      <h2>{tempToken ? 'Enter your code' : 'Welcome back'}</h2>
      {error && <p className="notice" role="status">{error}</p>}
      <motion.form onSubmit={submit} style={{ x }}>
        {tempToken ? (
          <CodeField label="Code from your authenticator app" hint="The code changes every 30 seconds." length={6} secret={false} value={code} onChange={setCode} autoFocus />
        ) : (
          <>
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
          </>
        )}
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Checking' : tempToken ? 'Confirm code' : 'Log in'}</button>
      </motion.form>
      {tempToken
        ? <button type="button" className="link-btn" style={{ justifySelf: 'start' }} onClick={startOver}>Use a different account</button>
        : <p>New here? <Link to="/register">Open an account</Link></p>}
    </GateLayout>
  );
}
