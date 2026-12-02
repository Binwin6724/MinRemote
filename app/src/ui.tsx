import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { C, R } from './theme';

let hapticsOn = true;
export const setHapticsEnabled = (v: boolean) => {
  hapticsOn = v;
};
export const tick = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (hapticsOn) Haptics.impactAsync(style).catch(() => {});
};

type KeyProps = {
  label?: string;
  sub?: string; // small corner label, e.g. "F4" on the numpad
  icon?: React.ReactNode;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  onLongPress?: () => void;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  flex?: number;
};

/** A keyboard-style button with pressed feedback and a light haptic tick. */
export function Key({ label, sub, icon, onPress, onPressIn, onPressOut, onLongPress, active, style, textStyle, flex = 1 }: KeyProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        tick();
        onPressIn?.();
      }}
      onPressOut={onPressOut}
      style={({ pressed }) => [
        s.key,
        { flex },
        active && s.active,
        pressed && { backgroundColor: C.keyPressed },
        style,
      ]}
    >
      {sub ? <Text style={s.sub}>{sub}</Text> : null}
      {icon}
      {label ? (
        <Text style={[s.label, active && { color: C.accent }, sub ? s.labelCorner : null, textStyle]} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.row, style]}>{children}</View>;
}

const s = StyleSheet.create({
  key: {
    backgroundColor: C.key,
    borderRadius: R.key,
    margin: 3,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    borderBottomWidth: 2,
    borderBottomColor: '#2b2e33',
  },
  active: { borderWidth: 1.5, borderColor: C.accent },
  label: { color: C.text, fontSize: 18 },
  labelCorner: { position: 'absolute', right: 8, bottom: 6, fontSize: 22 },
  sub: { position: 'absolute', left: 8, top: 5, color: C.textDim, fontSize: 13 },
  row: { flexDirection: 'row' },
});
