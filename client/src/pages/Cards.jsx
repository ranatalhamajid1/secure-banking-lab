import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import CodeField from '../components/CodeField';
import Dialog from '../components/Dialog';
import Guilloche from '../components/Guilloche';
import { useAuth } from '../context/AuthContext';
import { useCard } from '../context/CardContext';
import { errorText, money } from '../lib/format';

const SHOW_FOR = 20;
const SWITCHES = [
  ['onlinePayments', 'Online payments'],
  ['posPayments', 'Payments in shops'],
  ['internationalTransactions', 'Payments abroad'],
  ['atmWithdrawals', 'Cash machines'],
];
const spaced = (n) => n.replace(/(.{4})(?=.)/g, '$1 ');

function Plastic({ card, details, flipped, onFlip }) {
  return (
    <button type="button" className={`plastic${card.status === 'frozen' ? ' frozen' : ''}`} onClick={onFlip} aria-label={flipped ? 'Show the front of the card' : 'Show the back of the card'}>
      <motion.span className="plastic-body" style={{ display: 'block' }} animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 150, damping: 19 }}>
        <span className="plastic-side">
          <Guilloche seed={card._id} field cx={0.82} cy={0.34} size={0.66} />
          <span className="face">
            <span className="spread"><strong className="knockout">SecureBank</strong>{card.status === 'frozen' && <strong className="knockout">Frozen</strong>}</span>
            <span>
              <span className="number"><span className="knockout">{card.maskedNumber.replaceAll('*', '•')}</span></span>
              <span className="spread" style={{ marginTop: '0.6rem' }}><span className="knockout">{card.cardHolderName}</span><span className="knockout">{card.expiryDate}</span></span>
            </span>
          </span>
        </span>
        <span className="plastic-side back">
          <span className="soft">{details ? 'Do not share these numbers' : 'Number and CVV are hidden'}</span>
          <span className="number">{details ? spaced(details.number) : '•••• •••• •••• ••••'}</span>
          <span className="spread"><span>Expires {card.expiryDate}</span><strong>CVV {details ? details.cvv : '•••'}</strong></span>
        </span>
      </motion.span>
    </button>
  );
}

