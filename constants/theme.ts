import { Platform } from 'react-native';

export const theme = {
  fontFamily: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  }) as string,
  bg: '#111715',
  card: '#17201B',
  cardRaised: '#1A231E',
  line: '#2C3A33',
  dash: '#3A4A42',
  text: '#ECF2EE',
  muted: '#A3AEA8',
  faint: '#8A9591',
  green: '#3AA37B',
  greenDeep: '#1D6B51',
  greenInk: '#04160C',
  orange: '#C4841C',
  yellow: '#D4B44A',
  danger: '#E07A6A',
  dangerBg: '#2A1C1A',
};
