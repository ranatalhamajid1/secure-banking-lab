import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import CodeField from '../components/CodeField';
import Dialog from '../components/Dialog';
import PasswordField from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { dayTime, errorText } from '../lib/format';

const deviceName = (agent = '') => {
  const browser = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : 'Unknown browser';
  const system = /iPhone|iPad/.test(agent) ? 'iOS' : /Android/.test(agent) ? 'Android' : /Windows/.test(agent) ? 'Windows' : /Mac OS/.test(agent) ? 'macOS' : /Linux/.test(agent) ? 'Linux' : null;
  return system ? `${browser} on ${system}` : browser;
};

function PinForm() {
  const { user, refreshUser } = useAuth();
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = user.hasTransferPin;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/security/set-pin', { pin, ...(change && { currentPassword: password }) });
      toast.success(change ? 'PIN changed' : 'PIN saved');
      setPin(''); setPassword('');
      refreshUser();
    } catch (err) {
      setError(errorText(err, 'Could not save the PIN. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel stack">
      <h2 style={{ fontSize: '1.5rem' }}>Transfer PIN</h2>
      <p>{change ? 'You type this each time you send money or reveal a card.' : 'Set four digits. You will type them each time you send money or reveal a card.'}</p>
      {error && <p className="notice" role="alert">{error}</p>}
      <form onSubmit={save}>
        <CodeField label={change ? 'New PIN' : 'PIN'} value={pin} onChange={setPin} />
        {change && <PasswordField label="Account password" hint="So nobody can change the PIN from a computer you left open." value={password} onChange={setPassword} autoComplete="current-password" />}
        <button type="submit" className="btn" style={{ justifySelf: 'start' }} disabled={busy || pin.length !== 4}>{busy ? 'Saving' : change ? 'Change PIN' : 'Save PIN'}</button>
      </form>
    </section>
  );
}

function TwoStep() {
  const { user, refreshUser } = useAuth();
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    try {
      const res = await api.post('/auth/2fa/setup');
      setSetup(res.data.data);
      setCode('');
      setError('');
    } catch (err) {
      toast.error(errorText(err, 'Could not start the setup. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/2fa/confirm', { code });
      await refreshUser();
      setSetup(null);
      toast.success('Two-step login is on');
    } catch (err) {
      setError(errorText(err, 'That code did not work. Try the next one.'));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel stack">
      <h2 style={{ fontSize: '1.5rem' }}>Two-step login</h2>
      {user.twoFactorEnabled ? (
        <p className="notice good">On. Logging in needs your password and a code from your authenticator app.</p>
      ) : (
        <>
          <p>Add a code from an app such as Google Authenticator, so a stolen password is not enough to log in.</p>
          <button type="button" className="btn" style={{ justifySelf: 'start' }} onClick={start} disabled={busy}>Set up two-step login</button>
        </>
      )}
      {setup && (
        <Dialog title="Set up two-step login" onClose={() => setSetup(null)}>
          <p>Scan this with your authenticator app, then type the code it shows.</p>
          <img src={setup.qrCode} alt="QR code for your authenticator app" width="190" height="190" style={{ borderRadius: 6 }} />
          <p className="small">No camera? Type this key into the app: <code>{setup.secret}</code></p>
          {error && <p className="notice" role="alert">{error}</p>}
          <form onSubmit={confirm} className="stack">
            <CodeField label="Six-digit code" length={6} secret={false} value={code} onChange={setCode} autoFocus />
            <div className="row">
              <button type="submit" className="btn" disabled={busy || code.length !== 6}>{busy ? 'Checking' : 'Turn on'}</button>
              <button type="button" className="btn plain" onClick={() => setSetup(null)}>Cancel</button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}

export default function Security() {
  const [devices, setDevices] = useState(null);

  const load = useCallback(async () => {
    try {
      setDevices((await api.get('/security/devices')).data);
    } catch (err) {
      setDevices([]);
      toast.error(errorText(err, 'Could not load your devices.'));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const forget = async (id) => {
    try {
      await api.delete(`/security/devices/${id}`);
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not remove that entry. Try again.'));
    }
  };

  return (
    <>
      <h1>Security</h1>
      <div className="split" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))' }}>
        <PinForm />
        <TwoStep />
      </div>
      <section className="stack">
        <h2>Where you have logged in</h2>
        <p>Removing an entry clears it from this list. It does not log that device out.</p>
        {devices === null ? <p className="soft">Loading</p> : devices.length === 0 ? <p className="soft">No logins recorded yet.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Device</th><th>Address</th><th>Last login</th><th><span className="soft">Action</span></th></tr></thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d._id}>
                    <td>{deviceName(d.browser)}</td><td>{d.ip}</td><td>{dayTime(d.lastLogin)}</td>
                    <td><button type="button" className="link-btn" onClick={() => forget(d._id)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
