// react-native-web ships no types; this declares the one export core/ui reads.
declare module 'react-native-web' {
  export function useLocaleContext(): {
    direction: 'ltr' | 'rtl';
    locale?: string;
  };
}
