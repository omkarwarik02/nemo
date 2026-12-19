/**
 * Nemo's official character art (from the hackathon brief), cut out onto
 * transparent PNGs in assets/nemo/. The art is raster, so expressions are
 * built from a *pose* (which image) + motion + small overlays (blink lids,
 * sparkles, thought dots, sweat drop) drawn on top.
 *
 * All measurements are in the source image's pixels, taken from the cutouts.
 */
import type { ImageSourcePropType } from 'react-native';

export type NemoExpression = 'idle' | 'happy' | 'thinking' | 'celebrating' | 'concerned';
export type NemoPose = 'wave' | 'jar';

type Eye = { cx: number; cy: number; rx: number; ry: number; lid: string };

export type PoseArt = {
  source: ImageSourcePropType;
  width: number;
  height: number;
  /** Bounding box of the body (arms/sparkles excluded where they stick out). */
  body: { x0: number; y0: number; x1: number; y1: number };
  eyes: [Eye, Eye];
};

export const poses: Record<NemoPose, PoseArt> = {
  wave: {
    source: require('../../../assets/nemo/nemo-wave.png'),
    width: 452,
    height: 342,
    body: { x0: 12, y0: 6, x1: 408, y1: 335 },
    eyes: [
      { cx: 135, cy: 151, rx: 27, ry: 25, lid: '#C6F9E5' },
      { cx: 267, cy: 140.5, rx: 26, ry: 26.5, lid: '#C8FBE8' },
    ],
  },
  jar: {
    source: require('../../../assets/nemo/nemo-jar.png'),
    width: 458,
    height: 402,
    body: { x0: 35, y0: 8, x1: 420, y1: 395 },
    eyes: [
      { cx: 172, cy: 151, rx: 31, ry: 30, lid: '#C6F5E3' },
      { cx: 305.5, cy: 122, rx: 27, ry: 29, lid: '#BFF3E0' },
    ],
  },
};

/**
 * Layout rule shared with the generated app icon / splash image
 * (so the native splash lines up with <Nemo> exactly):
 * body width = 86% of the box, feet at 92% of the box height, centred on the body.
 */
export const BODY_WIDTH = 0.86;
export const FEET_Y = 0.92;

export function placePose(pose: PoseArt, box: number) {
  const s = (box * BODY_WIDTH) / (pose.body.x1 - pose.body.x0);
  return {
    scale: s,
    width: pose.width * s,
    height: pose.height * s,
    left: box / 2 - ((pose.body.x0 + pose.body.x1) / 2) * s,
    top: box * FEET_Y - pose.body.y1 * s,
  };
}

/**
 * Which pose each expression uses. Waving = Nemo talking to you (hello, thinking,
 * a heads-up). The jar = money wins: under budget, savings, goals reached.
 */
export const poseFor: Record<NemoExpression, NemoPose> = {
  idle: 'wave',
  happy: 'jar',
  thinking: 'wave',
  celebrating: 'jar',
  concerned: 'wave',
};

/** Colours sampled from the art, for overlays and UI tints. */
export const NEMO = {
  mint: '#8DEBD3',
  deep: '#1FA28C',
  gold: '#F2C443',
  blush: '#F7A7A0',
  ink: '#2A1A12',
} as const;

export const SPARKLE_PATH = 'M10 0 L12.4 7.6 L20 10 L12.4 12.4 L10 20 L7.6 12.4 L0 10 L7.6 7.6 Z';
export const DROP_PATH = 'M10 0 Q18 12 18 17 A8 8 0 0 1 2 17 Q2 12 10 0 Z';
