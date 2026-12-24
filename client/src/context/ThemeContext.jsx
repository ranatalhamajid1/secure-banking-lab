import { createContext, useCallback, useContext, useState } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext();

const current = () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(current); // set before paint by /theme.js

  // The new theme spreads from the button, like a lamp switched on over a note
  const toggleTheme = useCallback((event) => {
    const next = current() === 'dark' ? 'light' : 'dark';
    const apply = () => {
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('sb-theme', next); } catch { /* storage blocked */ }
      flushSync(() => setTheme(next));
    };

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || still) { apply(); return; }

    const box = event?.currentTarget?.getBoundingClientRect();
    const x = box ? box.left + box.width / 2 : innerWidth / 2;
    const y = box ? box.top + box.height / 2 : 0;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(.3,.7,.2,1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => { /* transition skipped by the browser; the theme is already set */ });
  }, []);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
