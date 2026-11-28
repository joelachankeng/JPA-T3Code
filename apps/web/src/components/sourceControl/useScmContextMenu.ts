/**
 * Right-click menus for Source Control rows: native in desktop, DOM fallback in
 * the browser, and null (no menu) when no host is available.
 */
import type { ContextMenuItem } from "@t3tools/contracts";
import { useCallback } from "react";

import { readLocalApi } from "~/localApi";

export function useScmContextMenu() {
  // oxlint-disable-next-line t3code/no-manual-memo -- dropping it makes this hookless (no-hookless-use-function); renaming would touch every SCM caller
  return useCallback(
    <T extends string>(
      items: readonly ContextMenuItem<T>[],
      position: { readonly x: number; readonly y: number },
    ): Promise<T | null> => {
      const api = readLocalApi();
      if (!api) return Promise.resolve(null);
      return api.contextMenu.show(items, position);
    },
    [],
  );
}
