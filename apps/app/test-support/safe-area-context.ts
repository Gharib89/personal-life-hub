// react-native-safe-area-context's entry cannot load on Node: a stand-in gives every screen zero insets, as a
// browser window has.
export const useSafeAreaInsets = () => ({
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
});
