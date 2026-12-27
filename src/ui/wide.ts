import { useWindowDimensions } from 'react-native';
/** An iPad, or an iPhone Duo held open. Read on every render, because the size changes when the phone opens or the window is resized. */
export const useWide = () => useWindowDimensions().width >= 600;
/** Forms and lists stay a comfortable width on large screens. */
export const READ = 640;
