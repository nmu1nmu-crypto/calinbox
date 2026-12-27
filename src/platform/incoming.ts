import { useIncomingShare } from 'expo-sharing';
import type { Shared } from '../data/read';

export const useShared = () => {
  const { resolvedSharedPayloads: got, isResolving, error, clearSharedPayloads } = useIncomingShare();
  const items = got.flatMap((p: any): Shared[] => {
    const uri = p.contentUri || '', mime = String(p.contentMimeType || p.mimeType || '');
    if (uri && (p.contentType === 'image' || mime.startsWith('image/'))) return [{ image: uri, src: 'Shared picture' }];
    if (uri && (mime === 'application/pdf' || /\.pdf$/i.test(uri))) return [{ pdf: uri, src: 'Shared PDF' }];
    const text = typeof p.value === 'string' && !/^(file|content):/.test(p.value) ? p.value.trim() : '';
    return text ? [{ text, src: 'Shared message' }] : [];
  });
  return { items, waiting: isResolving, failed: !!error || (!!got.length && !items.length), clear: clearSharedPayloads };
};
