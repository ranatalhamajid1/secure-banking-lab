import { useMemo, useState } from 'react';
import Ledger from '../components/Ledger';
import { useAuth } from '../context/AuthContext';
import { useTransaction } from '../context/TransactionContext';

const FILTERS = {
  all: ['All', () => true],
  received: ['Received', (tx, me) => tx.receiver?.email === me],
  sent: ['Sent', (tx, me) => tx.sender?.email === me],
  failed: ['Failed', (tx) => tx.status?.toUpperCase() === 'FAILED'],
};

export default function Transactions() {
  const { user } = useAuth();
  const { transactions, transactionsLoading, refreshTransactions } = useTransaction();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const found = useMemo(() => {
    const term = search.trim().toLowerCase();
    return transactions.filter((tx) => FILTERS[filter][1](tx, user.email) && (!term || [
      tx.sender?.name, tx.sender?.email, tx.receiver?.name, tx.receiver?.email, tx.reference, String(tx.amount),
    ].some((v) => v?.toLowerCase().includes(term))));
  }, [transactions, search, filter, user.email]);

  return (
    <>
      <div className="spread">
        <h1>Activity</h1>
        <button type="button" className="btn plain compact" onClick={refreshTransactions} disabled={transactionsLoading}>{transactionsLoading ? 'Checking' : 'Check for new'}</button>
      </div>
      <div className="stack">
        <div className="field" style={{ maxWidth: 520 }}>
          <label htmlFor="search">Search by name, email, amount or reference</label>
          <input id="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="chips" role="group" aria-label="Show">
          {Object.entries(FILTERS).map(([key, [label]]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
          ))}
        </div>
      </div>
      <div style={{ maxWidth: 820 }}>
        <Ledger transactions={found} userEmail={user.email}
          empty={transactionsLoading ? 'Loading your transfers' : transactions.length ? 'No transfer matches. Clear the search or pick another filter.' : 'Nothing here yet. Your first transfer will show up on this page.'} />
      </div>
    </>
  );
}
