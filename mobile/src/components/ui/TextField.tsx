import { useState, type Ref } from 'react';
import { Pressable, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import Animated, { FadeInDown, FadeOut, interpolateColor, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { colors, fonts, radius, space, themed } from '@/theme';
import { haptics } from '@/lib/haptics';
import { Text } from './Text';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
  /** Helper shown under the field when there's no error. */
  hint?: string;
  /** Password field with a Show/Hide toggle. */
  secure?: boolean;
  ref?: Ref<TextInputInstance>;
};

/**
 * Labelled text input. The border eases from hairline → ink on focus,
 * → claret on error; the error message slides in under the field.
 */
export function TextField({ label, error, hint, secure = false, onFocus, onBlur, ref, ...input }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  // 0 = idle, 1 = focused, 2 = error
  const state = useDerivedValue(() => withTiming(error ? 2 : focused ? 1 : 0, { duration: 160 }), [error, focused]);
  const c = { border: colors.border, focus: colors.text, error: colors.negative, sunken: colors.surfaceSunken, surface: colors.surface };
  const boxStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(state.get(), [0, 1, 2], [c.border, c.focus, c.error]),
    backgroundColor: interpolateColor(state.get(), [0, 1, 2], [c.sunken, c.surface, c.surface]),
  }));

  return (
    <View style={styles.wrap}>
      <Text variant="caption" color={error ? 'negative' : 'textMuted'} style={styles.label}>
        {label}
      </Text>
      <Animated.View style={[styles.box, boxStyle]}>
        <TextInput
          ref={ref}
          {...input}
          secureTextEntry={secure && hidden}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={styles.input}
          maxFontSizeMultiplier={1.4}
        />
        {secure && (
          <Pressable
            onPress={() => {
              haptics.select();
              setHidden((h) => !h);
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Text variant="caption" color="textMuted" style={styles.toggle}>
              {hidden ? 'Show' : 'Hide'}
            </Text>
          </Pressable>
        )}
      </Animated.View>
      {error ? (
        <Animated.View key={error} entering={FadeInDown.duration(180)} exiting={FadeOut.duration(120)}>
          <Text variant="caption" color="negative" style={styles.below} accessibilityLiveRegion="polite">
            {error}
          </Text>
        </Animated.View>
      ) : hint ? (
        <Text variant="caption" color="textFaint" style={styles.below}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  wrap: { gap: space.xs + 2 },
  label: { marginLeft: space.xxs },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  input: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.text, paddingVertical: space.md },
  toggle: { fontFamily: fonts.bodyBold, paddingLeft: space.md },
  below: { marginLeft: space.xxs },
}));
