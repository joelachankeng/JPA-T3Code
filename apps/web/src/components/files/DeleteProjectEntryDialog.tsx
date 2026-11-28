import { T, useGT } from "gt-react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";

export interface DeleteProjectEntryTarget {
  readonly relativePath: string;
  readonly isDirectory: boolean;
}

/** Confirms deleting a workspace file or folder, which bypasses any trash or recycle bin. */
export function DeleteProjectEntryDialog({
  target,
  onClose,
  confirm,
}: {
  /** Null while the dialog is closed. */
  readonly target: DeleteProjectEntryTarget | null;
  readonly onClose: () => void;
  /** Deletes the entry, resolving with a message when it could not. */
  readonly confirm: (target: DeleteProjectEntryTarget) => Promise<string | null>;
}) {
  const gt = useGT();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Outlives `target` so the closing dialog keeps its text.
  const [shown, setShown] = useState<DeleteProjectEntryTarget | null>(null);
  if (target !== null && target !== shown) {
    setShown(target);
    setError(null);
    setPending(false);
  }

  const handleConfirm = async () => {
    if (target === null) return;
    setError(null);
    setPending(true);
    const message = await confirm(target);
    setPending(false);
    if (message !== null) {
      setError(message);
      return;
    }
    onClose();
  };

  const name = shown?.relativePath.split("/").at(-1) ?? "";
  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {shown?.isDirectory
              ? gt("Delete folder {name}?", { name })
              : gt("Delete file {name}?", { name })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {shown?.isDirectory
              ? gt(
                  "{path} and everything inside it will be permanently deleted. This skips the trash and cannot be undone here.",
                  { path: shown.relativePath },
                )
              : gt(
                  "{path} will be permanently deleted. This skips the trash and cannot be undone here.",
                  { path: shown?.relativePath ?? "" },
                )}
          </AlertDialogDescription>
          {error ? <p className="text-destructive text-sm">{error}</p> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" disabled={pending} />}>
            <T>Cancel</T>
          </AlertDialogClose>
          <Button variant="destructive" disabled={pending} onClick={() => void handleConfirm()}>
            {pending ? gt("Deleting…") : gt("Delete")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
