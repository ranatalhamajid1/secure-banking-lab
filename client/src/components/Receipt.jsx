import { useRef } from 'react';
import { Printer } from 'lucide-react';
import Guilloche from './Guilloche';
import { dayTime, money } from '../lib/format';

/** `changed` marks the characters of the fingerprint that differ from another one. */
const Fingerprint = ({ hash, changed }) => (
  <code>
    {changed
      ? [...hash].map((c, i) => (changed[i] !== c ? <mark key={i}>{c}</mark> : c))
      : hash}
  </code>
);

export default function Receipt({ receipt, printable = false, comparedTo, children }) {
  const box = useRef(null);

  const print = () => {
    box.current.classList.add('to-print');
    document.body.classList.add('printing-receipt');
    window.addEventListener('afterprint', () => {
      box.current?.classList.remove('to-print');
      document.body.classList.remove('printing-receipt');
    }, { once: true });
    window.print();
  };

  return (
    <>
      <article className="receipt" ref={box}>
        <div className="receipt-top">
          <div>
            <h3>Receipt</h3>
            <strong>{money(receipt.amount)}</strong>
            <span className="serial">{receipt.reference}</span>
          </div>
          {receipt.receiptHash && <Guilloche seed={receipt.receiptHash} weight={0.6} size={0.5} />}
        </div>
        <dl>
          <dt>From</dt><dd>{receipt.sender?.name}</dd>
          <dt>To</dt><dd>{receipt.receiver?.name}</dd>
          <dt>Date</dt><dd>{dayTime(receipt.createdAt)}</dd>
          <dt>Status</dt><dd>{receipt.status === 'SUCCESS' ? 'Paid' : receipt.status === 'FAILED' ? 'Failed, no money moved' : 'In progress'}</dd>
          {receipt.senderBalanceAfter !== undefined && (<><dt>Balance after</dt><dd>{money(receipt.senderBalanceAfter)}</dd></>)}
        </dl>
        {receipt.receiptHash && (
          <p className="print">SHA-256 fingerprint<Fingerprint hash={receipt.receiptHash} changed={comparedTo} /></p>
        )}
      </article>
      {(printable || children) && (
        <div className="row" style={{ marginTop: '1rem' }}>
          {children}
          {printable && <button type="button" className="btn plain" onClick={print}><Printer size={18} /> Print receipt</button>}
        </div>
      )}
    </>
  );
}
