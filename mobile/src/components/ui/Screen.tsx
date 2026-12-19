import type { ReactNode } from 'react';
import { ScrollView, View, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, gutter, space, themed } from '@/theme';

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  /** Pinned to the bottom (e.g. primary CTA), stays above the home indicator. */
  footer?: ReactNode;
  edges?: Edge[];
  contentStyle?: ViewStyle;
  background?: string;
};

/** Page wrapper: safe areas, background, gutter and optional scrolling. */
export function Screen({
  children,
  scroll = false,
  footer,
  edges = ['top', 'bottom'],
  contentStyle,
  background = colors.bg,
}: ScreenProps) {
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.content, contentStyle]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: background }]} edges={edges}>
      {body}
      {footer && <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1 },
  content: { paddingHorizontal: gutter, paddingVertical: space.lg },
  footer: { paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.lg },
}));
