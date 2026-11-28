/** The in-panel diff header controls, modelled on the VS Code diff editor's title bar. */
import {
  ArrowDown,
  ArrowUp,
  Columns2Icon,
  FileText,
  PilcrowIcon,
  Rows3Icon,
  TextWrapIcon,
} from "lucide-react";
import { useGT } from "gt-react";

import { Button } from "~/components/ui/button";
import { Toggle } from "~/components/ui/toggle-group";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";

type ScmDiffToolbarProps = {
  /** Drives the change controls; a whitespace-only diff can render no runs. */
  readonly hasChanges: boolean;
  readonly diffStyle: "unified" | "split";
  readonly ignoreWhitespace: boolean;
  readonly wordWrap: boolean;
  /** Null for a whole-commit diff, which has no single file to open. */
  readonly openFilePath: string | null;
  readonly onOpenFile: (path: string) => void;
  readonly onGoToChange: (direction: "previous" | "next") => void;
  readonly onIgnoreWhitespaceChange: (ignore: boolean) => void;
  readonly onWordWrapChange: (wrap: boolean) => void;
  readonly onDiffStyleChange: (style: "unified" | "split") => void;
};

export function ScmDiffToolbar(props: ScmDiffToolbarProps) {
  const openFilePath = props.openFilePath;
  const split = props.diffStyle === "split";
  const gt = useGT();
  const openFileLabel = gt("Open file");
  const whitespaceLabel = props.ignoreWhitespace
    ? gt("Show whitespace differences")
    : gt("Ignore whitespace differences");
  const wrapLabel = props.wordWrap ? gt("Stop wrapping long lines") : gt("Wrap long lines");
  const layoutLabel = split ? gt("Switch to compact view") : gt("Switch to split view");
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost-muted"
              size="icon-xs"
              aria-label={openFileLabel}
              disabled={openFilePath === null}
              onClick={() => {
                if (openFilePath !== null) props.onOpenFile(openFilePath);
              }}
            />
          }
        >
          <FileText className="size-3.5" />
        </TooltipTrigger>
        <TooltipPopup side="bottom">
          {openFilePath === null ? gt("This diff covers several files") : openFileLabel}
        </TooltipPopup>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost-muted"
              size="icon-xs"
              aria-label={gt("Previous change")}
              disabled={!props.hasChanges}
              onClick={() => props.onGoToChange("previous")}
            />
          }
        >
          <ArrowUp className="size-3.5" />
        </TooltipTrigger>
        <TooltipPopup side="bottom">{gt("Previous change")}</TooltipPopup>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost-muted"
              size="icon-xs"
              aria-label={gt("Next change")}
              disabled={!props.hasChanges}
              onClick={() => props.onGoToChange("next")}
            />
          }
        >
          <ArrowDown className="size-3.5" />
        </TooltipTrigger>
        <TooltipPopup side="bottom">{gt("Next change")}</TooltipPopup>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Toggle
              variant="ghost"
              size="xs"
              aria-label={whitespaceLabel}
              pressed={props.ignoreWhitespace}
              onPressedChange={(pressed) => props.onIgnoreWhitespaceChange(Boolean(pressed))}
            />
          }
        >
          <PilcrowIcon className="size-3.5" />
        </TooltipTrigger>
        <TooltipPopup side="bottom">{whitespaceLabel}</TooltipPopup>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Toggle
              variant="ghost"
              size="xs"
              aria-label={wrapLabel}
              pressed={props.wordWrap}
              onPressedChange={(pressed) => props.onWordWrapChange(Boolean(pressed))}
            />
          }
        >
          <TextWrapIcon className="size-3.5" />
        </TooltipTrigger>
        <TooltipPopup side="bottom">{wrapLabel}</TooltipPopup>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Toggle
              variant="ghost"
              size="xs"
              // The icon names the view on screen; the label names what a press does.
              aria-label={layoutLabel}
              pressed={split}
              onPressedChange={(pressed) => props.onDiffStyleChange(pressed ? "split" : "unified")}
            />
          }
        >
          {split ? <Columns2Icon className="size-3.5" /> : <Rows3Icon className="size-3.5" />}
        </TooltipTrigger>
        <TooltipPopup side="bottom">{layoutLabel}</TooltipPopup>
      </Tooltip>
    </span>
  );
}
