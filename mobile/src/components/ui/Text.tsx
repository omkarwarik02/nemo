import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { colors, type, type ColorName, type TypeVariant } from '@/theme';

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
};

/** The only text component screens should use, so type and colour always come from tokens. */
export function Text({ variant = 'body', color = 'text', align, style, ...rest }: TextProps) {
  return (
    <RNText
      maxFontSizeMultiplier={1.4}
      style={[type[variant], { color: colors[color] }, align && { textAlign: align }, style]}
      {...rest}
    />
  );
}
