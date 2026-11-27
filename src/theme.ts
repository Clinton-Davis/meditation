// Warm direction (design/looks.html, direction B): deep browns, amber accent,
// Fraunces for names and big numbers, Nunito Sans for everything else.
import type { TextStyle } from 'react-native';

export const colors = {
  bg: '#1A1310',
  bgGlow: '#2B1D15', // top of the background's radial glow
  surface: '#251A14', // cards, list rows
  surfaceRaised: '#30221A', // pressed rows, inputs
  border: '#3A2B22',
  track: '#3A2B22', // empty part of progress bars and rings
  text: '#F2E6D8',
  muted: '#A8937F',
  accent: '#E3A857',
  onAccent: '#2A1A0E',
  danger: '#E07B62',
};

// Embedded with the expo-font config plugin (app.json); on Android the family is the file name.
export const fonts = {
  display: 'Fraunces_400Regular',
  displayBold: 'Fraunces_600SemiBold',
  body: 'NunitoSans_400Regular',
  bodySemi: 'NunitoSans_600SemiBold',
  bodyBold: 'NunitoSans_700Bold',
};

export const type = {
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, color: colors.text },
  heading: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.text },
  name: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, color: colors.text },
  clock: { fontFamily: fonts.display, fontSize: 44, lineHeight: 52, color: colors.text, fontVariant: ['tabular-nums'] },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.text },
  label: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted, fontVariant: ['tabular-nums'] },
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 16, color: colors.muted, letterSpacing: 1.4, textTransform: 'uppercase' },
  mono: { fontFamily: 'monospace', fontSize: 12, lineHeight: 17, color: colors.muted },
} satisfies Record<string, TextStyle>;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { row: 20, card: 24, pill: 999 };

// Large targets so the app is usable half awake (PRD section 1).
export const touch = { min: 56, primary: 80 };

export const glow = {
  soft: '0 0 18px -2px rgba(227, 168, 87, 0.45)',
  strong: '0 0 32px -4px rgba(227, 168, 87, 0.55)',
};
