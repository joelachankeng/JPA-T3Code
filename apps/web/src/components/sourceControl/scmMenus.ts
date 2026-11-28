/**
 * The right-click menu for a changed file, mirroring VS Code's git and GitLens
 * groups. Items that could only fail for this file are dropped.
 */
import type { ContextMenuItem, ScmFileEntry } from "@t3tools/contracts";
import { msg } from "gt-react";

import { m } from "~/i18n/messages";

import { canOpenFile, headPathOf } from "./sourceControlPanel.logic";

export type ScmFileMenuGroup = "merge" | "staged" | "changes";

export type ScmFileMenuId =
  | "open-changes"
  | "open-changes-with"
  | "compare-revision"
  | "compare-ref"
  | "open-file"
  | "open-head"
  | "open-on-remote"
  | "remote-open"
  | "remote-open-from"
  | "file-history"
  | "history"
  | "history-graph"
  | "history-visual"
  | "history-quick"
  | "open-timeline"
  | "discard"
  | "stage"
  | "unstage"
  | "stash"
  | "gitignore"
  | "accept-ours"
  | "accept-theirs"
  | "reveal-os"
  | "reveal-files"
  | "share"
  | "remote-copy"
  | "remote-copy-from"
  | "copy-patch"
  | "copy-path";

type Item = ContextMenuItem<ScmFileMenuId>;

/** Mark the first item of each block so the blocks read as VS Code's groups. */
function blocks(...groups: ReadonlyArray<ReadonlyArray<Item>>): Item[] {
  return groups
    .filter((group) => group.length > 0)
    .flatMap((group, index) =>
      group.map((item, position) =>
        index > 0 && position === 0 ? { ...item, separatorBefore: true } : item,
      ),
    );
}

export function fileMenuItems(input: {
  readonly group: ScmFileMenuGroup;
  readonly entry: Pick<ScmFileEntry, "path" | "previousPath" | "index" | "worktree">;
  /** The repository has a remote whose web address can be worked out. */
  readonly hasRemote: boolean;
  /** Platform wording such as "Reveal in File Explorer", or null when the host cannot reveal. */
  readonly revealInFileManagerLabel: string | null;
}): Item[] {
  const { group, entry } = input;
  const onDisk = canOpenFile(entry);
  const inHead = headPathOf(entry) !== null;
  // A file the host has never had has no page to open or link to.
  const onRemote = input.hasRemote && inHead;

  const openChangesWith: Item = {
    id: "open-changes-with",
    label: m(msg("Open Changes with")),
    children: [
      { id: "compare-revision", label: m(msg("Open Changes with Revision…")) },
      { id: "compare-ref", label: m(msg("Open Changes with Branch or Tag…")) },
    ],
  };
  const openOnRemote: Item = {
    id: "open-on-remote",
    label: m(msg("Open on Remote (Web)")),
    children: [
      { id: "remote-open", label: m(msg("Open File on Remote")) },
      { id: "remote-open-from", label: m(msg("Open File on Remote From…")) },
    ],
  };
  const navigation: Item[] =
    group === "merge"
      ? [
          openChangesWith,
          ...(onDisk ? [{ id: "open-file", label: m(msg("Open File")) } as const] : []),
          ...(onRemote ? [openOnRemote] : []),
        ]
      : [
          { id: "open-changes", label: m(msg("Open Changes")) },
          openChangesWith,
          ...(onDisk ? [{ id: "open-file", label: m(msg("Open File")) } as const] : []),
          ...(inHead ? [{ id: "open-head", label: m(msg("Open File (HEAD)")) } as const] : []),
          ...(onRemote ? [openOnRemote] : []),
        ];

  const history: Item[] = [
    {
      id: "file-history",
      label: m(msg("File History", { $context: "submenu of file history actions" })),
      children: [
        { id: "history", label: m(msg("Open File History")) },
        { id: "history-graph", label: m(msg("Open File History in Commit Graph")) },
        { id: "history-visual", label: m(msg("Open Visual File History")) },
        { id: "history-quick", label: m(msg("Quick Open File History")), separatorBefore: true },
      ],
    },
    { id: "open-timeline", label: m(msg("Open Timeline")), icon: "clock" },
  ];

  const modification: Item[] =
    group === "staged"
      ? [
          { id: "unstage", label: m(msg("Unstage Changes")) },
          { id: "stash", label: m(msg("Stash Changes…")) },
        ]
      : group === "merge"
        ? [
            { id: "accept-ours", label: m(msg("Accept Current Change")) },
            { id: "accept-theirs", label: m(msg("Accept Incoming Change")) },
            { id: "stage", label: m(msg("Stage Changes")) },
          ]
        : [
            { id: "discard", label: m(msg("Discard Changes")) },
            { id: "stage", label: m(msg("Stage Changes")) },
            { id: "stash", label: m(msg("Stash Changes…")) },
            { id: "gitignore", label: m(msg("Add to .gitignore")) },
          ];

  const view: Item[] = [
    ...(input.revealInFileManagerLabel && onDisk
      ? [{ id: "reveal-os", label: input.revealInFileManagerLabel } as const]
      : []),
    ...(onDisk ? [{ id: "reveal-files", label: m(msg("Reveal in Explorer View")) } as const] : []),
  ];

  const share: Item[] = onRemote
    ? [
        {
          id: "share",
          label: m(msg("Share", { $context: "submenu of share actions" })),
          children: [
            { id: "remote-copy", label: m(msg("Copy Remote File URL")) },
            { id: "remote-copy-from", label: m(msg("Copy Remote File URL From…")) },
          ],
        },
      ]
    : [];

  const copy: Item[] =
    group === "merge"
      ? [{ id: "copy-path", label: m(msg("Copy Relative Path")) }]
      : [
          { id: "copy-patch", label: m(msg("Copy Changes (Patch)")) },
          { id: "copy-path", label: m(msg("Copy Relative Path")) },
        ];

  return blocks(navigation, history, modification, view, share, copy);
}

/** Every id a menu offers, submenus included, for checking what a file is offered. */
export function menuIds(items: ReadonlyArray<ContextMenuItem<ScmFileMenuId>>): ScmFileMenuId[] {
  return items.flatMap((item) => [item.id, ...menuIds(item.children ?? [])]);
}
