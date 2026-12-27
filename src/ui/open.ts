import { router } from 'expo-router';
import type { Occ } from '../core/types';
export const openEvent = (e: Occ) => router.push({ pathname: '/event/[id]', params: { id: e.id, day: e.day } });
