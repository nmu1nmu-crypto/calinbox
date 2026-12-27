import { router, useLocalSearchParams } from 'expo-router';
import { ReviewForm } from '../../ui/ReviewForm';
export default function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReviewForm id={id} onClose={() => (router.canGoBack() ? router.back() : router.replace('/inbox'))} />;
}
