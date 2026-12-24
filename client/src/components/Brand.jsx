import { Link } from 'react-router-dom';

export const Rosette = () => (
  <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    {[0, 30, 60, 90, 120, 150].map((turn) => (
      <ellipse key={turn} cx="16" cy="16" rx="14.5" ry="5.4" transform={`rotate(${turn} 16 16)`} />
    ))}
  </svg>
);

export default function Brand({ to = '/' }) {
  return <Link to={to} className="brand"><Rosette /><span>SecureBank</span></Link>;
}
