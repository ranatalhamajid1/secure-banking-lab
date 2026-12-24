import { Link } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function ProfilePage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const rows = [
    ['Name', user.name],
    ['Email address', user.email],
    ['Account type', user.role === 'admin' ? 'Admin' : 'Personal'],
  ];
  return (
    <>
      <h1>Profile</h1>
      <div style={{ maxWidth: 620 }}>
        {rows.map(([label, value]) => (
          <div className="setting" key={label}><span className="soft">{label}</span><strong style={{ overflowWrap: 'anywhere', textAlign: 'right' }}>{value}</strong></div>
        ))}
        <div className="setting">
          <span className="soft">Theme</span>
          <span className="row" style={{ gap: '0.25rem' }}><strong>{theme === 'dark' ? 'UV lamp' : 'Daylight'}</strong><ThemeToggle /></span>
        </div>
        <div className="setting"><span className="soft">PIN, two-step login and devices</span><Link to="/security">Open security</Link></div>
      </div>
    </>
  );
}
