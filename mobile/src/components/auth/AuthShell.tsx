import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { NemoSays, type NemoExpression } from '@/components/nemo';
import { Text } from '@/components/ui';
import { colors, gutter, space, themed } from '@/theme';

type AuthShellProps = {
  title: string;
  /** What Nemo is saying right now; changes animate in. */
  nemoLine: string;
  nemoExpression: NemoExpression;
  children: ReactNode;
  /** Primary action, pinned above the keyboard. */
  footer: ReactNode;
};

/** Shared layout for sign up / sign in: Nemo talks, the form sits below. */
export function AuthShell({ title, nemoLine, nemoExpression, children, footer }: AuthShellProps) {
  return (
    <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInDown.duration(380)}>
            <NemoSays expression={nemoExpression} message={nemoLine} size={92} tone="tip" />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(80).duration(380)}>
            <Text variant="title" style={styles.title}>
              {title}
            </Text>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(140).duration(380)} style={styles.form}>
            {children}
          </Animated.View>
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: gutter, paddingTop: space.lg, paddingBottom: space.xl },
  title: { marginTop: space.lg, marginBottom: space.xl },
  form: { gap: space.lg },
  footer: { paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.md, gap: space.xs },
}));
