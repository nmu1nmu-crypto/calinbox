import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';
export const shareText = async (message: string) => { try { await Share.share(Platform.OS === 'ios' ? { message } : { message }); return true; } catch { return false; } };
export const shareFile = async (uri: string) => { if (uri && (await Sharing.isAvailableAsync())) await Sharing.shareAsync(uri, { mimeType: 'application/json' }); };
