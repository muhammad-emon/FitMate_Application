import { Platform, StatusBar } from 'react-native';

// FitMate Design System — generated with UI/UX Pro Max guidelines
// Dark athletic obsidian canvas + high-contrast typography + Energy Orange & Emerald accents
export const COLORS = {
  // Surfaces & Backgrounds (clear elevation hierarchy)
  bgPrimary:    '#0B1117',  // Deep obsidian canvas
  bgSecondary:  '#131C26',  // Primary card surface
  bgElevated:   '#1A2634',  // Elevated / modal / active card
  bgInner:      '#0E161F',  // Inputs & nested wells

  // Brand Accents (Athletic Energy Orange + FitMate Emerald)
  accent:       '#10B981',  // Primary emerald (success, health, active)
  accentLight:  '#34D399',
  accentDark:   '#059669',
  accentBg:     '#10B98120',
  secondary:    '#F97316',  // Energy orange (CTA, heat, workouts)
  secondaryLight: '#FB923C',
  secondaryBg:  '#F9731620',

  // Typography (WCAG AA >= 4.5:1 contrast on dark surfaces)
  textPrimary:   '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted:     '#94A3B8',
  textDim:       '#64748B',
  onAccent:      '#07130E',
  onSecondary:   '#0F172A',

  // Borders & Dividers (clearly visible in dark mode)
  border:        '#243244',
  borderSubtle:  '#1A2534',
  borderActive:  '#10B981',

  // Semantic Status Colors
  success: '#22C55E',
  error:   '#EF4444',
  warning: '#F59E0B',
  info:    '#38BDF8',
  purple:  '#A78BFA',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const RADIUS = {
  sm: 8,
  md: 11,
  lg: 15,
  xl: 18,
  full: 999,
};

export const ICON_SIZE = {
  sm: 16,
  md: 20,
  lg: 24,
};

// Safe top padding so Android status bar / notch never clips headers
export const SAFE_TOP = Platform.OS === 'android'
  ? (StatusBar.currentHeight || 24) + 16
  : 56;
