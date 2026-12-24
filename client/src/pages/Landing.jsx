import { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useAuth } from '../context/AuthContext';
import AttackNote from '../components/AttackNote';
import PublicHeader from '../components/PublicHeader';
import ReceiptLab from '../components/ReceiptLab';
import TransferWalk from '../components/TransferWalk';

const REPO = 'https://github.com/ranatalhamajid1/secure-banking-lab';

export default function Landing() {
  const { user } = useAuth();

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.12 });
    return () => lenis.destroy();
  }, []);

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <div className="wrap">
        <PublicHeader>
          <a className="optional" href="#transfer">How a transfer works</a>
          <a className="optional" href={REPO}>Source code</a>
        </PublicHeader>
      </div>

      <main id="main">
        <AttackNote>
          <h1>A demo bank you are welcome to attack</h1>
          <p>SecureBank has working accounts, transfers and virtual cards, all with play money. Before you open one, try to break in.</p>
        </AttackNote>

        <section className="band" id="transfer">
          <div className="wrap section" style={{ paddingBottom: 0 }}>
            <div className="stack">
              <h2>What has to go right before $250 moves</h2>
              <p>Ali sends Sara $250. Scroll through the five things the server does, in order.</p>
            </div>
          </div>
          <TransferWalk />
        </section>

        <section className="section"><ReceiptLab /></section>

        <section className="band section">
          <div className="wrap gaps">
            <div className="stack">
              <h2>What it does not do yet</h2>
              <p>It is a learning project, not a bank. These are the gaps I know about.</p>
            </div>
            <ul>
              <li>Email addresses are not verified, and there is no way to reset a forgotten password.</li>
              <li>Rate limits are kept in memory, so they start again whenever the server restarts.</li>
              <li>The receipt fingerprint shows that a receipt was changed. It does not prove who issued it, because it is a plain hash and not a signature.</li>
              <li>Virtual cards can be created, frozen and revealed, but there is no shop to pay with them.</li>
            </ul>
          </div>
        </section>

        <section className="section">
          <div className="wrap stack" style={{ justifyItems: 'start', gap: '1.5rem' }}>
            <h2>Open an account and send some play money</h2>
            <p>It takes a name, an email and a password. You start with $1,000 that is worth nothing.</p>
            <Link to="/register" className="btn">Open an account</Link>
          </div>
        </section>
      </main>

      <footer className="wrap foot">
        <span>Built by Rana Muhammad Talha Majid</span>
        <div>
          <a href={REPO}>Source code</a>
          <a href="https://talhamajid.me">Portfolio</a>
          <Link to="/login">Log in</Link>
        </div>
      </footer>
    </>
  );
}
