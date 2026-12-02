import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { Connection } from '../connection';
import { Bookmark, newId, Settings, store } from '../storage';
import { C, R } from '../theme';
import { Key, Row, tick } from '../ui';

const ic = (name: React.ComponentProps<typeof Ionicons>['name'], size = 26, color = C.text) => (
  <Ionicons name={name} size={size} color={color} />
);
const mc = (name: React.ComponentProps<typeof MaterialCommunityIcons>['name'], size = 26, color = C.text) => (
  <MaterialCommunityIcons name={name} size={size} color={color} />
);

// ------------------------------------------------------------------ media
export function MediaPanel({ conn }: { conn: Connection }) {
  const media = (a: string) => () => conn.send({ t: 'media', a });
  const RoundBtn = ({ icon, onPress, label }: { icon: React.ReactNode; onPress: () => void; label: string }) => (
    <Pressable
      accessibilityLabel={label}
      onPressIn={() => tick()}
      onPress={onPress}
      style={({ pressed }) => [p.round, pressed && { backgroundColor: C.keyPressed }]}
    >
      {icon}
    </Pressable>
  );
  const Seg = ({ icon, onPress, style, label }: { icon: React.ReactNode; onPress: () => void; style: object; label: string }) => (
    <Pressable accessibilityLabel={label} onPressIn={() => tick()} onPress={onPress} style={[p.seg, style]}>
      {icon}
    </Pressable>
  );
  return (
    <View style={p.mediaWrap}>
      <View style={p.wheel}>
        <Seg label="Volume up" icon={ic('add', 34)} onPress={media('vol_up')} style={{ top: 6, alignSelf: 'center' }} />
        <Seg label="Volume down" icon={ic('remove', 34)} onPress={media('vol_down')} style={{ bottom: 6, alignSelf: 'center' }} />
        <Seg label="Previous" icon={ic('play-back', 28)} onPress={media('prev')} style={{ left: 6, top: '38%' }} />
        <Seg label="Next" icon={ic('play-forward', 28)} onPress={media('next')} style={{ right: 6, top: '38%' }} />
        <Pressable
          accessibilityLabel="Play or pause"
          onPressIn={() => tick()}
          onPress={media('play_pause')}
          style={({ pressed }) => [p.center, pressed && { backgroundColor: C.keyPressed }]}
        >
          {mc('play-pause', 40)}
        </Pressable>
      </View>
      <View style={{ justifyContent: 'space-around', marginLeft: 18 }}>
        <RoundBtn label="Mute" icon={ic('volume-mute', 26)} onPress={media('mute')} />
        <RoundBtn label="Stop" icon={ic('stop', 24)} onPress={media('stop')} />
        <RoundBtn
          label="Close active window"
          icon={ic('close', 30, C.danger)}
          onPress={() =>
            Alert.alert('Close the active window?', 'Sends Alt+F4 to the computer.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Close', style: 'destructive', onPress: () => conn.key('f4', ['alt']) },
            ])
          }
        />
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ apps / task switcher
type App = { id: number; title: string; app: string; exe: string };

// Stable colour per app for windows whose icon couldn't be read.
const TILE_COLORS = ['#3d8bfd', '#8cc63f', '#e5534b', '#f0a030', '#9b6cf0', '#1fb5a8', '#e05aa0', '#5f7d95'];
const tileColor = (name: string) =>
  TILE_COLORS[Array.from(name).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % TILE_COLORS.length];

