# The design system is plain StyleSheet over typed tokens, with no styling library

The Expo app's design system (#103) is a typed token module and a `useTheme` hook in `core/ui`, consumed through React Native's own `StyleSheet`. Light and dark come from `useColorScheme`, right-to-left from start/end style keys, and breakpoints and core components are written by hand. No styling or component library is added. We chose this because the app runs on Expo 58 and React Native 0.88, where a third-party native module's support is a risk the P1 critical path cannot absorb. The app's unit tests map `react-native` to `react-native-web`, which plain StyleSheet keeps working untouched. And when the system was built the app had no styling dependency to migrate off, only six colour literals.

## Considered Options

- **Unistyles**: themes, breakpoints and runtime theme switching built in, but it is a native module whose support on React Native 0.88 was unverified, and it needs development builds.
- **NativeWind**: `dark:` and `rtl:` variants and strong web output, but it adds Babel and Metro configuration, moves the tokens into Tailwind's config and turns every style into a class string.
- **React Native Paper**: most components ready-made with theming and RTL, but the look is tied to Material 3, which narrows the owner's visual direction to palette and type.

## Consequences

- Every component in `core/ui` is the team's to write and keep, including ones a kit would have given for free, such as a switch, a select, a sheet or a checkbox.
- A later move to a library replaces `core/ui`'s internals only, as long as features keep importing tokens and components from its entry points and never write a colour, spacing or type size of their own.
