import { useEffect, useState } from 'react';
import { Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hush, useLive } from '../data/store';
import { EASE, R, T, shadow } from './theme';
import { Icon, LinkBtn, Txt, ms, row } from './kit';

export const Toast = () => {
  const { toast, undo } = useLive(), v = useState(() => new Animated.Value(0))[0], i = useSafeAreaInsets();
  useEffect(() => { if (toast) { v.setValue(0); Animated.timing(v, { toValue: 1, duration: ms(350), easing: EASE, useNativeDriver: Platform.OS !== 'web' }).start(); } }, [toast, v]);
  if (!toast) return null;
  return (
    <Animated.View role="status" accessibilityLiveRegion="polite" style={[row, shadow, { position: 'absolute', zIndex: 40, left: 14 + i.left, right: 14 + i.right, maxWidth: 480, marginHorizontal: 'auto', top: Math.max(i.top, 12) + 4, minHeight: 54, borderRadius: R, backgroundColor: T.ink, paddingLeft: 18, paddingRight: 12, gap: 10, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }] }]}>
      <Icon n="check" s={22} c="#fff" /><Txt w={600} c="#fff" style={{ flex: 1 }}>{toast}</Txt>{undo ? <LinkBtn t="Undo" c="#fff" onPress={() => { undo(); hush(); }} /> : null}
    </Animated.View>
  );
};
