// HisaabKitab – design tokens (section 7 of CLAUDE.md)
// Do NOT add colours that are not listed here.

export const Colors = {
  background:  '#F4F5F1',
  surface:     '#FFFFFF',
  ink:         '#14201B',
  muted:       '#5B6761',
  line:        '#E1E5DF',
  inputBorder: '#8C968F',
  primary:     '#0E3B2E',
  accent:      '#CFE86A',

  received:    '#1B4FBF',
  receivedBg:  '#E6EDFB',
  returned:    '#A8480A',
  returnedBg:  '#FBEBDD',
  settled:     '#1D5A44',
  settledBg:   '#E4EFE9',

  // used inside the primary hero card
  heroSubtext: '#B9CFC5',
  heroDivider: '#2A5648',
} as const;

export const FontFamily = {
  heading: 'BricolageGrotesque_700Bold',
  body:    'Manrope_400Regular',
  medium:  'Manrope_500Medium',
  semibold:'Manrope_600SemiBold',
  bold:    'Manrope_700Bold',
  extrabold:'Manrope_800ExtraBold',
} as const;

export const Radius = {
  sm:   12,
  md:   14,
  lg:   18,
  xl:   20,
  card: 24,
  pill: 28,
} as const;

export const Spacing = {
  xs:  4,
  sm:  8,
  md:  12,
  lg:  16,
  xl:  20,
  xxl: 24,
  xxxl:28,
} as const;

export const ButtonHeight = 56; // px, fully rounded
export const TouchMin    = 44; // minimum touch target