export default function Cards() {
  const { user } = useAuth();
  const { cards, setCards, cardsLoading, refreshCards } = useCard();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [asking, setAsking] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(null); // { id, number, cvv }, kept only in this component
  const [left, setLeft] = useState(0);

  const card = cards[Math.min(index, cards.length - 1)];

  useEffect(() => {
    if (!details) return undefined;
    if (left === 0) { setDetails(null); setFlipped(false); return undefined; }
    const tick = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(tick);
  }, [details, left]);

  const reveal = (id, number, cvv) => { setDetails({ id, number, cvv }); setLeft(SHOW_FOR); setFlipped(true); };
  const patch = (id, change) => setCards((all) => all.map((c) => (c._id === id ? { ...c, ...change } : c)));

  const act = async (work, fallback) => {
    setBusy(true);
    try { await work(); } catch (err) { toast.error(errorText(err, fallback)); } finally { setBusy(false); }
  };

  const create = () => act(async () => {
    const { fullCardNumber, cvv, ...fresh } = (await api.post('/cards/create')).data.data.card;
    setIndex(cards.length);
    setCards((all) => [...all, fresh]);
    reveal(fresh._id, fullCardNumber, cvv);
  }, 'Could not create the card. Try again.');

  const freeze = () => act(async () => {
    const res = await api.patch(`/cards/${card._id}/freeze`);
    patch(card._id, { status: res.data.data.card.status });
    setDetails(null);
    setFlipped(false);
  }, 'Could not change the card. Try again.');

  const flick = async (key, on) => {
    const before = card.permissions;
    patch(card._id, { permissions: { ...before, [key]: on } });
    try {
      await api.patch(`/cards/${card._id}/permissions`, { permissions: { [key]: on } });
    } catch (err) {
      patch(card._id, { permissions: before });
      toast.error(errorText(err, 'Could not save that switch. Try again.'));
    }
  };

  const unlock = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { cardNumber, cvv } = (await api.post(`/cards/${card._id}/reveal-cvv`, { pin })).data.data;
      setAsking(false);
      reveal(card._id, cardNumber, cvv);
    } catch (err) {
      if (err.response?.data?.cardDeleted) { setAsking(false); toast.error(err.response.data.message); refreshCards(); } else setError(errorText(err, 'Could not show the numbers. Try again.'));
    } finally {
      setPin('');
      setBusy(false);
    }
  };

  if (!card) {
    return (
      <>
        <h1>Cards</h1>
        <div className="stack" style={{ justifyItems: 'start' }}>
          <p>{cardsLoading ? 'Loading your cards' : 'You have no virtual card yet. Create one and its number and CVV are shown for 20 seconds.'}</p>
          {!cardsLoading && <button type="button" className="btn" onClick={create} disabled={busy}>{busy ? 'Creating' : 'Create a virtual card'}</button>}
        </div>
      </>
    );
  }

  const frozen = card.status === 'frozen';
  const showing = details?.id === card._id ? details : null;
  const canCreate = !cards.some((c) => c.status === 'active');

  return (
    <>
      <div className="spread">
        <h1>Cards</h1>
        {canCreate && <button type="button" className="btn plain compact" onClick={create} disabled={busy}>Create another card</button>}
      </div>
      {cards.length > 1 && (
        <div className="chips" role="group" aria-label="Your cards">
          {cards.map((c, i) => <button key={c._id} type="button" aria-pressed={c === card} onClick={() => { setIndex(i); setFlipped(false); }}>Ends in {c.maskedNumber.slice(-4)}</button>)}
        </div>
      )}
      <div className="cards-layout">
        <div className="stack">
          <Plastic key={card._id} card={card} details={showing} flipped={flipped} onFlip={() => setFlipped(!flipped)} />
          <p className="soft" aria-live="polite">{showing ? `Hiding the numbers in ${left} seconds` : 'Select the card to turn it over.'}</p>
          <div className="row">
            <button type="button" className="btn" disabled={busy || frozen || !!showing} onClick={() => { setError(''); setAsking(true); }}>Show numbers</button>
            <button type="button" className={frozen ? 'btn plain' : 'btn warn'} disabled={busy} onClick={freeze}>{frozen ? 'Unfreeze card' : 'Freeze card'}</button>
          </div>
        </div>
        <section>
          <h2>Where it can be used</h2>
          <p className="soft" style={{ margin: '0.6rem 0 0.8rem' }}>{frozen ? 'Unfreeze the card to change these.' : 'These choices are saved, but this demo has no shop, so nothing is ever charged to a card.'}</p>
          {SWITCHES.map(([key, label]) => (
            <div className="setting" key={key}>
              <span id={`switch-${key}`}>{label}</span>
              <button type="button" role="switch" className="switch" aria-labelledby={`switch-${key}`} aria-checked={!!card.permissions?.[key]} disabled={frozen} onClick={() => flick(key, !card.permissions[key])} />
            </div>
          ))}
          <div className="setting"><span>Daily limit</span><strong>{money(card.spendingLimit?.daily)}</strong></div>
          <div className="setting"><span>Monthly limit</span><strong>{money(card.spendingLimit?.monthly)}</strong></div>
        </section>
      </div>

      {asking && (
        <Dialog title="Show card numbers" onClose={() => { setAsking(false); setPin(''); }}>
          {user.hasTransferPin ? (
            <form onSubmit={unlock} className="stack">
              <p>They stay on screen for {SHOW_FOR} seconds, and the request is written to the audit log.</p>
              {error && <p className="notice" role="alert">{error}</p>}
              <CodeField label="Transfer PIN" value={pin} onChange={setPin} autoFocus />
              <div className="row">
                <button type="submit" className="btn" disabled={busy || pin.length !== 4}>{busy ? 'Checking' : 'Show numbers'}</button>
                <button type="button" className="btn plain" onClick={() => setAsking(false)}>Cancel</button>
              </div>
            </form>
          ) : <p>You need a transfer PIN first. <Link to="/security">Set one now</Link></p>}
        </Dialog>
      )}
    </>
  );
}
