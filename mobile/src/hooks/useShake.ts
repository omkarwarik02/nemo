import { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

/** A quick horizontal "no" shake, e.g. for a form that failed to submit. */
export function useShake(distance = 10) {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const shake = () => {
    x.set(
      withSequence(
        withTiming(-distance, { duration: 50 }),
        withTiming(distance, { duration: 70 }),
        withTiming(-distance * 0.6, { duration: 60 }),
        withTiming(distance * 0.3, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      ),
    );
  };
  return { style, shake };
}
