import { router, useLocalSearchParams } from 'expo-router';
import { EventView } from '../../ui/EventView';
export default function EventScreen() {
  const { id, day } = useLocalSearchParams<{ id: string; day: string }>();
  return <EventView id={id} day={day} onClose={() => (router.canGoBack() ? router.back() : router.replace('/today'))} />;
}
