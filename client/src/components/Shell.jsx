import { Suspense, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, CreditCard, House, LogOut, Shield, ShieldCheck, User } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import Brand from './Brand';
import Loader from './Loader';
import ThemeToggle from './ThemeToggle';

const LINKS = [
  ['/dashboard', 'Account', House],
  ['/transactions', 'Activity', ArrowLeftRight],
  ['/cards', 'Cards', CreditCard],
  ['/security', 'Security', Shield],
  ['/profile', 'Profile', User],
];

export default function Shell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const links = user?.role === 'admin' ? [['/admin', 'Admin', ShieldCheck], ...LINKS.filter(([to]) => to !== '/cards')] : LINKS;

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  const leave = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="app-bar">
        <div className="wrap">
          <Brand to={user?.role === 'admin' ? '/admin' : '/dashboard'} />
          <nav className="app-nav" aria-label="Main">
            {links.map(([to, label, Icon]) => (
              <NavLink key={to} to={to}>
                <Icon size={21} aria-hidden="true" />
                {label}
                {pathname === to && <motion.span layoutId="nav-here" className="here" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
              </NavLink>
            ))}
          </nav>
          <div className="row" style={{ gap: '0.1rem' }}>
            <ThemeToggle />
            <button type="button" className="icon-btn" onClick={leave} aria-label="Log out" title="Log out"><LogOut size={19} /></button>
          </div>
        </div>
      </header>
      <Suspense fallback={<Loader />}>
        <motion.main id="main" key={pathname} className="app-main wrap"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
          <Outlet />
        </motion.main>
      </Suspense>
    </>
  );
}
