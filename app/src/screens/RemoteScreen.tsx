import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppsPanel,
  BrowserPanel,
  ClipboardPanel,
  FnPanel,
  MediaPanel,
  MenuPanel,
  ModifierBar,
  PowerPanel,
} from '../components/Panels';
import { Trackpad } from '../components/Trackpad';
import { Connection, Status } from '../connection';
import type { Computer, Settings } from '../storage';
import { C } from '../theme';
import { tick } from '../ui';

export type Tab = 'menu' | 'media' | 'apps' | 'browser' | 'keyboard' | 'fn' | 'mods' | 'power' | 'clipboard';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
const TABS: { id: Tab; icon: IconName; label: string }[] = [
  { id: 'menu', label: 'Settings', icon: 'menu' },
  { id: 'media', label: 'Media', icon: 'play-circle-outline' },
  { id: 'apps', label: 'Apps', icon: 'application-outline' },
  { id: 'browser', label: 'Browser', icon: 'web' },
  { id: 'keyboard', label: 'Keyboard', icon: 'keyboard-outline' },
  { id: 'fn', label: 'Function keys', icon: 'alpha-f-box-outline' },
  { id: 'mods', label: 'Modifier keys', icon: 'apple-keyboard-control' },
  { id: 'power', label: 'Power', icon: 'power' },
  { id: 'clipboard', label: 'Clipboard', icon: 'clipboard-arrow-down-outline' },
];

// Seed text kept in the hidden input so Backspace always produces a change event.
const SEED = '​​';

type Props = {
  computer: Computer;
  settings: Settings;
  setSettings: (s: Settings) => void;
  onExit: () => void;
  onBadPin: (c: Computer) => void;
  /** Demo/screenshot mode: open on this tab, with this text echoed and the modifier row shown. */
  initialTab?: Tab | null;
  initialEcho?: string;
  initialMods?: boolean;
};

function KeepAwake() {
  useKeepAwake();
  return null;
}

