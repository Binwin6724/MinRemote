import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ComputersScreen } from './src/screens/ComputersScreen';
import { RemoteScreen } from './src/screens/RemoteScreen';
import { Computer, DEFAULT_SETTINGS, Settings, store } from './src/storage';
import { C } from './src/theme';
import { setHapticsEnabled } from './src/ui';

export default function App() {
  const [ready, setReady] = useState(false);
  const [computers, setComputers] = useState<Computer[]>([]);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [current, setCurrent] = useState<Computer | null>(null);
  const [pendingLink, setPendingLink] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [cs, st] = await Promise.all([store.computers(), store.settings()]);
      setComputers(cs);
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
        <RemoteScreen key={current.id} computer={current} settings={settings} setSettings={setSettings} onExit={onExit} onBadPin={onBadPin} />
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
