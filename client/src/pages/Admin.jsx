import { useState } from 'react';
import { useAdmin } from '../context/AdminContext';
import { dayTime, day, money } from '../lib/format';

const ACTIONS = {
  LOGIN_SUCCESS: 'Logged in', LOGIN_FAILED: 'Wrong password', LOGOUT: 'Logged out',
  TRANSFER_SUCCESS: 'Sent money', PIN_SET: 'Set a PIN', PIN_CHANGED: 'Changed the PIN',
  VIRTUAL_CARD_CREATED: 'Created a card', CARD_FROZEN: 'Froze a card', CARD_UNFROZEN: 'Unfroze a card',
  CARD_PERMISSIONS_UPDATED: 'Changed card settings', CVV_REVEALED: 'Revealed card numbers', CARD_DELETED_CORRUPT: 'Unreadable card removed',
};
const actionName = (a) => ACTIONS[a] || a.toLowerCase().replaceAll('_', ' ');
const statusName = (s = '') => ({ SUCCESS: 'Paid', FAILED: 'Failed', PROCESSING: 'In progress', REFUNDED: 'Refunded' }[s.toUpperCase()] || s);

const VIEWS = {
  audit: {
    label: 'Audit log', rows: 'auditLogs', pages: 'auditLogsPagination', load: 'loadAuditLogsPage',
    columns: [['What happened', (l) => actionName(l.action)], ['Email address', (l) => l.user?.email || 'Deleted account'], ['Address', (l) => l.ipAddress], ['When', (l) => dayTime(l.createdAt)]],
  },
  users: {
    label: 'Accounts', rows: 'users', pages: 'usersPagination', load: 'loadUsersPage',
    columns: [['Name', (u) => u.name], ['Email address', (u) => u.email], ['Role', (u) => (u.role === 'admin' ? 'Admin' : 'Customer')], ['Two-step login', (u) => (u.twoFactorEnabled ? 'On' : 'Off')], ['Balance', (u) => money(u.accountBalance), 'num']],
  },
  transactions: {
    label: 'Transfers', rows: 'transactions', pages: 'transactionsPagination', load: 'loadTransactionsPage',
    columns: [['Reference', (t) => t.reference], ['From', (t) => t.sender?.name || 'Deleted account'], ['To', (t) => t.receiver?.name || 'Deleted account'], ['Status', (t) => statusName(t.status)], ['When', (t) => dayTime(t.createdAt)], ['Amount', (t) => money(t.amount), 'num']],
  },
  cards: {
    label: 'Cards', rows: 'cards', pages: 'cardsPagination', load: 'loadCardsPage',
    columns: [['Holder', (c) => c.cardHolderName], ['Number', (c) => c.maskedNumber.replaceAll('*', '•')], ['Status', (c) => (c.status === 'frozen' ? 'Frozen' : c.status === 'active' ? 'Active' : 'Cancelled')], ['Created', (c) => day(c.createdAt)]],
  },
};

const download = (view, rows) => {
  // A leading =, +, - or @ would run as a formula in a spreadsheet
  const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`;
  const lines = [view.columns.map(([h]) => cell(h)), ...rows.map((r) => view.columns.map(([, get]) => cell(get(r))))];
  const url = URL.createObjectURL(new Blob([lines.map((l) => l.join(',')).join('\r\n')], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: `${view.rows}.csv` }).click();
  URL.revokeObjectURL(url);
};

export default function Admin() {
  const admin = useAdmin();
  const { adminData: data, adminLoading, adminLastUpdated, refreshAdmin } = admin;
  const [tab, setTab] = useState('audit');
  const view = VIEWS[tab];
  const rows = data[view.rows];
  const pages = data[view.pages];
  const failed = data.auditLogs.filter((l) => l.action === 'LOGIN_FAILED').length;

  const tallies = [
    ['Accounts', data.usersPagination?.total ?? 0],
    ['Transfers', data.transactionsPagination?.total ?? 0],
    ['Cards', data.cardsPagination?.total ?? 0],
    [`Wrong passwords in the last ${data.auditLogs.length} log entries`, failed],
  ];

  return (
    <>
      <div className="spread">
        <h1>Admin</h1>
        <button type="button" className="btn plain compact" onClick={refreshAdmin} disabled={adminLoading}>{adminLoading ? 'Loading' : 'Refresh'}</button>
      </div>
      <dl className="tallies">
        {tallies.map(([label, n]) => <div key={label} style={{ display: 'flex', flexDirection: 'column-reverse', justifyContent: 'flex-end' }}><dt>{label}</dt><dd>{n.toLocaleString('en-US')}</dd></div>)}
      </dl>
      <section className="stack">
        <div className="spread" style={{ alignItems: 'center' }}>
          <div className="chips" role="group" aria-label="Records">
            {Object.entries(VIEWS).map(([key, v]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{v.label}</button>)}
          </div>
          {rows.length > 0 && <button type="button" className="link-btn" onClick={() => download(view, rows)}>Download this page as CSV</button>}
        </div>
        {rows.length === 0 ? <p className="soft">{adminLoading ? 'Loading' : 'No records yet.'}</p> : (
          <div className="table-wrap" tabIndex={0} role="region" aria-label={view.label}>
            <table>
              <thead><tr>{view.columns.map(([h, , cls]) => <th key={h} className={cls}>{h}</th>)}</tr></thead>
              <tbody>{rows.map((r) => <tr key={r._id}>{view.columns.map(([h, get, cls]) => <td key={h} className={cls}>{get(r)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        )}
        {pages?.pages > 0 && (
          <div className="row">
            <button type="button" className="btn plain compact" disabled={pages.page <= 1} onClick={() => admin[view.load](pages.page - 1)}>Previous</button>
            <span>Page {pages.page} of {pages.pages}</span>
            <button type="button" className="btn plain compact" disabled={pages.page >= pages.pages} onClick={() => admin[view.load](pages.page + 1)}>Next</button>
          </div>
        )}
        {adminLastUpdated && <p className="soft small">Loaded {dayTime(adminLastUpdated)}</p>}
      </section>
    </>
  );
}
