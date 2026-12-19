import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { space, themed } from '@/theme';

/** "Already have an account? Sign in"-style link between the two auth screens. */
export function SwitchLink({ prompt, action, onPress }: { prompt: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.row}>
      <Text variant="body" color="textMuted">
        {prompt}{' '}
      </Text>
      <Pressable
        onPress={() => {
          haptics.tap();
          onPress();
        }}
        hitSlop={10}
        accessibilityRole="link"
      >
        <Text variant="bodyStrong" color="accent">
          {action}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: space.sm },
}));
