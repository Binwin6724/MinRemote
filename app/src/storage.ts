import AsyncStorage from '@react-native-async-storage/async-storage';

export type Computer = { id: string; name: string; host: string; port: number; pin: string; demo?: boolean };
export type Bookmark = { id: string; title: string; url: string };
export type Settings = {
  sensitivity: number; // pointer speed multiplier
  scrollSpeed: number;
  naturalScroll: boolean;
  haptics: boolean;
  keepAwake: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 1.4,
  scrollSpeed: 1,
  naturalScroll: true,
  haptics: true,
  keepAwake: true,
};

export const DEFAULT_BOOKMARKS: Bookmark[] = [
  { id: 'yt', title: 'YouTube', url: 'https://www.youtube.com' },
  { id: 'nf', title: 'Netflix', url: 'https://www.netflix.com' },
  { id: 'fb', title: 'Facebook', url: 'https://www.facebook.com' },
];

async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function write(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or unavailable: settings just won't persist
  }
}

export const store = {
  computers: () => read<Computer[]>('computers', []),
  saveComputers: (c: Computer[]) => write('computers', c),
  bookmarks: () => read<Bookmark[]>('bookmarks', DEFAULT_BOOKMARKS),
  saveBookmarks: (b: Bookmark[]) => write('bookmarks', b),
  settings: async () => ({ ...DEFAULT_SETTINGS, ...(await read<Partial<Settings>>('settings', {})) }),
  saveSettings: (s: Settings) => write('settings', s),
};

export const newId = () => Math.random().toString(36).slice(2, 10);
