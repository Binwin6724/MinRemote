import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { probe } from '../connection';
import { DEFAULT_PORT, Found, parsePairingLink, scanNetwork } from '../discovery';
import { Computer, newId, store } from '../storage';
import { C, R } from '../theme';

type Props = {
  computers: Computer[];
  setComputers: (c: Computer[]) => void;
  onConnect: (c: Computer) => void;
  /** Pairing link that opened the app (QR scanned with the system camera). */
  pendingLink: string | null;
  clearPendingLink: () => void;
};

type Draft = { id?: string; name: string; host: string; port: string; pin: string };
const DEMO_COMPUTER: Computer = { id: 'demo', name: 'Demo PC', host: '192.168.1.20', port: DEFAULT_PORT, pin: '', demo: true };
const emptyDraft: Draft = { name: '', host: '', port: String(DEFAULT_PORT), pin: '' };

export function ComputersScreen({ computers, setComputers, onConnect, pendingLink, clearPendingLink }: Props) {
  const [found, setFound] = useState<Found[]>([]);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  const save = useCallback(
    (c: Computer) => {
      const rest = computers.filter((x) => x.id !== c.id && !(x.host === c.host && x.port === c.port));
      const next = [c, ...rest];
      setComputers(next);
      store.saveComputers(next);
    },
    [computers, setComputers],
  );

  const pairFromLink = useCallback(
    (data: string) => {
      const p = parsePairingLink(data);
      if (!p) {
        Alert.alert('Not a MinRemote code', 'Scan the QR code shown in the MinRemote server window on your computer.');
        return;
      }
      const existing = computers.find((x) => x.host === p.host && x.port === p.port);
      const pc: Computer = { id: existing?.id ?? newId(), ...p };
      save(pc);
      onConnect(pc);
    },
    [computers, save, onConnect],
  );

  useEffect(() => {
    if (pendingLink) {
      clearPendingLink();
      pairFromLink(pendingLink);
    }
  }, [pendingLink, clearPendingLink, pairFromLink]);

  const scan = async () => {
    setScanning(true);
    setFound([]);
    setProgress(0);
    const res = await scanNetwork(
      (f) => setFound((prev) => (prev.some((p) => p.host === f.host) ? prev : [...prev, f])),
      (d, t) => setProgress(d / t),
    );
    setScanning(false);
    if (!res.ok) Alert.alert('Scan failed', res.reason);
  };

  useEffect(() => {
    scan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitDraft = async () => {
    if (!draft) return;
    const host = draft.host.trim();
    const port = Number(draft.port) || DEFAULT_PORT;
    if (!host || !draft.pin.trim()) {
      Alert.alert('Missing details', 'Enter the computer’s address and the PIN shown in the server window.');
      return;
    }
    const info = await probe(host, port);
    if (!info) {
      Alert.alert(
        'Computer not reachable',
        `Nothing answered at ${host}:${port}. Check that the server is running, both devices are on the same Wi-Fi, and the firewall allows MinRemote.`,
      );
      return;
    }
    const pc: Computer = { id: draft.id ?? newId(), name: draft.name.trim() || info.name, host, port, pin: draft.pin.trim() };
    setDraft(null);
    save(pc);
    onConnect(pc);
  };

  const remove = (c: Computer) =>
    Alert.alert('Remove computer?', c.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          const next = computers.filter((x) => x.id !== c.id);
          setComputers(next);
          store.saveComputers(next);
        },
      },
    ]);

  const newFound = found.filter((f) => !computers.some((c) => c.host === f.host && c.port === f.port));

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Text style={s.title}>MinRemote</Text>
        <Pressable style={s.iconBtn} onPress={() => setQrOpen(true)} accessibilityLabel="Scan QR code">
          <Ionicons name="qr-code-outline" size={24} color={C.text} />
        </Pressable>
        <Pressable style={s.iconBtn} onPress={() => setDraft({ ...emptyDraft })} accessibilityLabel="Add computer">
          <Ionicons name="add" size={28} color={C.text} />
        </Pressable>
      </View>

      <FlatList
        data={computers}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListHeaderComponent={computers.length ? <Text style={s.section}>Your computers</Text> : undefined}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
            onPress={() => onConnect(item)}
            onLongPress={() =>
              Alert.alert(item.name, `${item.host}:${item.port}`, [
                { text: 'Edit', onPress: () => setDraft({ ...item, port: String(item.port) }) },
                { text: 'Remove', style: 'destructive', onPress: () => remove(item) },
                { text: 'Cancel', style: 'cancel' },
              ])
            }
          >
            <Ionicons name="laptop-outline" size={28} color={C.accent} />
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={s.cardTitle}>{item.name}</Text>
              <Text style={s.cardSub}>
                {item.host}:{item.port}
                {found.some((f) => f.host === item.host) ? '  ·  online' : ''}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={C.textDim} />
          </Pressable>
        )}
        ListFooterComponent={
          <View>
            <View style={s.scanRow}>
              <Text style={s.section}>On this Wi-Fi</Text>
              {scanning ? (
                <Text style={s.cardSub}>scanning {Math.round(progress * 100)}%</Text>
              ) : (
                <Pressable onPress={scan} hitSlop={10}>
                  <Text style={{ color: C.accent }}>Scan again</Text>
                </Pressable>
              )}
            </View>
            {newFound.map((f) => (
              <Pressable
                key={f.host}
                style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
                onPress={() => setDraft({ name: f.name, host: f.host, port: String(f.port), pin: '' })}
              >
                <Ionicons name="desktop-outline" size={26} color={C.blue} />
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={s.cardTitle}>{f.name}</Text>
                  <Text style={s.cardSub}>{f.host} · tap to pair</Text>
                </View>
              </Pressable>
            ))}
            {scanning && !newFound.length ? <ActivityIndicator color={C.accent} style={{ marginTop: 12 }} /> : null}
            {!scanning && !newFound.length ? (
              <Text style={s.help}>
                No new computers found. Install MinRemote for Windows on your laptop (github.com/Binwin6724/MinRemote),
                then scan its QR code with the button above, or tap + to enter its address and PIN.
              </Text>
            ) : null}
            <Pressable
              style={({ pressed }) => [s.demoBtn, pressed && { opacity: 0.7 }]}
              onPress={() => onConnect(DEMO_COMPUTER)}
              accessibilityLabel="Try the demo"
            >
              <Ionicons name="play-circle-outline" size={22} color={C.accent} />
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>Try the demo</Text>
                <Text style={s.cardSub}>Look around the remote with sample data, no computer needed</Text>
              </View>
            </Pressable>
          </View>
        }
      />

      <Modal visible={!!draft} transparent animationType="fade" onRequestClose={() => setDraft(null)}>
        <KeyboardAvoidingView style={s.modalBg} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>{draft?.id ? 'Edit computer' : 'Pair computer'}</Text>
            {draft ? (
              <>
                <Field label="Name (optional)" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
                <Field label="IP address" value={draft.host} placeholder="192.168.1.20" keyboard="numbers-and-punctuation" onChange={(host) => setDraft({ ...draft, host })} />
                <Field label="Port" value={draft.port} keyboard="number-pad" onChange={(port) => setDraft({ ...draft, port })} />
                <Field label="PIN (shown in the server window)" value={draft.pin} keyboard="number-pad" autoFocus={!!draft.host} onChange={(pin) => setDraft({ ...draft, pin })} />
              </>
            ) : null}
            <View style={s.modalBtns}>
              <Pressable style={s.btnGhost} onPress={() => setDraft(null)}>
                <Text style={{ color: C.textDim, fontSize: 16 }}>Cancel</Text>
              </Pressable>
              <Pressable style={s.btnPrimary} onPress={submitDraft}>
                <Text style={{ color: '#111', fontWeight: '600', fontSize: 16 }}>Connect</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <QrScanner
        visible={qrOpen}
        onClose={() => setQrOpen(false)}
        onScan={(d) => {
          setQrOpen(false);
          pairFromLink(d);
        }}
      />
    </SafeAreaView>
  );
}

