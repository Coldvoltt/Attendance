export const colors = {
  background: {
    primary: '#0a0a1a',
    secondary: '#12122a',
    gradient: ['#0a0a1a', '#1a1040', '#0a0a1a'] as const,
  },
  glass: {
    background: 'rgba(255, 255, 255, 0.08)',
    backgroundLight: 'rgba(255, 255, 255, 0.12)',
    border: 'rgba(255, 255, 255, 0.15)',
    borderLight: 'rgba(255, 255, 255, 0.25)',
  },
  text: {
    primary: '#ffffff',
    secondary: 'rgba(255, 255, 255, 0.7)',
    tertiary: 'rgba(255, 255, 255, 0.4)',
  },
  accent: {
    primary: '#7c5cfc',
    secondary: '#5c9cfc',
    gradient: ['#7c5cfc', '#5c9cfc'] as const,
    success: '#4cefa0',
    danger: '#fc5c5c',
    warning: '#fcbc5c',
  },
  overlay: {
    faceBox: '#7c5cfc',
    faceBoxNew: '#4cefa0',
    faceAnalyzing: '#fcbc5c',
    faceCounted: '#4cefa0',
    faceRecognized: '#fc5c5c',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  round: 9999,
};

export const typography = {
  largeTitle: {
    fontSize: 48,
    fontWeight: '700' as const,
    letterSpacing: -1,
  },
  title: {
    fontSize: 28,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
  },
  counter: {
    fontSize: 96,
    fontWeight: '800' as const,
    letterSpacing: -2,
  },
};

export const shadows = {
  glass: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  glow: {
    shadowColor: '#7c5cfc',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 12,
  },
};
