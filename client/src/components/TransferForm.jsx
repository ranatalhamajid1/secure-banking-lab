import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTransaction } from '../context/TransactionContext';
import bankingEvents from '../utils/eventDispatcher';
import { errorText, money, newRequestId } from '../lib/format';
import CodeField from './CodeField';
import Receipt from './Receipt';

const slide = {
  initial: { x: 28, opacity: 0 },
  animate: { x: 0, opacity: 1, transition: { type: 'spring', stiffness: 380, damping: 34 } },
  exit: { x: -28, opacity: 0, transition: { duration: 0.12 } },
};

export default function TransferForm() {
  const { user } = useAuth();
  const { transactions } = useTransaction();
  const [step, setStep] = useState('details'); // details, confirm, done
  const [email, setEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  // One id per intended transfer. Sending again after a lost reply reuses it, so it cannot pay twice.
  const requestId = useRef(null);

  const recent = useMemo(() => {
    const people = new Map();
    for (const tx of transactions) {
      const other = tx.sender?.email === user?.email ? tx.receiver : tx.sender;
      if (other?.email && !people.has(other.email)) people.set(other.email, other.name);
      if (people.size === 4) break;
    }
    return [...people];
  }, [transactions, user?.email]);

  const review = (e) => {
    e.preventDefault();
    const n = Number(amount);
    if (email.trim().toLowerCase() === user.email) { setError('That is your own account. Enter someone else’s email.'); return; }
    if (n > user.accountBalance) { setError(`You have ${money(user.accountBalance)}. Enter a smaller amount.`); return; }
    setError('');
    requestId.current = newRequestId();
    setStep('confirm');
  };

  const send = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/transactions/transfer', {
        receiverEmail: email.trim(), amount: Number(amount), pin, requestId: requestId.current,
      });
      setReceipt(res.data.data.receipt);
      setStep('done');
      bankingEvents.emit('transaction:success', res.data.data.receipt);
    } catch (err) {
      setError(errorText(err, 'The transfer did not go through. No money moved.'));
      // The server has closed this id, so another try needs a new one
      if (err.response && err.response.status < 500) requestId.current = newRequestId();
    } finally {
      setPin('');
      setBusy(false);
    }
  };

  const reset = () => {
    setStep('details'); setEmail(''); setAmount(''); setReceipt(null); setError('');
  };

  return (
    <section className="panel" id="transfer-section" aria-labelledby="transfer-title" style={{ overflow: 'hidden' }}>
      <h2 id="transfer-title" style={{ fontSize: '1.6rem', marginBottom: '1.1rem' }}>
        {step === 'details' ? 'Send money' : step === 'confirm' ? `Send ${money(amount)}?` : 'Money sent'}
      </h2>
      {error && <p className="notice" role="alert" style={{ marginBottom: '1rem' }}>{error}</p>}

      <AnimatePresence mode="wait" initial={false}>
        {step === 'details' && (
          <motion.form key="details" onSubmit={review} {...slide}>
            <div className="field">
              <label htmlFor="to">Their email address</label>
              <input id="to" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            {recent.length > 0 && (
              <div className="chips" role="group" aria-label="People you have dealt with before">
                {recent.map(([address, name]) => (
                  <button key={address} type="button" aria-pressed={email === address} onClick={() => setEmail(address)}>{name}</button>
                ))}
              </div>
            )}
            <div className="field amount">
              <label htmlFor="amount">Amount</label>
              <div className="affix">
                <span aria-hidden="true">$</span>
                <input id="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </div>
            </div>
            {user?.hasTransferPin
              ? <button type="submit" className="btn">Review transfer</button>
              : <p className="notice">You need a transfer PIN first. <Link to="/security">Set one now</Link></p>}
          </motion.form>
        )}

        {step === 'confirm' && (
          <motion.form key="confirm" onSubmit={send} {...slide}>
            <p>To <strong style={{ overflowWrap: 'anywhere' }}>{email}</strong>. You will have {money(user.accountBalance - Number(amount))} left.</p>
            <CodeField label="Transfer PIN" value={pin} onChange={setPin} autoFocus />
            <div className="row">
              <button type="submit" className="btn" disabled={busy || pin.length !== 4}>{busy ? 'Sending' : 'Send money'}</button>
              <button type="button" className="btn plain" onClick={() => { setStep('details'); setPin(''); setError(''); }} disabled={busy}>Go back</button>
            </div>
          </motion.form>
        )}

        {step === 'done' && (
          <motion.div key="done" initial={{ height: 0 }} animate={{ height: 'auto' }} transition={{ duration: 1.1, ease: [0.3, 0.6, 0.3, 1] }} style={{ overflow: 'hidden' }} role="status">
            <Receipt receipt={receipt} printable>
              <button type="button" className="btn" onClick={reset}>Send another</button>
            </Receipt>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
