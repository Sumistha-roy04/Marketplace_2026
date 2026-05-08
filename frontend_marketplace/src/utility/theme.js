// Utility helpers in theme keep repeated client logic lightweight and reusable.
const THEME_KEY = 'darkMode';

// Check if dark mode is enabled in localStorage
export function isDarkModeEnabled() {
  return localStorage.getItem(THEME_KEY) === 'true';
}

// Apply dark mode class to DOM
export function applyTheme(isDarkMode) {
  document.documentElement.classList.toggle('dark', isDarkMode);
  document.body.classList.toggle('dark', isDarkMode);
}

// Toggle dark mode and persist setting
export function setDarkMode(isDarkMode) {
  localStorage.setItem(THEME_KEY, String(isDarkMode));
  applyTheme(isDarkMode);
  window.dispatchEvent(new CustomEvent('themechange', { detail: { darkMode: isDarkMode } }));
}

