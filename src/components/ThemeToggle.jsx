import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  const dark = theme === 'dark';

  return (
    <button
      className="themeToggle"
      onClick={toggleTheme}
      type="button"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
    >
      <span className={`themeToggleTrack ${dark ? 'dark' : ''}`}>
        <span className="themeToggleThumb">{dark ? <Moon size={15} /> : <Sun size={15} />}</span>
      </span>
    </button>
  );
}
