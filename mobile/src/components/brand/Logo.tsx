import { Image, View } from 'react-native';
import { nemoPoses } from '@/components/nemo';
import { space, themed } from '@/theme';
import { Wordmark } from './Wordmark';

type LogoProps = {
  /** Height of the Nemo mark; the wordmark scales with it. */
  size?: number;
  /** Mark only, no "nemo" text (tight spots, avatars). */
  markOnly?: boolean;
};

/** Brand lockup: the official waving Nemo + the "nemo" wordmark. Static, for headers. */
export function Logo({ size = 32, markOnly = false }: LogoProps) {
  const art = nemoPoses.wave;
  const width = (size * art.width) / art.height;
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="Nemo">
      <Image source={art.source} style={{ width, height: size }} fadeDuration={0} />
      {!markOnly && <Wordmark size={size * 0.78} />}
    </View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
}));
