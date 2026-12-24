import { Link } from 'react-router-dom';
import Brand from './Brand';
import ThemeToggle from './ThemeToggle';

export default function PublicHeader({ children }) {
  return (
    <header className="public-head">
      <Brand />
      <nav aria-label="Main">
        {children}
        <ThemeToggle />
        <Link to="/login">Log in</Link>
        <Link to="/register" className="btn compact"><span>Open<span className="long"> an</span> account</span></Link>
      </nav>
    </header>
  );
}
