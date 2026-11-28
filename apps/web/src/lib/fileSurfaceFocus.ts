export const FILE_SURFACE_FOCUS_ATTRIBUTE = "data-file-surface";

// Lets the global handler leave `mod+f`/`mod+h` to file find. The explorer aside is
// deliberately outside the marked pane (it has its own filter). Shadow-root focus
// counts because `document.activeElement` stops at the host, which is in the pane.
export function isFileSurfaceFocused(): boolean {
  const activeElement = document.activeElement;
  if (!(activeElement instanceof HTMLElement)) return false;
  if (!activeElement.isConnected) return false;
  return activeElement.closest(`[${FILE_SURFACE_FOCUS_ATTRIBUTE}]`) !== null;
}