function Field(p: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboard?: 'number-pad' | 'numbers-and-punctuation';
  autoFocus?: boolean;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.fieldLabel}>{p.label}</Text>
      <TextInput
        style={s.input}
        value={p.value}
        onChangeText={p.onChange}
        placeholder={p.placeholder}
        placeholderTextColor="#666"
        keyboardType={p.keyboard}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={p.autoFocus}
      />
    </View>
  );
}

function QrScanner({ visible, onClose, onScan }: { visible: boolean; onClose: () => void; onScan: (d: string) => void }) {
  const [perm, requestPerm] = useCameraPermissions();
  const done = useRef(false);
  useEffect(() => {
    if (visible) {
      done.current = false;
      if (perm && !perm.granted && perm.canAskAgain) requestPerm();
    }
  }, [visible, perm, requestPerm]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[s.root, { backgroundColor: '#000' }]}>
        {perm?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={(r) => {
              if (done.current) return;
              done.current = true;
              onScan(r.data);
            }}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <Text style={[s.help, { textAlign: 'center' }]}>Camera access is needed to scan the pairing QR code.</Text>
            <Pressable style={[s.btnPrimary, { marginTop: 16 }]} onPress={requestPerm}>
              <Text style={{ color: '#111', fontWeight: '600' }}>Allow camera</Text>
            </Pressable>
          </View>
        )}
        <View style={s.qrFrame} pointerEvents="none" />
        <Text style={s.qrHint}>Point at the QR code in the MinRemote server window</Text>
        <Pressable style={s.qrClose} onPress={onClose} accessibilityLabel="Close scanner">
          <Ionicons name="close" size={30} color="#fff" />
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  title: { flex: 1, color: C.text, fontSize: 28, fontWeight: '700' },
  iconBtn: { padding: 8, marginLeft: 4 },
  section: { color: C.textDim, fontSize: 13, textTransform: 'uppercase', letterSpacing: 1, marginVertical: 10 },
  scanRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: R.card,
    padding: 16,
    marginBottom: 10,
  },
  cardTitle: { color: C.text, fontSize: 17, fontWeight: '600' },
  cardSub: { color: C.textDim, fontSize: 13, marginTop: 2 },
  help: { color: C.textDim, fontSize: 14, lineHeight: 20, marginTop: 8 },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.border,
    borderStyle: 'dashed',
    borderRadius: R.card,
    padding: 14,
    marginTop: 24,
  },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modal: { backgroundColor: C.surface, borderRadius: R.card, padding: 20 },
  modalTitle: { color: C.text, fontSize: 20, fontWeight: '700', marginBottom: 16 },
  fieldLabel: { color: C.textDim, fontSize: 13, marginBottom: 4 },
  input: { backgroundColor: C.bg, color: C.text, borderRadius: 8, padding: 12, fontSize: 16 },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
  btnGhost: { paddingVertical: 12, paddingHorizontal: 18 },
  btnPrimary: { backgroundColor: C.accent, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 22 },
  qrFrame: {
    position: 'absolute',
    alignSelf: 'center',
    top: '30%',
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: C.accent,
    borderRadius: 18,
  },
  qrHint: { position: 'absolute', bottom: 80, alignSelf: 'center', color: '#fff', fontSize: 15, paddingHorizontal: 24, textAlign: 'center' },
  qrClose: { position: 'absolute', top: 50, right: 20, padding: 8 },
});
