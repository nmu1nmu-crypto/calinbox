import type { ReactNode } from 'react';
import { View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { R, T } from './theme';
import { Tap, Txt, center } from './kit';

/** Swipe left to show one button. A screen reader offers the same button as an action, without a swipe. */
export const Swipe = ({ t, label, onPress, children }: { t: string; label: string; onPress: () => void; children: ReactNode }) => (
  <Swipeable rightThreshold={36} overshootRight={false} childrenContainerStyle={{ backgroundColor: T.bg }}
    renderRightActions={() => <View style={{ paddingLeft: 8 }} aria-hidden><Tap testID="swiped" onPress={onPress} style={[center, { flex: 1, minWidth: 88, borderRadius: R, backgroundColor: T.red, paddingHorizontal: 16 }]}><Txt s={15} w={700} c="#fff">{t}</Txt></Tap></View>}>
    <View accessible accessibilityLabel={label} accessibilityActions={[{ name: 'delete', label: t }]} onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'delete') onPress(); }}>{children}</View>
  </Swipeable>
);
