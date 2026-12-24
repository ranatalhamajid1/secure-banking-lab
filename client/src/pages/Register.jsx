import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import api from '../api/axios';
import CodeField from '../components/CodeField';
import GateLayout from '../components/GateLayout';
import Loader from '../components/Loader';
import PasswordField from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { errorText } from '../lib/format';

const strengthOf = (p) => (p.length >= 8) + (p.length >= 12 || (/[A-Z]/.test(p) && /\d/.test(p))) + (p.length >= 14 || /[^A-Za-z0-9]/.test(p));

export default function Register() {
  const { user, loading, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [created, setCreated] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [seed, setSeed] = useState('open-an-account');

  // Redraw the note for the new customer once they pause
  useEffect(() => {
    if (!form.name.trim()) return undefined;
    const wait = setTimeout(() => setSeed(form.name.trim().toLowerCase()), 450);
    return () => clearTimeout(wait);
  }, [form.name]);

  if (loading) return <Loader />;
  if (user && !created) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const strength = form.password ? strengthOf(form.password) : 0;

  const run = async (work, fallback) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await work(); } catch (err) { setError(errorText(err, fallback)); } finally { setBusy(false); }
  };

  const createAccount = (e) => {
    e.preventDefault();
    if (form.password.length < 8) { setError('Use at least 8 characters for the password.'); return; }
    run(async () => {
      await api.post('/auth/register', form);
      setCreated(true);
      await refreshUser();
    }, 'Could not open the account. Try again.');
  };

  const savePin = (e) => {
    e.preventDefault();
    run(async () => {
      await api.post('/security/set-pin', { pin });
      await refreshUser();
      navigate('/dashboard', { replace: true });
    }, 'Could not save the PIN. Try again.');
  };

  return (
    <GateLayout seed={seed} caption={form.name.trim() ? `${form.name.trim()}, this pattern is drawn from your name.` : 'Type your name and the note redraws itself.'}>
      <h2>{created ? 'Choose a transfer PIN' : 'Open an account'}</h2>
      {error && <p className="notice" role="status">{error}</p>}
      <AnimatePresence mode="wait" initial={false}>
        {created ? (
          <motion.form key="pin" onSubmit={savePin} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
            <p>Your account is open with $1,000 of play money. You will type this PIN each time you send some.</p>
            <CodeField label="Four-digit PIN" value={pin} onChange={setPin} autoFocus />
            <button type="submit" className="btn" disabled={busy || pin.length !== 4}>{busy ? 'Saving' : 'Save PIN'}</button>
            <Link to="/dashboard" replace>Do this later</Link>
          </motion.form>
        ) : (
          <motion.form key="details" onSubmit={createAccount} exit={{ x: -40, opacity: 0, transition: { duration: 0.15 } }}>
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" autoComplete="name" value={form.name} onChange={(e) => set('name')(e.target.value)} maxLength={60} required />
            </div>
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" autoComplete="email" value={form.email} onChange={(e) => set('email')(e.target.value)} aria-describedby="email-hint" required />
              <span className="hint" id="email-hint">Nothing is sent to it, so a made-up one works.</span>
            </div>
            <PasswordField label="Password" hint="At least 8 characters. Do not reuse a real one." value={form.password} onChange={set('password')} autoComplete="new-password">
              <div className="strength" aria-hidden="true">
                {[1, 2, 3].map((n) => <motion.i key={n} className={strength >= n ? 'on' : ''} animate={{ scaleY: strength >= n ? 1 : 0.6 }} />)}
              </div>
            </PasswordField>
            <button type="submit" className="btn" disabled={busy}>{busy ? 'Opening' : 'Open account'}</button>
          </motion.form>
        )}
      </AnimatePresence>
      {!created && <p>Already have one? <Link to="/login">Log in</Link></p>}
    </GateLayout>
  );
}
