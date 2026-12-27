import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
/** An iPad, or an iPhone Duo held open. Read on every render, because the size changes when the phone opens or the window is resized. */
export const useWide = () => useWindowDimensions().width >= 600;
/** iPhone Duo keeps the clock and signal in a column down the right edge, so the app's own buttons go there too. Other phones have the same space on both sides when turned. */
export const useRail = () => { const i = useSafeAreaInsets(); return i.right - i.left > 40 ? i.right : 0; };
/** Forms and lists stay a comfortable width on large screens. */
export const READ = 640;
