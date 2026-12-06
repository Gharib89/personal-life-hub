// react-native-web writes a colour as rgba(r, g, b, 1.00), so a test compares a token's hex in that form.
export const rnWebColour = (hex: string) =>
  `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, 1.00)`;
