/**
 * Building blocks for the settings screens: a back header, labelled groups
 * of rows, tappable rows and toggle rows. Rows sit in one sunken panel per
 * group and are separated by space, not lines.
 */
import type { ReactNode } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Icon, Text, type IconName } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { flow, goBack } from '@/lib/flow';
import { colors, radius, space, themed } from '@/theme';

export function SettingsHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.header}>
      <Pressable onPress={() => goBack(flow.profile)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
        <Icon name="back" size={22} />
      </Pressable>
      <Text variant="title" style={styles.title}>
        {title}
      </Text>
      {subtitle && (
        <Text variant="body" color="textMuted">
          {subtitle}
        </Text>
      )}
    </View>
  );
}

export function Group({ label, children, note }: { label?: string; children: ReactNode; note?: string }) {
  return (
    <View style={styles.group}>
      {label && (
        <Text variant="label" color="textMuted" style={styles.groupLabel}>
          {label}
        </Text>
      )}
      <View style={styles.panel}>{children}</View>
      {note && (
        <Text variant="caption" color="textFaint" style={styles.note}>
          {note}
        </Text>
      )}
    </View>
  );
}

type RowProps = {
  icon: IconName;
  label: string;
  detail?: string;
  value?: string;
  onPress?: () => void;
  tone?: 'default' | 'danger';
  chevron?: boolean;
};

export function Row({ icon, label, detail, value, onPress, tone = 'default', chevron = true }: RowProps) {
  const danger = tone === 'danger';
  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        onPress?.();
      }}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={[label, value, detail].filter(Boolean).join('. ')}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={[styles.iconWrap, danger && styles.iconDanger]}>
        <Icon name={icon} size={19} color={danger ? 'negative' : 'text'} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong" color={danger ? 'negative' : 'text'}>
          {label}
        </Text>
        {detail && (
          <Text variant="caption" color="textMuted">
            {detail}
          </Text>
        )}
      </View>
      {value && (
        <Text variant="body" color="textMuted">
          {value}
        </Text>
      )}
      {chevron && onPress && <Icon name="chevronRight" size={18} color="textFaint" />}
    </Pressable>
  );
}

type ToggleProps = { icon: IconName; label: string; detail?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean };

export function ToggleRow({ icon, label, detail, value, onChange, disabled }: ToggleProps) {
  return (
    <View style={[styles.row, disabled && styles.disabled]}>
      <View style={styles.iconWrap}>
        <Icon name={icon} size={19} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{label}</Text>
        {detail && (
          <Text variant="caption" color="textMuted">
            {detail}
          </Text>
        )}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={(v) => {
          haptics.select();
          onChange(v);
        }}
        trackColor={{ false: colors.textFaint, true: colors.nemoDeep }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.textFaint}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1, gap: 2 },
  header: { gap: space.sm, marginTop: space.sm, marginBottom: space.xl },
  back: { width: 40, height: 40, marginLeft: -8, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: space.xs },
  group: { marginBottom: space.xl },
  groupLabel: { marginBottom: space.sm, marginLeft: space.xs },
  panel: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: space.xs, borderWidth: 1, borderColor: colors.border },
  note: { marginTop: space.sm, marginHorizontal: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 60 },
  rowPressed: { backgroundColor: colors.surfaceSunken },
  disabled: { opacity: 0.45 },
  iconWrap: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.surfaceSunken, alignItems: 'center', justifyContent: 'center' },
  iconDanger: { backgroundColor: colors.negativeSoft },
}));
