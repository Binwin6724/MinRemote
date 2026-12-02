import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, GestureResponderEvent, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Connection } from '../connection';
import type { Settings } from '../storage';
import { C } from '../theme';
import { tick } from '../ui';

const TAP_MS = 220;
const TAP_SLOP = 8;
const LONG_PRESS_MS = 450;

type Props = {
  conn: Connection;
  settings: Settings;
  /** Modifier keys latched in the modifier bar, applied to the next click. */
  takeMods: () => string[];
  /** Recently typed text, echoed in the middle of the pad. */
  echo?: string;
  /** Keep the echo on screen instead of fading it (demo screenshots). */
  holdEcho?: boolean;
};

const ECHO_VISIBLE_MS = 2500;

/** Shows the latest typed text, then fades it out when typing stops. */
function TypedEcho({ text, hold }: { text: string; hold?: boolean }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!text) {
      opacity.setValue(0);
      return;
    }
    opacity.stopAnimation();
    opacity.setValue(1);
    if (hold) return;
    const t = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }).start();
    }, ECHO_VISIBLE_MS);
    return () => clearTimeout(t);
  }, [text, opacity, hold]);
  return (
    <Animated.Text style={[s.echo, { opacity }]} numberOfLines={1} ellipsizeMode="head">
      {text}
    </Animated.Text>
  );
}

function centroid(e: GestureResponderEvent) {
  const t = e.nativeEvent.touches;
  if (!t.length) return { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, n: 0 };
  let x = 0;
  let y = 0;
  for (const p of t) {
    x += p.pageX;
    y += p.pageY;
  }
  return { x: x / t.length, y: y / t.length, n: t.length };
}

/**
 * Touchpad surface.
 * - 1 finger drag: move pointer (with acceleration)   - tap: left click
 * - 2 finger tap: right click                          - 2 finger drag: scroll
 * - long press then drag: click-and-drag (select / move windows)
 * Plus a scroll strip on the right and left / middle / right buttons below.
 */
export function Trackpad({ conn, settings, takeMods, echo = '', holdEcho }: Props) {
  const st = useRef({
    lastX: 0,
    lastY: 0,
    lastN: 0,
    start: 0,
    moved: 0,
    maxTouches: 0,
    dragging: false,
    longTimer: null as ReturnType<typeof setTimeout> | null,
  }).current;
  const [dragging, setDragging] = useState(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const clickWithMods = (b: 'left' | 'right' | 'middle') => {
    const mods = takeMods();
    mods.forEach((k) => conn.send({ t: 'keydown', k }));
    conn.send({ t: 'click', b });
    [...mods].reverse().forEach((k) => conn.send({ t: 'keyup', k }));
  };

  const endDrag = () => {
    if (st.dragging) {
      st.dragging = false;
      setDragging(false);
      conn.send({ t: 'up', b: 'left' });
    }
  };

  const pad = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const c = centroid(e);
          Object.assign(st, { lastX: c.x, lastY: c.y, lastN: c.n, start: Date.now(), moved: 0, maxTouches: c.n });
          if (st.longTimer) clearTimeout(st.longTimer);
          st.longTimer = setTimeout(() => {
            if (st.moved < TAP_SLOP && st.maxTouches === 1) {
              st.dragging = true;
              setDragging(true);
              tick(Haptics.ImpactFeedbackStyle.Medium);
              conn.send({ t: 'down', b: 'left' });
            }
          }, LONG_PRESS_MS);
        },
        onPanResponderMove: (e) => {
          const c = centroid(e);
          st.maxTouches = Math.max(st.maxTouches, c.n);
          if (c.n !== st.lastN) {
            // finger count changed: re-anchor so the pointer doesn't jump
            Object.assign(st, { lastX: c.x, lastY: c.y, lastN: c.n });
            return;
          }
          const dx = c.x - st.lastX;
          const dy = c.y - st.lastY;
          st.lastX = c.x;
          st.lastY = c.y;
          st.moved += Math.abs(dx) + Math.abs(dy);
          const s = settingsRef.current;
          if (c.n >= 2) {
            const dir = s.naturalScroll ? 1 : -1;
            conn.send({ t: 'scroll', dy: dy * 3 * s.scrollSpeed * dir, dx: -dx * 3 * s.scrollSpeed * dir });
          } else {
            const speed = Math.hypot(dx, dy);
            const accel = 1 + Math.min(speed, 40) * 0.06; // faster swipes travel further
            conn.move(dx * s.sensitivity * accel, dy * s.sensitivity * accel);
          }
        },
        onPanResponderRelease: () => {
          if (st.longTimer) clearTimeout(st.longTimer);
          if (st.dragging) return endDrag();
          const quick = Date.now() - st.start < TAP_MS + (st.maxTouches > 1 ? 120 : 0);
          if (quick && st.moved < TAP_SLOP * st.maxTouches) {
            tick();
            clickWithMods(st.maxTouches >= 2 ? 'right' : 'left');
          }
        },
        onPanResponderTerminate: () => {
          if (st.longTimer) clearTimeout(st.longTimer);
          endDrag();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conn],
  );

  const scrollSt = useRef({ lastY: 0 }).current;
  const strip = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          scrollSt.lastY = e.nativeEvent.pageY;
        },
        onPanResponderMove: (e) => {
          const dy = e.nativeEvent.pageY - scrollSt.lastY;
          scrollSt.lastY = e.nativeEvent.pageY;
          const s = settingsRef.current;
          conn.send({ t: 'scroll', dy: dy * 4 * s.scrollSpeed * (s.naturalScroll ? 1 : -1) });
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conn],
  );

  const button = (b: 'left' | 'middle' | 'right', flex: number) => (
    <Pressable
      key={b}
      style={({ pressed }) => [s.btn, { flex }, pressed && { backgroundColor: C.keyPressed }]}
      onPressIn={() => {
        tick();
        conn.send({ t: 'down', b });
      }}
      onPressOut={() => conn.send({ t: 'up', b })}
      accessibilityLabel={`${b} mouse button`}
    />
  );

  return (
    <View style={s.wrap}>
      <View style={s.surface}>
        <View style={s.pad} {...pad.panHandlers}>
          {dragging ? <Text style={s.hint}>Dragging… lift finger to drop</Text> : <TypedEcho text={echo} hold={holdEcho} />}
        </View>
        <View style={s.strip} {...strip.panHandlers}>
          <Pressable hitSlop={8} onPress={() => conn.send({ t: 'scroll', dy: 120 })}>
            <Ionicons name="chevron-up" size={22} color={C.textDim} />
          </Pressable>
          <Pressable hitSlop={8} onPress={() => conn.send({ t: 'scroll', dy: -120 })}>
            <Ionicons name="chevron-down" size={22} color={C.textDim} />
          </Pressable>
        </View>
      </View>
      <View style={s.buttons}>
        {button('left', 3)}
        {button('middle', 1)}
        {button('right', 3)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1 },
  surface: { flex: 1, flexDirection: 'row' },
  pad: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hint: { color: C.accent, fontSize: 14 },
  echo: { color: C.text, fontSize: 24, paddingHorizontal: 20, maxWidth: '100%' },
  strip: {
    width: 52,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: '25%',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderTopLeftRadius: 4,
  },
  buttons: { flexDirection: 'row', height: 64, paddingHorizontal: 2 },
  btn: {
    margin: 3,
    borderRadius: 6,
    backgroundColor: '#2e3136',
    borderWidth: 1,
    borderColor: '#3a3e44',
  },
});
