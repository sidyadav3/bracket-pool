import { useSyncExternalStore } from "react";

// The logic lives in public/theme.js so it can run before the first paint.
const theme = window.pmTheme;
export const useTheme = () => useSyncExternalStore(theme.subscribe, theme.get);
export const toggleTheme = () => theme.toggle();
