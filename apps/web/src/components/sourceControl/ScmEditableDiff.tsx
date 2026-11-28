/**
 * The diff with its working tree side open for typing. Only the working tree is
 * backed by a file on disk. Edits are held until the header's save control writes them.
 */
import { Editor } from "@pierre/diffs/edit";
import type { EditorFactory, EditorOptions } from "@pierre/diffs/edit";
import { EditProvider, FileDiff as PierreFileDiff } from "@pierre/diffs/react";
import type { FileDiffEditChangeHandler } from "@pierre/diffs/react";
import type { FileDiffContentsLoader, FileDiffMetadata, FileDiffOptions } from "@pierre/diffs";
import type { EnvironmentId } from "@t3tools/contracts";
import { useEffect, useRef, useState } from "react";

import { resolveFileDiffPath } from "~/lib/diffRendering";
import { projectEnvironment } from "~/state/projects";
import { useAtomCommand } from "~/state/use-atom-command";

/** Distinguishes one edit session's document from the next one's. */
let sessionCount = 0;

/** The provider only supplies the constructor; the diff carries the options. */
const createScmEditor: EditorFactory<undefined, undefined> = (editorType, options, editStateKey) =>
  new Editor(editorType, options, editStateKey);

/** Where an edit lands, and the two sides the editor opens against. */
export type ScmEditTarget = {
  readonly environmentId: EnvironmentId;
  /** The project directory the write is relative to. */
  readonly cwd: string;
  readonly relativePath: string;
  readonly oldContents: string;
  readonly newContents: string;
};

/** Lets the panel header drive the editor it does not own. */
export type ScmEditSession = {
  /** Writes the buffer. Resolves false when the write failed. */
  readonly save: () => Promise<boolean>;
  /** Puts the text back to what was last written to the file. */
  readonly revert: () => void;
};

type ScmEditableDiffProps = {
  readonly files: ReadonlyArray<FileDiffMetadata>;
  readonly options: FileDiffOptions<undefined, undefined>;
  readonly target: ScmEditTarget;
  /** Fires only when the buffer crosses between matching the file and not. */
  readonly onDirtyChange: (dirty: boolean) => void;
  readonly onSession: (session: ScmEditSession | null) => void;
  readonly onSavingChange: (saving: boolean) => void;
};

export function ScmEditableDiff({
  files,
  options,
  target,
  onDirtyChange,
  onSession,
  onSavingChange,
}: ScmEditableDiffProps) {
  // Taken once on mount: fresh hunks or text mid-session tear Pierre's session
  // down and drop the caret. The caller remounts with a new key for a new document.
  const [opened] = useState(() => ({
    files,
    oldFile: { name: target.relativePath, contents: target.oldContents },
    newFile: {
      name: target.relativePath,
      contents: target.newContents,
      // Carries the session count: a key reused after a remount hands the
      // previous document back, so discarding would restore the dropped edits.
      cacheKey: `scm-edit:${target.environmentId}:${target.cwd}:${target.relativePath}:${(sessionCount += 1)}`,
    },
  }));

  const [dirty, setDirty] = useState(false);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reports dirty transitions to the panel header that owns save/discard
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  // Kept off React state: re-rendering on every keystroke would repaint the
  // whole diff. `saved` is what the file last held; `editor` is the live
  // document handle reverting needs, filled in when the session attaches.
  const sessionRef = useRef({
    buffer: { contents: opened.newFile.contents, saved: opened.newFile.contents },
    editor: null as Editor<"file-diff", undefined, undefined> | null,
  });

  const editorOptions: EditorOptions<"file-diff", undefined, undefined> = {
    onAttach: (editor) => {
      sessionRef.current.editor = editor;
    },
  };

  const onEditChange: FileDiffEditChangeHandler<undefined, undefined> = (event) => {
    const session = sessionRef.current;
    session.buffer.contents = event.file.contents;
    setDirty(event.file.contents !== session.buffer.saved);
  };

  const writeFile = useAtomCommand(projectEnvironment.writeFile);
  const { environmentId, cwd, relativePath } = target;
  const save = async () => {
    onSavingChange(true);
    const session = sessionRef.current;
    const written = session.buffer.contents;
    try {
      const result = await writeFile({
        environmentId,
        input: { cwd, relativePath, contents: written },
      });
      if (result._tag !== "Success") return false;
      session.buffer.saved = written;
      // Anything typed while the write was in flight still counts as unsaved.
      setDirty(session.buffer.contents !== written);
      return true;
    } finally {
      onSavingChange(false);
    }
  };

  // Revert through the editor, not a remount: a recycled instance hands back the
  // edits being discarded. Replacing the whole range also keeps it undoable.
  const revert = () => {
    const session = sessionRef.current;
    const editor = session.editor;
    if (!editor) return;
    const current = editor.getText();
    const target = session.buffer.saved;
    if (current === target) return;
    const lines = current.split("\n");
    editor.applyEdits([
      {
        range: {
          start: { line: 0, character: 0 },
          end: { line: lines.length - 1, character: (lines[lines.length - 1] ?? "").length },
        },
        newText: target,
      },
    ]);
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers this editor's save/revert handle with the panel header until unmount
  useEffect(() => {
    onSession({ save, revert });
    return () => onSession(null);
  }, [onSession, revert, save]);

  // Editing needs both whole files, not just the hunks the patch carries.
  const loadDiffFiles: FileDiffContentsLoader = async () => ({
    oldFile: opened.oldFile,
    newFile: opened.newFile,
  });
  const editableOptions: FileDiffOptions<undefined, undefined> = { ...options, loadDiffFiles };

  return (
    <EditProvider createEditor={createScmEditor}>
      {opened.files.map((fileDiff) => (
        <PierreFileDiff
          key={resolveFileDiffPath(fileDiff)}
          fileDiff={fileDiff}
          options={editableOptions}
          editorOptions={editorOptions}
          // Retains this draft and its undo history; a remount gets a fresh key.
          editStateKey={opened.newFile.cacheKey}
          edit
          onEditChange={onEditChange}
        />
      ))}
    </EditProvider>
  );
}
