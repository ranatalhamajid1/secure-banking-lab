import { useEffect, useState } from 'react';
import Receipt from './Receipt';
import { money, sha256 } from '../lib/format';

const BASE = {
  reference: 'SB-2026-4E1B07',
  transactionId: '6a4b1f0c2d9e8b7a6c5d4e3f',
  senderEmail: 'ali@example.com',
  receiverEmail: 'sara@example.com',
  createdAt: '2026-12-01T09:30:00.000Z',
};
const REAL = 250;

const fingerprint = (amount) => sha256(JSON.stringify({
  reference: BASE.reference, transactionId: BASE.transactionId, amount,
  senderEmail: BASE.senderEmail, receiverEmail: BASE.receiverEmail, createdAt: BASE.createdAt,
}));

export default function ReceiptLab() {
  const [amount, setAmount] = useState(REAL);
  const [hash, setHash] = useState(null);
  const [original, setOriginal] = useState(null);

  useEffect(() => { fingerprint(REAL).then(setOriginal); }, []);
  useEffect(() => {
    let current = true;
    fingerprint(amount).then((h) => current && setHash(h));
    return () => { current = false; };
  }, [amount]);

  const altered = amount !== REAL;

  return (
    <div className="lab wrap">
      <div className="lab-controls">
        <h2>Every receipt draws its own pattern</h2>
        <p>The rosette is not decoration. It is drawn from the receipt&rsquo;s SHA-256 fingerprint, the way a banknote carries line work that is hard to copy.</p>
        <p>This one is for {money(REAL)}. Change the amount by a single dollar and see what happens to it.</p>
        <div className="field">
          <label htmlFor="lab-amount">Amount on the receipt: {money(amount)}</label>
          <input id="lab-amount" type="range" min="240" max="260" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        </div>
        <p className="soft lab-note" aria-live="polite">{altered ? 'Same people, same date, different amount. The pattern no longer matches the one that was issued.' : 'This is the receipt as it was issued.'}</p>
      </div>
      <div>
        {hash && (
          <Receipt
            receipt={{ ...BASE, amount, sender: { name: 'Ali' }, receiver: { name: 'Sara' }, status: 'SUCCESS', receiptHash: hash }}
            comparedTo={altered ? original : undefined}
          />
        )}
      </div>
    </div>
  );
}
