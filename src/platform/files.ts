import { Directory, File, Paths } from 'expo-file-system';
import { uid } from '../data/store';

/** Keeps our own copy of a shared picture, because the original can disappear. */
export const keep = async (uri: string, ext = 'jpg') => {
  const dir = new Directory(Paths.document, 'waiting'); if (!dir.exists) dir.create({ intermediates: true });
  const to = new File(dir, `${uid()}.${ext}`); await new File(uri).copy(to); return to.uri;
};
export const drop = (uri: string) => { try { const f = new File(uri); if (uri.includes('/waiting/') && f.exists) f.delete(); } catch { /* already gone */ } };
export const saveText = async (name: string, text: string) => { const f = new File(Paths.cache, name); if (f.exists) f.delete(); f.create(); await f.write(text); return f.uri; };
export const saveBytes = async (ext: string, bytes: Uint8Array) => {
  const dir = new Directory(Paths.document, 'waiting'); if (!dir.exists) dir.create({ intermediates: true });
  const f = new File(dir, `${uid()}.${ext}`); f.create(); await f.write(bytes); return f.uri;
};
export const wipe = () => { try { const d = new Directory(Paths.document, 'waiting'); if (d.exists) d.delete(); } catch { /* nothing kept */ } };
