import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '@/components/ui';
import { nemoPoses } from '@/components/nemo';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { TAB_BAR_HEIGHT } from '@/lib/layout';
import { colors, radius, space, themed } from '@/theme';

type TabMeta = { label: string; icon: IconName | 'nemo' };
const TABS: Record<string, TabMeta> = {
  home: { label: 'Home', icon: 'home' },
  money: { label: 'Money', icon: 'wallet' },
  nemo: { label: 'Ask Nemo', icon: 'nemo' },
  profile: { label: 'You', icon: 'user' },
};

/** Floating, icon-only bar: Home · Money · ＋ · Nemo · You. */
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="money" />
      <Tabs.Screen name="nemo" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const item = (index: number) => {
    const route = state.routes[index];
    const meta = route && TABS[route.name];
    if (!meta) return null;
    return (
      <TabItem
        key={route.key}
        meta={meta}
        focused={state.index === index}
        onPress={() => {
          if (state.index === index) return;
          haptics.select();
          navigateToTab(route.key);
        }}
      />
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, space.sm) + space.sm }]}>
      <View style={styles.bar}>
        {item(0)}
        {item(1)}
        <Pressable
          onPress={() => {
            haptics.press();
            router.push(flow.addTransaction());
          }}
          accessibilityRole="button"
          accessibilityLabel="Add a transaction"
          style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
        >
          <Icon name="plus" size={24} color="textOnAccent" strokeWidth={2.6} />
        </Pressable>
        {item(2)}
        {item(3)}
      </View>
    </View>
  );
}

const NEMO_ART = nemoPoses.wave;

function TabItem({ meta, focused, onPress }: { meta: TabMeta; focused: boolean; onPress: () => void }) {
  const pill = useAnimatedStyle(() => ({
    opacity: withTiming(focused ? 1 : 0, { duration: 180 }),
    transform: [{ scale: withSpring(focused ? 1 : 0.5, { damping: 15, stiffness: 240 }) }],
  }));
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(focused ? 1.06 : 1, { damping: 14, stiffness: 260 }) }] }));
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={meta.label} hitSlop={4} style={styles.item}>
      <Animated.View style={[styles.pill, pill]} />
      <Animated.View style={[styles.iconTop, lift]}>
        {meta.icon === 'nemo' ? (
          <Image source={NEMO_ART.source} style={[styles.nemo, !focused && styles.nemoIdle]} fadeDuration={0} />
        ) : (
          <Icon name={meta.icon} size={23} color={focused ? 'textOnNemo' : 'textOnInk'} strokeWidth={focused ? 2.3 : 1.9} />
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = themed(() => ({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: TAB_BAR_HEIGHT,
    paddingHorizontal: space.sm,
    gap: space.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  item: { width: 56, height: 48, alignItems: 'center', justifyContent: 'center' },
  pill: { ...StyleSheet.absoluteFill, zIndex: 0, borderRadius: radius.pill, backgroundColor: colors.nemo },
  iconTop: { zIndex: 1 },
  nemo: { width: 30 * (NEMO_ART.width / NEMO_ART.height), height: 30 },
  nemoIdle: { opacity: 0.9 },
  add: { width: 48, height: 48, borderRadius: 24, marginHorizontal: space.xs, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  addPressed: { backgroundColor: colors.accentPressed, transform: [{ scale: 0.93 }] },
}));
