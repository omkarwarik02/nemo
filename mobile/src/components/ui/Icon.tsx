import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, type ColorName } from '@/theme';

/**
 * A small hand-picked icon set, drawn as 24×24 strokes so they match the
 * type weight. No icon font: fewer dependencies, and no emoji-as-icons.
 */
export type IconName = 'back' | 'close' | 'check' | 'mic' | 'keyboard' | 'edit' | 'arrow' | 'stop' | 'cloud' | 'file' | 'lock' | 'shield' | 'warning' | 'trash' | 'upload' | 'plus' | 'minus' | 'home' | 'wallet' | 'user' | 'target' | 'calendar' | 'chevronLeft' | 'chevronRight' | 'repeat' | 'pie' | 'bell' | 'moon' | 'sun' | 'phone' | 'download' | 'key' | 'logout' | 'info' | 'sparkle';

type IconProps = { name: IconName; size?: number; color?: ColorName; strokeWidth?: number };

export function Icon({ name, size = 22, color = 'text', strokeWidth = 2 }: IconProps) {
  const c = colors[color];
  const s = { stroke: c, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'back' && <Path d="M15 5l-7 7 7 7" {...s} />}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...s} />}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...s} />}
      {name === 'arrow' && <Path d="M5 12h14M13 6l6 6-6 6" {...s} />}
      {name === 'edit' && <Path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" {...s} />}
      {name === 'mic' && (
        <>
          <Rect x={9} y={3} width={6} height={11} rx={3} {...s} />
          <Path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M8.5 21h7" {...s} />
        </>
      )}
      {name === 'keyboard' && (
        <>
          <Rect x={3} y={6} width={18} height={12} rx={2.5} {...s} />
          <Path d="M7 10h.01M10.5 10h.01M14 10h.01M17 10h.01M8 14h8" {...s} />
        </>
      )}
      {name === 'file' && <Path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4" {...s} />}
      {name === 'lock' && (
        <>
          <Rect x={5} y={11} width={14} height={10} rx={2.5} {...s} />
          <Path d="M8 11V8a4 4 0 018 0v3" {...s} />
        </>
      )}
      {name === 'shield' && <Path d="M12 3l7 3v5.5c0 4.4-3 8.1-7 9.5-4-1.4-7-5.1-7-9.5V6l7-3zM9 12l2 2 4-4" {...s} />}
      {name === 'warning' && <Path d="M12 4l9 16H3l9-16zM12 10v4M12 17h.01" {...s} />}
      {name === 'trash' && <Path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" {...s} />}
      {name === 'upload' && <Path d="M12 16V4M7 9l5-5 5 5M5 20h14" {...s} />}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...s} />}
      {name === 'minus' && <Path d="M5 12h14" {...s} />}
      {name === 'bell' && <Path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15l1.5-2zM10 20.5a2.2 2.2 0 004 0" {...s} />}
      {name === 'moon' && <Path d="M19.5 14.5A7.5 7.5 0 019.5 4.5a7.5 7.5 0 1010 10z" {...s} />}
      {name === 'sun' && (
        <>
          <Circle cx={12} cy={12} r={4} {...s} />
          <Path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" {...s} />
        </>
      )}
      {name === 'phone' && (
        <>
          <Rect x={6.5} y={2.5} width={11} height={19} rx={2.5} {...s} />
          <Path d="M10.5 18.5h3" {...s} />
        </>
      )}
      {name === 'download' && <Path d="M12 4v12M7 11l5 5 5-5M5 20h14" {...s} />}
      {name === 'key' && (
        <>
          <Circle cx={8} cy={15} r={4.5} {...s} />
          <Path d="M11.2 11.8L20 3M16.5 6.5l2.5 2.5M14 9l2 2" {...s} />
        </>
      )}
      {name === 'logout' && <Path d="M14 4.5H6.5A1.5 1.5 0 005 6v12a1.5 1.5 0 001.5 1.5H14M10 12h10M16.5 8.5L20 12l-3.5 3.5" {...s} />}
      {name === 'info' && (
        <>
          <Circle cx={12} cy={12} r={9} {...s} />
          <Path d="M12 11v5.5M12 7.5h.01" {...s} />
        </>
      )}
      {name === 'sparkle' && <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z" {...s} />}
      {name === 'chevronLeft' && <Path d="M14.5 6l-6 6 6 6" {...s} />}
      {name === 'chevronRight' && <Path d="M9.5 6l6 6-6 6" {...s} />}
      {name === 'home' && <Path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 01-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 014 19v-8.5z" {...s} />}
      {name === 'wallet' && (
        <>
          <Path d="M4 7.5A2.5 2.5 0 016.5 5H17v3M4 7.5V17a2.5 2.5 0 002.5 2.5H20V8H6.5A2.5 2.5 0 014 5.5" {...s} />
          <Path d="M16 13.75h.01" {...s} strokeWidth={strokeWidth + 1.2} />
        </>
      )}
      {name === 'user' && (
        <>
          <Circle cx={12} cy={8.5} r={3.75} {...s} />
          <Path d="M4.5 20c1.2-3.6 4-5.25 7.5-5.25s6.3 1.65 7.5 5.25" {...s} />
        </>
      )}
      {name === 'target' && (
        <>
          <Circle cx={12} cy={12} r={8} {...s} />
          <Circle cx={12} cy={12} r={4} {...s} />
          <Circle cx={12} cy={12} r={0.6} {...s} />
        </>
      )}
      {name === 'calendar' && (
        <>
          <Rect x={4} y={5.5} width={16} height={14.5} rx={2.5} {...s} />
          <Path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" {...s} />
        </>
      )}
      {name === 'repeat' && <Path d="M17 3.5l3 3-3 3M20 6.5H8.5A4.5 4.5 0 004 11M7 20.5l-3-3 3-3M4 17.5h11.5A4.5 4.5 0 0020 13" {...s} />}
      {name === 'pie' && <Path d="M12 3.5a8.5 8.5 0 108.5 8.5H12V3.5zM15 3.8A8.5 8.5 0 0120.2 9H15V3.8z" {...s} />}
      {name === 'stop' && <Rect x={7} y={7} width={10} height={10} rx={2} fill={c} />}
      {name === 'cloud' && (
        <>
          <Path d="M7 18h10a4 4 0 00.6-7.95A6 6 0 006.2 9.1 4.5 4.5 0 007 18z" {...s} />
          <Circle cx={12} cy={14} r={0.01} {...s} />
        </>
      )}
    </Svg>
  );
}
