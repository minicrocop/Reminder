import {
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { theme } from '@/constants/theme';

export type { TextInputProps, TextProps };

export function Text({ style, ...props }: TextProps) {
  return <RNText {...props} style={[styles.font, style]} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={[styles.font, style]} />;
}

const styles = StyleSheet.create({
  font: {
    fontFamily: theme.fontFamily,
  },
});
