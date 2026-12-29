import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Tema Lima Vivo: cada turno tem o seu cartão de ponto, e o lima marca só o que está a decorrer ou é a ação principal.
// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#fafbf5",
    foreground: "#18220f",
    card: "#ffffff",
    cardForeground: "#18220f",
    primary: "#84b93c",
    primaryForeground: "#18220f",
    secondary: "#edf2e3",
    secondaryForeground: "#3e5a1a",
    muted: "#f2f5ea",
    mutedForeground: "#5b6650",
    destructive: "#c8281f",
    destructiveForeground: "#ffffff",
    border: "#e2e8d8",
    input: "#edf1e4",
  },
  dark: {
    background: "#0e130a",
    foreground: "#f2f4ec",
    card: "#1a2113",
    cardForeground: "#f2f4ec",
    primary: "#88bb44",
    primaryForeground: "#18220f",
    secondary: "#242c1b",
    secondaryForeground: "#c9e3a0",
    muted: "#242c1b",
    mutedForeground: "#a3ad96",
    destructive: "#ff6b5e",
    destructiveForeground: "#1a0503",
    border: "#2e3724",
    input: "#242c1b",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
