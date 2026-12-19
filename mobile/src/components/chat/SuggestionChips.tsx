import { Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, space, themed } from '@/theme';

export function SuggestionChips({ items, onPick, disabled = false }: { items: string[]; onPick: (q: string) => void; disabled?: boolean }) {
  if (!items.length) return null;
  return (
    <View style={styles.wrap}>
      {items.map((q, i) => (
        <Animated.View key={q} entering={FadeInDown.delay(120 + i * 60).duration(260)}>
          <Pressable
            disabled={disabled}
            onPress={() => {
              haptics.tap();
              onPick(q);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Ask: ${q}`}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed, disabled && styles.disabled]}
          >
            <Text variant="caption" style={styles.text}>
              {q}
            </Text>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: colors.nemoSoft, borderWidth: 1, borderColor: colors.nemo },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  text: { fontFamily: fonts.bodySemibold, color: colors.nemoDeep },
}));
