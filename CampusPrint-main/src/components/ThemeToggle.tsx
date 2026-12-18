import React, { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'campusprint-theme';

// Every switch on the page reads the same attribute, so they always show the same state.
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};
const isDark = () => document.documentElement.dataset.theme === 'dark';

export const ThemeToggle: React.FC = () => {
  // index.html sets data-theme before React loads, so the page never flashes the wrong colors.
  const dark = useSyncExternalStore(subscribe, isDark);

  const toggle = () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be blocked; the switch still works for this visit.
    }
  };

  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-full bg-light-surface-container-low text-light-primary hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors cursor-pointer"
    >
      <span className="material-symbols-outlined" aria-hidden="true">
        {dark ? 'light_mode' : 'dark_mode'}
      </span>
    </button>
  );
};