export function AppsPanel({ conn }: { conn: Connection }) {
  const [apps, setApps] = useState<App[] | null>(null);
  const [icons, setIcons] = useState<Record<string, string>>({});
  useEffect(() => {
    const off = conn.onMessage((m) => {
      if (m.t === 'apps') setApps(m.list);
      if (m.t === 'icons') setIcons((prev) => ({ ...prev, ...m.icons }));
    });
    conn.send({ t: 'apps' });
    const timer = setInterval(() => conn.send({ t: 'apps' }), 4000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [conn]);

  if (!apps) return <ActivityIndicator color={C.accent} style={{ marginTop: 30 }} />;
  if (!apps.length) return <Text style={p.empty}>No open windows (app list is available on Windows).</Text>;
  return (
    <ScrollView contentContainerStyle={p.appsGrid}>
      {apps.map((a) => (
        <Pressable
          key={a.id}
          style={({ pressed }) => [p.appTile, pressed && { opacity: 0.6 }]}
          onPressIn={() => tick()}
          onPress={() => conn.send({ t: 'focus', id: a.id })}
          onLongPress={() =>
            Alert.alert(a.app || 'Window', a.title, [
              { text: 'Switch to', onPress: () => conn.send({ t: 'focus', id: a.id }) },
              {
                text: 'Close window',
                style: 'destructive',
                onPress: () => {
                  conn.send({ t: 'close_win', id: a.id });
                  setTimeout(() => conn.send({ t: 'apps' }), 600);
                },
              },
              { text: 'Cancel', style: 'cancel' },
            ])
          }
        >
          {icons[a.exe] ? (
            <Image source={{ uri: `data:image/png;base64,${icons[a.exe]}` }} style={p.appIcon} />
          ) : (
            <View style={[p.appIcon, p.appIconFallback, { backgroundColor: tileColor(a.app || a.title) }]}>
              <Text style={{ color: C.text, fontSize: 20, fontWeight: '700' }}>{(a.app || a.title).slice(0, 1).toUpperCase()}</Text>
            </View>
          )}
          <Text style={p.appName} numberOfLines={1}>
            {a.app || a.title}
          </Text>
          <Text style={p.appTitle} numberOfLines={1}>
            {a.title}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ browser
export function BrowserPanel({ conn }: { conn: Connection }) {
  const [marks, setMarks] = useState<Bookmark[]>([]);
  const [editing, setEditing] = useState<Bookmark | null>(null);
  const [editMode, setEditMode] = useState(false);
  useEffect(() => {
    store.bookmarks().then(setMarks);
  }, []);
  const saveMarks = (b: Bookmark[]) => {
    setMarks(b);
    store.saveBookmarks(b);
  };
  const k = (key: string, mods: string[] = []) => () => conn.key(key, mods);
  const B = ({ icon, onPress, label }: { icon: React.ReactNode; onPress: () => void; label: string }) => (
    <Pressable
      accessibilityLabel={label}
      onPressIn={() => tick()}
      onPress={onPress}
      style={({ pressed }) => [p.browserBtn, pressed && { backgroundColor: C.key }]}
    >
      {icon}
    </Pressable>
  );

  const commitEdit = () => {
    if (!editing) return;
    let url = editing.url.trim();
    if (!url) return setEditing(null);
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    const title = editing.title.trim() || url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
    const item = { ...editing, url, title };
    saveMarks(marks.some((m) => m.id === item.id) ? marks.map((m) => (m.id === item.id ? item : m)) : [...marks, item]);
    setEditing(null);
  };

  return (
    <ScrollView contentContainerStyle={{ paddingVertical: 10 }}>
      <Row style={p.browserRow}>
        <B label="Back" icon={ic('arrow-back', 30)} onPress={k('left', ['alt'])} />
        <B label="Forward" icon={ic('arrow-forward', 30)} onPress={k('right', ['alt'])} />
        <B label="New tab" icon={mc('tab-plus', 30)} onPress={k('t', ['ctrl'])} />
        <B label="Full screen" icon={mc('fullscreen', 32)} onPress={k('f11')} />
        <B label="Close tab" icon={mc('tab-remove', 30)} onPress={k('w', ['ctrl'])} />
      </Row>
      <Row style={p.browserRow}>
        <B label="Zoom out" icon={ic('remove-circle-outline', 30)} onPress={k('minus', ['ctrl'])} />
        <B label="Zoom in" icon={ic('add-circle-outline', 30)} onPress={k('equals', ['ctrl'])} />
        <B label="Reload" icon={ic('refresh', 30)} onPress={k('f5')} />
        <B label="Home" icon={ic('home-outline', 30)} onPress={k('home', ['alt'])} />
        <B label="New window" icon={mc('window-maximize', 30)} onPress={k('n', ['ctrl'])} />
      </Row>
      <View style={p.chips}>
        {marks.map((m) => (
          <Pressable
            key={m.id}
            style={({ pressed }) => [p.chip, pressed && { opacity: 0.6 }, editMode && { borderColor: C.accent, borderWidth: 1 }]}
            onPressIn={() => tick()}
            onPress={() => (editMode ? setEditing({ ...m }) : conn.send({ t: 'open', url: m.url }))}
            onLongPress={() => setEditing({ ...m })}
          >
            {editMode ? ic('create-outline', 16, C.accent) : ic('bookmark', 16, C.textDim)}
            <Text style={p.chipText}>{m.title}</Text>
          </Pressable>
        ))}
        {editMode ? (
          <Pressable style={[p.chip, { borderStyle: 'dashed', borderWidth: 1, borderColor: C.textDim }]} onPress={() => setEditing({ id: newId(), title: '', url: '' })}>
            {ic('add', 18, C.text)}
            <Text style={p.chipText}>Add</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable style={[p.editFab, editMode && { backgroundColor: C.accent }]} onPress={() => setEditMode(!editMode)} accessibilityLabel="Edit bookmarks">
        {ic(editMode ? 'checkmark' : 'pencil', 20, editMode ? '#111' : C.text)}
      </Pressable>

      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <View style={p.modalBg}>
          <View style={p.modal}>
            <Text style={p.modalTitle}>Bookmark</Text>
            <TextInput style={p.input} placeholder="Title" placeholderTextColor="#666" value={editing?.title} onChangeText={(title) => editing && setEditing({ ...editing, title })} />
            <TextInput
              style={p.input}
              placeholder="https://example.com"
              placeholderTextColor="#666"
              autoCapitalize="none"
              keyboardType="url"
              value={editing?.url}
              onChangeText={(url) => editing && setEditing({ ...editing, url })}
            />
            <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
              {editing && marks.some((m) => m.id === editing.id) ? (
                <Pressable
                  style={{ padding: 12 }}
                  onPress={() => {
                    saveMarks(marks.filter((m) => m.id !== editing.id));
                    setEditing(null);
                  }}
                >
                  <Text style={{ color: C.danger, fontSize: 16 }}>Delete</Text>
                </Pressable>
              ) : (
                <View />
              )}
              <Row>
                <Pressable style={{ padding: 12 }} onPress={() => setEditing(null)}>
                  <Text style={{ color: C.textDim, fontSize: 16 }}>Cancel</Text>
                </Pressable>
                <Pressable style={p.primary} onPress={commitEdit}>
                  <Text style={{ color: '#111', fontWeight: '600', fontSize: 16 }}>Save</Text>
                </Pressable>
              </Row>
            </Row>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

// ------------------------------------------------------------------ modifiers bar
export const MODS = [
  { k: 'shift', label: 'Shift' },
  { k: 'ctrl', label: 'Ctrl' },
  { k: 'win', label: '' },
  { k: 'alt', label: 'Alt' },
];

export function ModifierBar({ conn, latched, toggle }: { conn: Connection; latched: string[]; toggle: (k: string) => void }) {
  return (
    <Row style={{ paddingHorizontal: 6, paddingTop: 6 }}>
      {MODS.map((m) => (
        <Key
          key={m.k}
          label={m.label}
          icon={m.k === 'win' ? mc('microsoft-windows', 24, latched.includes('win') ? C.accent : C.text) : undefined}
          active={latched.includes(m.k)}
          onPress={() => toggle(m.k)}
          onLongPress={() => conn.key(m.k)} // long-press Win alone opens the Start menu
          textStyle={{ fontSize: 17 }}
        />
      ))}
      <Key icon={mc('view-dashboard-variant-outline', 24)} onPress={() => conn.key('tab', ['win'])} />
      <Key icon={mc('monitor-dashboard', 24)} onPress={() => conn.key('d', ['win'])} />
      <Key icon={mc('window-minimize', 24)} onPress={() => conn.key('down', ['win'])} />
    </Row>
  );
}

// ------------------------------------------------------------------ Fn / numpad
export function FnPanel({ conn, takeMods }: { conn: Connection; takeMods: () => string[] }) {
  const [num, setNum] = useState(false);
  const press = (k: string) => () => conn.key(k, takeMods());
  // [fn key, num key, numpad label]
  const dual = (fn: string, nk: string, nlabel: string, flex = 1) => (
    <Key
      flex={flex}
      sub={fn.toUpperCase()}
      label={nlabel}
      onPress={press(num ? nk : fn)}
      textStyle={num ? { color: C.text } : { color: C.textDim }}
    />
  );
  return (
    <View style={{ flex: 1, flexDirection: 'row', padding: 6 }}>
      <View style={{ flex: 6 }}>
        <Row style={{ flex: 1 }}>
          <Key label="Esc" onPress={press('esc')} />
          <Key label="Tab" onPress={press('tab')} />
          <Key
            onPress={() => setNum(!num)}
            icon={
              <View style={{ alignItems: 'center' }}>
                <Text style={[p.fnToggle, !num && { color: C.accent }]}>FN</Text>
                <Text style={[p.fnToggle, num && { color: C.accent }]}>NUM</Text>
              </View>
            }
          />
          {dual('f1', 'backspace', '←')}
          {dual('f2', 'divide', '/')}
          {dual('f3', 'multiply', '*')}
        </Row>
        <Row style={{ flex: 1 }}>
          <Key label="Insert" onPress={press('insert')} textStyle={{ fontSize: 13 }} />
          <Key label="Home" onPress={press('home')} textStyle={{ fontSize: 13 }} />
          <Key label="PgUp" onPress={press('pgup')} textStyle={{ fontSize: 13 }} />
          {dual('f4', 'num7', '7')}
          {dual('f5', 'num8', '8')}
          {dual('f6', 'num9', '9')}
        </Row>
        <Row style={{ flex: 1 }}>
          <Key label="Delete" onPress={press('delete')} textStyle={{ fontSize: 13 }} />
          <Key label="End" onPress={press('end')} textStyle={{ fontSize: 13 }} />
          <Key label="PgDn" onPress={press('pgdn')} textStyle={{ fontSize: 13 }} />
          {dual('f7', 'num4', '4')}
          {dual('f8', 'num5', '5')}
          {dual('f9', 'num6', '6')}
        </Row>
        <Row style={{ flex: 1 }}>
          <View style={{ flex: 1, margin: 4 }} />
          <Key icon={ic('caret-up', 20)} onPress={press('up')} />
          <View style={{ flex: 1, margin: 4 }} />
          {dual('f10', 'num1', '1')}
          {dual('f11', 'num2', '2')}
          {dual('f12', 'num3', '3')}
        </Row>
        <Row style={{ flex: 1 }}>
          <Key icon={ic('caret-back', 20)} onPress={press('left')} />
          <Key icon={ic('caret-down', 20)} onPress={press('down')} />
          <Key icon={ic('caret-forward', 20)} onPress={press('right')} />
          <Key flex={2} label="0" onPress={press(num ? 'num0' : '0')} />
          <Key label="." onPress={press(num ? 'decimal' : 'period')} />
        </Row>
      </View>
      <View style={{ flex: 1 }}>
        <Key label="-" onPress={press('subtract')} />
        <Key label="+" onPress={press('add')} />
        <Key label="=" onPress={press('equals')} />
        <Key flex={2} label="return" sub="enter" onPress={press('enter')} textStyle={{ fontSize: 13 }} />
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ power
export function PowerPanel({ conn }: { conn: Connection }) {
  const act = (a: string, label: string, confirm: boolean) => () => {
    const go = () => conn.send({ t: 'power', a });
    if (!confirm) return go();
    Alert.alert(`${label} the computer?`, 'Unsaved work on the computer may be lost.', [
      { text: 'Cancel', style: 'cancel' },
      { text: label, style: 'destructive', onPress: go },
    ]);
  };
  const Big = ({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) => (
    <Pressable style={({ pressed }) => [p.big, pressed && { backgroundColor: C.key }]} onPressIn={() => tick()} onPress={onPress}>
      {icon}
      <Text style={p.bigLabel}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={p.grid2}>
      <Big icon={ic('power', 46)} label="Shutdown" onPress={act('shutdown', 'Shut down', true)} />
      <Big icon={ic('moon-outline', 44)} label="Sleep" onPress={act('sleep', 'Sleep', false)} />
      <Big icon={ic('refresh', 44)} label="Restart" onPress={act('restart', 'Restart', true)} />
      <Big icon={ic('log-out-outline', 46)} label="Logoff" onPress={act('logoff', 'Log off', true)} />
      <Big icon={ic('lock-closed-outline', 42)} label="Lock" onPress={act('lock', 'Lock', false)} />
    </View>
  );
}

// ------------------------------------------------------------------ clipboard
export function ClipboardPanel({ conn }: { conn: Connection }) {
  const [msg, setMsg] = useState('');
  useEffect(
    () =>
      conn.onMessage(async (m) => {
        if (m.t === 'clip') {
          await Clipboard.setStringAsync(m.s ?? '');
          setMsg(m.s ? `Copied ${m.s.length} characters from the computer to this phone.` : 'The computer’s clipboard has no text.');
        } else if (m.t === 'clip_set_ok') {
          setMsg('Sent. Paste on the computer with Ctrl+V.');
        }
      }),
    [conn],
  );
  const toPc = async () => {
    const text = await Clipboard.getStringAsync();
    if (!text) return setMsg('This phone’s clipboard has no text.');
    conn.send({ t: 'clip_set', s: text });
  };
  const Big = ({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) => (
    <Pressable style={({ pressed }) => [p.big, { width: '50%' }, pressed && { backgroundColor: C.key }]} onPressIn={() => tick()} onPress={onPress}>
      {icon}
      <Text style={p.bigLabel}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <Row>
        <Big icon={mc('cellphone-arrow-down', 46, C.blue)} label="Copy to computer" onPress={toPc} />
        <Big icon={mc('monitor-arrow-down', 46, C.accent)} label="Copy from computer" onPress={() => conn.send({ t: 'clip_get' })} />
      </Row>
      {msg ? <Text style={[p.empty, { marginTop: 10 }]}>{msg}</Text> : null}
    </View>
  );
}

// ------------------------------------------------------------------ menu / settings
export function MenuPanel({
  settings,
  setSettings,
  onDisconnect,
  host,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  onDisconnect: () => void;
  host: string;
}) {
  const Stepper = ({ label, k, step, min, max }: { label: string; k: 'sensitivity' | 'scrollSpeed'; step: number; min: number; max: number }) => (
    <View style={p.setRow}>
      <Text style={p.setLabel}>{label}</Text>
      <Pressable style={p.stepBtn} onPress={() => setSettings({ ...settings, [k]: Math.max(min, +(settings[k] - step).toFixed(1)) })}>
        {ic('remove', 20)}
      </Pressable>
      <Text style={p.stepVal}>{settings[k].toFixed(1)}</Text>
      <Pressable style={p.stepBtn} onPress={() => setSettings({ ...settings, [k]: Math.min(max, +(settings[k] + step).toFixed(1)) })}>
        {ic('add', 20)}
      </Pressable>
    </View>
  );
  const Toggle = ({ label, k }: { label: string; k: 'naturalScroll' | 'haptics' | 'keepAwake' }) => (
    <View style={p.setRow}>
      <Text style={p.setLabel}>{label}</Text>
      <Switch value={settings[k]} onValueChange={(v) => setSettings({ ...settings, [k]: v })} trackColor={{ true: C.accent }} />
    </View>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Stepper label="Pointer speed" k="sensitivity" step={0.2} min={0.4} max={4} />
      <Stepper label="Scroll speed" k="scrollSpeed" step={0.2} min={0.2} max={4} />
      <Toggle label="Natural scrolling" k="naturalScroll" />
      <Toggle label="Vibrate on touch" k="haptics" />
      <Toggle label="Keep screen on" k="keepAwake" />
      <Text style={[p.empty, { textAlign: 'left', marginTop: 8 }]}>
        Trackpad: tap = click · two-finger tap = right click · two-finger drag = scroll · long-press then drag = drag
        and drop.{'\n'}Connected to {host}
      </Text>
      <Pressable style={p.disconnect} onPress={onDisconnect}>
        {ic('swap-horizontal', 20, C.text)}
        <Text style={{ color: C.text, fontSize: 16, marginLeft: 8 }}>Switch computer</Text>
      </Pressable>
    </ScrollView>
  );
}

const p = StyleSheet.create({
  empty: { color: C.textDim, textAlign: 'center', marginTop: 24, paddingHorizontal: 20, lineHeight: 20 },
  mediaWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  wheel: {
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.panel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seg: { position: 'absolute', width: 64, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 32 },
  center: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  round: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  appsGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 8 },
  appTile: { width: '25%', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4 },
  appIcon: { width: 52, height: 52, borderRadius: 12 },
  appIconFallback: { backgroundColor: C.key, alignItems: 'center', justifyContent: 'center' },
  appName: { color: C.text, fontSize: 12, marginTop: 6 },
  appTitle: { color: C.textDim, fontSize: 10 },
  browserRow: { justifyContent: 'space-around', marginBottom: 6 },
  browserBtn: { width: 60, height: 60, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, marginTop: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.key,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    margin: 5,
  },
  chipText: { color: C.text, fontSize: 16, marginLeft: 6 },
  editFab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.key,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 20,
    marginTop: 14,
  },
  fnToggle: { color: C.textDim, fontSize: 11, fontWeight: '800' },
  grid2: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center' },
  big: { width: '33.3%', alignItems: 'center', paddingVertical: 16, borderRadius: R.card },
  bigLabel: { color: C.text, fontSize: 17, marginTop: 10 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modal: { backgroundColor: C.surface, borderRadius: R.card, padding: 20 },
  modalTitle: { color: C.text, fontSize: 20, fontWeight: '700', marginBottom: 12 },
  input: { backgroundColor: C.bg, color: C.text, borderRadius: 8, padding: 12, fontSize: 16, marginBottom: 10 },
  primary: { backgroundColor: C.accent, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 22 },
  setRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  setLabel: { flex: 1, color: C.text, fontSize: 16 },
  stepBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.key, alignItems: 'center', justifyContent: 'center' },
  stepVal: { color: C.text, width: 50, textAlign: 'center', fontSize: 16 },
  disconnect: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.key,
    borderRadius: 10,
    padding: 14,
    marginTop: 18,
  },
});
