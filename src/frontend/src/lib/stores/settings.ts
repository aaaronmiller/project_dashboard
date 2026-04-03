// Settings store using localStorage persistence

const SETTINGS_KEY = 'project-monitor-settings';

interface Settings {
  lastPath: string;
}

const DEFAULT_SETTINGS: Settings = {
  lastPath: '/home/cheta/code'
};

export function getSettings(): Settings {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(SETTINGS_KEY);
      if (stored) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
      }
    }
  } catch (error) {
    console.warn('Failed to load settings from localStorage:', error);
  }
  return DEFAULT_SETTINGS;
}

export function saveSettings(settings: Partial<Settings>): void {
  try {
    if (typeof localStorage !== 'undefined') {
      const current = getSettings();
      const merged = { ...current, ...settings };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    }
  } catch (error) {
    console.warn('Failed to save settings to localStorage:', error);
  }
}
