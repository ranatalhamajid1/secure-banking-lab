import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import Amount from '../components/Amount';
import Guilloche from '../components/Guilloche';
import Ledger from '../components/Ledger';
import TransferForm from '../components/TransferForm';
import { useAuth } from '../context/AuthContext';
import { useTransaction } from '../context/TransactionContext';
import { money } from '../lib/format';

const monthly = (transactions, email) => {
  const months = new Map();
  for (const tx of transactions) {
    if (tx.status?.toUpperCase() !== 'SUCCESS') continue;
    const d = new Date(tx.createdAt);
    const key = d.getFullYear() * 12 + d.getMonth();
    const row = months.get(key) || { key, label: d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }), got: 0, gave: 0 };
    row[tx.sender?.email === email ? 'gave' : 'got'] += tx.amount;
    months.set(key, row);
  }
  return [...months.values()].sort((a, b) => b.key - a.key).slice(0, 4);
};

export default function Dashboard() {
  const { user } = useAuth();
  const { transactions, transactionsLoading } = useTransaction();
  const months = useMemo(() => monthly(transactions, user.email), [transactions, user.email]);
  const top = Math.max(...months.flatMap((m) => [m.got, m.gave]), 1);

  const guards = [
    [true, 'Password'],
    [user.hasTransferPin, 'Transfer PIN'],
    [user.twoFactorEnabled, 'Two-step login'],
  ];

  return (
    <>
      <h1>Hello, {user.name.split(' ')[0]}</h1>

      <div className="home-top">
        <div className="note balance-note">
          <Guilloche seed={user.id || user.email} field cx={0.76} cy={0.42} size={0.62} />
          <div className="note-face">
            <span><span className="serial knockout">{(user.id || '').slice(-10).toUpperCase()}</span></span>
            <span className="value">
              <span className="knockout"><Amount value={user.accountBalance} /><small>available to send</small></span>
            </span>
          </div>
        </div>
        <TransferForm />
      </div>

      <div className="split">
        <section className="stack">
          <div className="spread"><h2>Latest activity</h2><Link to="/transactions">See all</Link></div>
          {transactionsLoading && !transactions.length
            ? <p className="soft">Loading your transfers</p>
            : <Ledger transactions={transactions.slice(0, 5)} userEmail={user.email} empty="Nothing here yet. Send some play money and the receipt will appear in this list." />}
        </section>

        <div className="stack" style={{ gap: '2.25rem' }}>
          {months.length > 0 && (
            <section className="stack">
              <h2 style={{ fontSize: '1.4rem' }}>In and out by month</h2>
              <div className="months">
                {months.map((m) => (
                  <div key={m.key}>
                    <span className="label">{m.label}</span>
                    {['got', 'gave'].map((kind) => (
                      <span className={`bar ${kind}`} key={kind}>
                        <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} style={{ width: `${(m[kind] / top) * 52}%` }} />
                        {money(m[kind])} {kind === 'got' ? 'in' : 'out'}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="stack" style={{ gap: '0.4rem' }}>
            <h2 style={{ fontSize: '1.4rem' }}>What protects this account</h2>
            <ul className="guards">
              {guards.map(([on, label]) => (
                <li key={label}>
                  {on ? <Check size={22} color="var(--green)" aria-label="On" /> : <X size={22} color="var(--plum)" aria-label="Off" />}
                  <span>{label}</span>
                  {!on && <Link to="/security">Set up</Link>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
