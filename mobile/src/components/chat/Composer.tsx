import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Icon } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, space, themed } from '@/theme';

/** The message box. Grows up to a few lines; the send button wakes up once there's text. */
export function Composer({ onSend, disabled = false, placeholder = 'Ask Nemo about your money…', autoFocus = false }: { onSend: (text: string) => void; disabled?: boolean; placeholder?: string; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const ready = text.trim().length > 0 && !disabled;
  const btn = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(ready ? 1 : 0.86, { damping: 14, stiffness: 260 }) }] }));

  const send = () => {
    if (!ready) return;
    haptics.press();
    onSend(text.trim());
    setText('');
  };

  return (
    <View style={styles.box}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        multiline
        // Web textareas default to two rows; start at one and grow.
        {...(Platform.OS === 'web' ? { numberOfLines: 1 } : {})}
        maxLength={1000}
        autoFocus={autoFocus}
        onSubmitEditing={send}
        // Web: Enter sends, Shift+Enter adds a line.
        onKeyPress={(e) => {
          const ev = e.nativeEvent as { key: string; shiftKey?: boolean };
          if (Platform.OS === 'web' && ev.key === 'Enter' && !ev.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        blurOnSubmit={false}
        submitBehavior="submit"
        returnKeyType="send"
        accessibilityLabel="Message to Nemo"
        style={styles.input}
      />
      <Animated.View style={btn}>
        <Pressable onPress={send} disabled={!ready} accessibilityRole="button" accessibilityLabel="Send" style={[styles.send, !ready && styles.sendOff]}>
          <Icon name="arrow" size={20} color={ready ? 'textOnAccent' : 'textFaint'} strokeWidth={2.4} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = themed(() => ({
  box: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingLeft: space.lg, paddingRight: 6, paddingVertical: 6, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  input: { flex: 1, minWidth: 0, maxHeight: 120, fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 22, color: colors.text, paddingVertical: 10 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  sendOff: { backgroundColor: colors.surfaceSunken },
}));
