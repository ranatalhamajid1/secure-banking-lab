import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Receipt from './Receipt';
import { day, money } from '../lib/format';

export default function Ledger({ transactions, userEmail, empty }) {
  const [open, setOpen] = useState(null);

  if (!transactions.length) return <p className="soft">{empty}</p>;

  return (
    <ul className="ledger">
      {transactions.map((tx) => {
        const sent = tx.sender?.email === userEmail;
        const other = (sent ? tx.receiver : tx.sender)?.name || 'Closed account';
        const paid = tx.status?.toUpperCase() === 'SUCCESS';
        const isOpen = open === tx._id;
        return (
          <li key={tx._id}>
            <button type="button" className="ledger-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : tx._id)}>
              <span className="who">{sent ? `To ${other}` : `From ${other}`}</span>
              <span className={`sum${!sent && paid ? ' in' : ''}`}>{paid ? (sent ? '−' : '+') : ''}{money(tx.amount)}</span>
              <span className="soft">{day(tx.createdAt)}</span>
              <span className="soft">{paid ? tx.reference : tx.status?.toUpperCase() === 'FAILED' ? 'Failed, no money moved' : 'In progress'}</span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
                  transition={{ type: 'spring', stiffness: 330, damping: 36 }} style={{ overflow: 'hidden' }}>
                  <div className="ledger-open"><Receipt receipt={tx} printable /></div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
