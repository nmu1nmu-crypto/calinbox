import type { Shared } from '../data/read';
export const useShared = () => ({ items: [] as Shared[], waiting: false, failed: false, clear: () => {} });
