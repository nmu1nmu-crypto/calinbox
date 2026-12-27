import { router } from 'expo-router';
import { Dimensions } from 'react-native';
import type { Occ } from '../core/types';
import { setLive } from '../data/store';
/** Beside the plan when there is room, as its own page when there isn't. */
export const openEvent = (e: Occ) => { if (Dimensions.get('window').width >= 600) setLive({ panel: { id: e.id, day: e.day } }); else router.push({ pathname: '/event/[id]', params: { id: e.id, day: e.day } }); };
