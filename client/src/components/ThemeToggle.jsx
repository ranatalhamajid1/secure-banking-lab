import { Flashlight, FlashlightOff } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  return (
    <button type="button" className="icon-btn" onClick={toggleTheme}
      aria-label={dark ? 'Switch to the light theme' : 'Switch to the dark theme'}
      title={dark ? 'Daylight' : 'UV lamp'}>
      {dark ? <FlashlightOff size={19} /> : <Flashlight size={19} />}
    </button>
  );
}
