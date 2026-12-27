/** Reads text and pictures using only what is built into the phone. Nothing here can reach the network. */
import { requireOptionalNativeModule } from 'expo';

interface PhoneReader {
  /** 'ready', 'downloading', 'off' (can be turned on in the phone's settings) or 'none' (this phone can't). */
  aiStatus(): Promise<'ready' | 'downloading' | 'off' | 'none'>;
  /** Asks the built-in model. Returns JSON text. */
  ask(prompt: string, imageUri: string | null): Promise<string>;
  recognizeText(uri: string): Promise<string>;
  pdfText(uri: string): Promise<string>;
}
const phone = requireOptionalNativeModule<PhoneReader>('PhoneReader');
export const canReadPictures = !!phone;
export const aiStatus = async () => { try { return phone ? await phone.aiStatus() : 'none'; } catch { return 'none' as const; } };
export const ask = async (prompt: string, imageUri: string | null) => (phone ? phone.ask(prompt, imageUri) : '');
export const recognizeText = async (uri: string) => (phone ? phone.recognizeText(uri) : '');
export const pdfText = async (uri: string) => (phone ? phone.pdfText(uri) : '');