export function RemoteScreen({ computer, settings, setSettings, onExit, onBadPin, initialTab, initialEcho = '', initialMods = false }: Props) {
  const [conn] = useState(() => new Connection(computer));
  const [status, setStatus] = useState<Status>(conn.status);
  const [active, setActive] = useState<{ app: string; icon?: string }>({ app: '' });
  const [tab, setTab] = useState<Tab | null>(initialTab === undefined ? 'keyboard' : initialTab);
  const [showMods, setShowMods] = useState(initialMods);
  const [latched, setLatched] = useState<string[]>([]);
  const latchedRef = useRef<string[]>([]);
  latchedRef.current = latched;
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [inputVal, setInputVal] = useState(SEED);
  // What was typed, echoed on the trackpad. Enter starts a fresh line.
  const [echo, setEcho] = useState(initialEcho);
  const pushEcho = (fn: (cur: string) => string) => setEcho((cur) => fn(cur).slice(-80));

  useEffect(() => {
    const offS = conn.onStatus((s) => {
      setStatus(s);
      if (s === 'bad_pin') onBadPin(computer);
    });
    const offM = conn.onMessage((m) => {
      if (m.t === 'active') setActive({ app: m.app || m.title || '', icon: m.icon });
    });
    return () => {
      offS();
      offM();
      conn.close();
    };
  }, [conn, computer, onBadPin]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onExit();
      return true;
    });
    return () => sub.remove();
  }, [onExit]);

  // Show / hide the phone keyboard together with the keyboard tab.
  useEffect(() => {
    if (tab === 'keyboard' && status === 'connected') {
      const t = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(t);
    }
    inputRef.current?.blur();
  }, [tab, status]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      setTab((t) => (t === 'keyboard' ? null : t));
    });
    return () => sub.remove();
  }, []);

  /** Returns the latched modifiers and releases them (one-shot, like a phone's shift key). */
  const takeMods = useCallback(() => {
    const m = latchedRef.current;
    if (m.length) setLatched([]);
    return m;
  }, []);

  const toggleMod = (k: string) => setLatched((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]));

  const onChangeText = (text: string) => {
    if (text.length < SEED.length) {
      // deleted part of the seed → Backspace
      const n = SEED.length - text.length;
      for (let i = 0; i < n; i++) conn.key('backspace', takeMods());
      pushEcho((cur) => Array.from(cur).slice(0, -n).join('')); // Array.from keeps emoji whole
    } else {
      const typed = text.replace(/​/g, '');
      if (typed) {
        const mods = takeMods().filter((m) => m !== 'shift' || typed.length > 1);
        if (mods.length && typed.length === 1 && /^[a-z0-9]$/i.test(typed)) {
          conn.key(typed.toLowerCase(), mods); // e.g. Ctrl latched + "c" → Ctrl+C
          const label = mods.map((m) => (m === 'win' ? 'Win' : m[0].toUpperCase() + m.slice(1))).join('+');
          setEcho(`${label}+${typed.toUpperCase()}`);
        } else {
          conn.send({ t: 'text', s: typed });
          pushEcho((cur) => cur + typed);
        }
      }
    }
    setInputVal(SEED);
  };

  const selectTab = (t: Tab) => {
    tick();
    if (t === 'mods') {
      setShowMods((v) => !v);
      return;
    }
    setTab((cur) => (cur === t ? null : t));
  };

  const panel = () => {
    switch (tab) {
      case 'menu':
        return <MenuPanel settings={settings} setSettings={setSettings} onDisconnect={onExit} host={`${computer.host}:${computer.port}`} />;
      case 'media':
        return <MediaPanel conn={conn} />;
      case 'apps':
        return <AppsPanel conn={conn} />;
      case 'browser':
        return <BrowserPanel conn={conn} />;
      case 'fn':
        return <FnPanel conn={conn} takeMods={takeMods} />;
      case 'power':
        return <PowerPanel conn={conn} />;
      case 'clipboard':
        return <ClipboardPanel conn={conn} />;
      default:
        return null;
    }
  };

  const panelHeight = tab === 'fn' ? 330 : tab === 'apps' || tab === 'menu' ? 340 : tab === 'clipboard' ? 220 : 300;
  const hasPanel = !!tab && tab !== 'keyboard';

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      {settings.keepAwake ? <KeepAwake /> : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={s.header} onPress={onExit} accessibilityLabel="Switch computer">
          <MaterialCommunityIcons name="monitor-dashboard" size={22} color={C.textDim} />
          <Text style={[s.headerText, { marginLeft: 8 }]} numberOfLines={1}>
            {conn.serverName || computer.name}
            {active.app ? ' · ' : ''}
          </Text>
          {active.icon ? <Image source={{ uri: `data:image/png;base64,${active.icon}` }} style={s.headerIcon} /> : null}
          <Text style={[s.headerText, { flexShrink: 1 }]} numberOfLines={1}>
            {active.app}
          </Text>
          <View style={{ flex: 1 }} />
          <Ionicons name="chevron-forward" size={22} color={C.textDim} />
        </Pressable>

        <View style={{ flex: 1 }}>
          <Trackpad conn={conn} settings={settings} takeMods={takeMods} echo={echo} holdEcho={!!initialEcho && echo === initialEcho} />
          {status !== 'connected' ? (
            <View style={s.overlay}>
              {status === 'bad_pin' ? (
                <Text style={s.overlayText}>Wrong PIN. Check the PIN in the server window.</Text>
              ) : (
                <>
                  <ActivityIndicator color={C.accent} size="large" />
                  <Text style={s.overlayText}>
                    {status === 'connecting' ? 'Connecting' : 'Reconnecting'} to {computer.name}…
                  </Text>
                  <Text style={s.overlaySub}>
                    Make sure the MinRemote server is running on {computer.host} and you are on the same Wi-Fi.
                  </Text>
                </>
              )}
              <Pressable style={s.overlayBtn} onPress={onExit}>
                <Text style={{ color: C.text }}>Choose another computer</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={s.tabBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always">
            {TABS.map((t) => {
              const on = t.id === 'mods' ? showMods : tab === t.id;
              return (
                <Pressable key={t.id} style={s.tab} onPress={() => selectTab(t.id)} accessibilityLabel={t.label}>
                  <MaterialCommunityIcons name={t.icon} size={30} color={on ? C.accent : C.textDim} />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {showMods ? <ModifierBar conn={conn} latched={latched} toggle={toggleMod} /> : null}
        {hasPanel ? <View style={[s.panel, { height: panelHeight }]}>{panel()}</View> : null}

        <TextInput
          ref={inputRef}
          style={s.hiddenInput}
          value={inputVal}
          selection={{ start: SEED.length, end: SEED.length }}
          onChangeText={onChangeText}
          // 'visible-password' turns off Android word prediction, so each key arrives immediately
          keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
          onSubmitEditing={() => {
            conn.key('enter', takeMods());
            setEcho('');
          }}
          submitBehavior="submit"
          autoCorrect={false}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="off"
          keyboardAppearance="dark"
          returnKeyType="default"
          caretHidden
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 6,
    marginBottom: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  headerText: { color: C.textDim, fontSize: 17 },
  headerIcon: { width: 22, height: 22, marginRight: 6, borderRadius: 4 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(22,24,27,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  overlayText: { color: C.text, fontSize: 17, marginTop: 14, textAlign: 'center' },
  overlaySub: { color: C.textDim, fontSize: 14, marginTop: 8, textAlign: 'center', lineHeight: 20 },
  overlayBtn: { marginTop: 22, backgroundColor: C.key, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10 },
  tabBar: { backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: '#000' },
  tab: { paddingHorizontal: 18, paddingVertical: 12 },
  panel: { backgroundColor: C.surface },
  hiddenInput: { position: 'absolute', width: 1, height: 1, opacity: 0, bottom: 0, left: -10 },
});
