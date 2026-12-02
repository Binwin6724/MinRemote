import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ComputersScreen } from './src/screens/ComputersScreen';
import { RemoteScreen, Tab } from './src/screens/RemoteScreen';
import { Computer, DEFAULT_SETTINGS, Settings, store } from './src/storage';
import { C } from './src/theme';
import { setHapticsEnabled } from './src/ui';

/**
 * Web-only demo with sample data, used for README screenshots:
 *   ?demo=list                    computers screen
 *   ?demo&tab=media               remote on a tab (menu, media, apps, browser, fn, power, clipboard, none)
 *   ?demo&tab=none&echo=Hello     trackpad with typed text     &mods=1 shows the modifier row
 */
const DEMO = (() => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  if (!q.has('demo')) return null;
  const tab = q.get('tab');
  return {
    list: q.get('demo') === 'list',
    tab: (tab === 'none' ? null : tab ?? null) as Tab | null,
    echo: q.get('echo') ?? '',
    mods: q.get('mods') === '1',
  };
})();
const DEMO_PCS: Computer[] = [
  { id: 'd1', name: 'My Laptop', host: '192.168.1.20', port: 8765, pin: '000000', demo: true },
  { id: 'd2', name: 'Living room PC', host: '192.168.1.42', port: 8765, pin: '000000', demo: true },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [computers, setComputers] = useState<Computer[]>([]);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [current, setCurrent] = useState<Computer | null>(null);
  const [pendingLink, setPendingLink] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [cs, st] = await Promise.all([store.computers(), store.settings()]);
      setComputers(DEMO ? DEMO_PCS : cs);
      if (DEMO && !DEMO.list) setCurrent(DEMO_PCS[0]);
      setSettingsState(st);
      setHapticsEnabled(st.haptics);
      setReady(true);
      const initial = await Linking.getInitialURL();
      if (initial?.startsWith('minremote://connect')) setPendingLink(initial);
    })();
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (url.startsWith('minremote://connect')) {
        setCurrent(null);
        setPendingLink(url);
      }
    });
    return () => sub.remove();
  }, []);

  const setSettings = useCallback((s: Settings) => {
    setSettingsState(s);
    setHapticsEnabled(s.haptics);
    store.saveSettings(s);
  }, []);

  const onExit = useCallback(() => setCurrent(null), []);
  const onBadPin = useCallback((c: Computer) => {
    Alert.alert('Wrong PIN', `The PIN saved for ${c.name} was rejected. Long-press the computer in the list and choose Edit to enter the PIN shown in the server window.`);
  }, []);
  const clearPendingLink = useCallback(() => setPendingLink(null), []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {!ready ? (
        <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}>
          <ActivityIndicator color={C.accent} />
        </View>
      ) : current ? (
        <RemoteScreen
          key={current.id}
          computer={current}
          settings={settings}
          setSettings={setSettings}
          onExit={onExit}
          onBadPin={onBadPin}
          {...(DEMO ? { initialTab: DEMO.tab, initialEcho: DEMO.echo, initialMods: DEMO.mods } : {})}
        />
      ) : (
        <ComputersScreen
          computers={computers}
          setComputers={setComputers}
          onConnect={setCurrent}
          pendingLink={pendingLink}
          clearPendingLink={clearPendingLink}
        />
      )}
    </SafeAreaProvider>
  );
}
