import { Redirect } from 'expo-router';
import { useStore } from '../data/store';
export default function Index() {
  const s = useStore();
  if (s.onboarded) return <Redirect href="/today" />;
  return <Redirect href={s.mode === 'none' ? '/welcome' : s.settings.ai === null && s.me ? '/consent' : '/family'} />;
}
