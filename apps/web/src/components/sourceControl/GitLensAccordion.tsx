// Rebuilds GitLens's grouped views (Commits, Branches, Remotes, Stashes, Tags,
// Worktrees, Contributors, File History) over T3 Code's own git service. A
// reimplementation of the accordion's behaviour, not a port of GitLens code.
import type {
  ScmBranchNode,
  ScmCommit,
  ScmLogResult,
  ScmStatusResult,
  ScmTimelineResult,
  ScmViewResult,
} from "@t3tools/contracts";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Cloud,
  FileClock,
  GitBranch,
  GitCommitHorizontal,
  Inbox,
  PinOff,
  RefreshCw,
  Tag,
  TreePalm,
  Users,
} from "lucide-react";
import { msg, T, useGT, useMessages } from "gt-react";
import { useState } from "react";

import { Button } from "~/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "~/components/ui/menu";
import { useScmContextMenu } from "./useScmContextMenu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

import { formatScmRelativeTime } from "./sourceControlPanel.logic";

const GITLENS_VIEWS = [
  {
    id: "commits",
    label: msg("Commits", { $context: "git view name" }),
    icon: GitCommitHorizontal,
  },
  { id: "branches", label: msg("Branches", { $context: "git view name" }), icon: GitBranch },
  { id: "remotes", label: msg("Remotes", { $context: "git view name" }), icon: Cloud },
  { id: "stashes", label: msg("Stashes", { $context: "git view name" }), icon: Inbox },
  { id: "tags", label: msg("Tags", { $context: "git view name" }), icon: Tag },
  { id: "worktrees", label: msg("Worktrees", { $context: "git view name" }), icon: TreePalm },
  { id: "contributors", label: msg("Contributors", { $context: "git view name" }), icon: Users },
  {
    id: "file-history",
    label: msg("File History", { $context: "git view name" }),
    icon: FileClock,
  },
] as const;

export type GitLensViewId = (typeof GITLENS_VIEWS)[number]["id"];

function Row(props: {
  readonly icon?: React.ReactNode;
  readonly title: string;
  readonly detail?: string;
  readonly trailing?: string;
  readonly muted?: boolean;
  readonly onClick?: () => void;
  readonly onContextMenu?: React.ReactNode;
  readonly indent?: number;
}) {
  const content = (
    <>
      {props.icon ? <span className="shrink-0">{props.icon}</span> : null}
      <span
        className={cn(
          "min-w-0 shrink truncate text-xs",
          props.muted ? "text-muted-foreground" : "text-foreground/90",
        )}
      >
        {props.title}
      </span>
      {props.detail ? (
        <span className="min-w-0 shrink truncate text-2xs text-muted-foreground">
          {props.detail}
        </span>
      ) : null}
      {props.trailing ? (
        <span className="ml-auto shrink-0 pl-2 text-2xs text-muted-foreground tabular-nums">
          {props.trailing}
        </span>
      ) : null}
    </>
  );
  const className = cn(
    "flex h-6 w-full items-center gap-1.5 rounded-sm pr-2 text-left",
    props.onClick && "cursor-pointer hover:bg-accent/60",
  );
  const style = { paddingLeft: `${8 + (props.indent ?? 0) * 12}px` };
  if (!props.onClick) {
    return (
      <div className={className} style={style}>
        {content}
      </div>
    );
  }
  return (
    <button type="button" className={className} style={style} onClick={props.onClick}>
      {content}
    </button>
  );
}

function CommitsView(props: {
  readonly status: ScmStatusResult;
  readonly log: ScmLogResult | null;
  readonly isPending: boolean;
  readonly onSelectCommit: (commit: ScmCommit) => void;
  readonly onRemoteAction: (action: "fetch" | "pull" | "push") => void;
}) {
  const gt = useGT();
  const repository = props.status.repository;
  const upstreamLabel = repository.upstream
    ? repository.ahead === 0 && repository.behind === 0
      ? `Up to date with ${repository.upstream}`
      : `${repository.behind} behind, ${repository.ahead} ahead of ${repository.upstream}`
    : "No upstream branch";

  return (
    <div className="min-w-0">
      <Row
        icon={<Cloud className="size-3.5 text-muted-foreground" />}
        title={upstreamLabel}
        muted
      />
      {repository.upstream ? (
        <Row
          icon={<GitBranch className="size-3.5 text-muted-foreground" />}
          title={gt("Compare {branch} with {upstream}", {
            branch: repository.branch ?? "HEAD",
            upstream: repository.upstream,
          })}
          muted
        />
      ) : null}
      {(props.log?.commits ?? []).map((commit) => (
        <Row
          key={commit.sha}
          icon={<GitCommitHorizontal className="size-3.5 text-muted-foreground" />}
          title={commit.subject || gt("(no message)")}
          detail={gt("{author}, {time}", {
            author: commit.authorName,
            time: formatScmRelativeTime(commit.authorDate),
          })}
          onClick={() => props.onSelectCommit(commit)}
        />
      ))}
      {props.log && props.log.commits.length === 0 ? (
        <p className="px-3 py-3 text-muted-foreground text-xs">
          {props.isPending ? gt("Loading commits…") : gt("No commits yet.")}
        </p>
      ) : null}
    </div>
  );
}

function BranchRow(props: { readonly branch: ScmBranchNode; readonly onCheckout: () => void }) {
  const gt = useGT();
  const { branch } = props;
  const showContextMenu = useScmContextMenu();
  const track =
    branch.ahead === 0 && branch.behind === 0
      ? undefined
      : `${branch.behind > 0 ? `\u2193${branch.behind}` : ""}${branch.ahead > 0 ? `\u2191${branch.ahead}` : ""}`;
  return (
    <button
      type="button"
      className="flex h-6 w-full cursor-pointer items-center gap-1.5 rounded-sm pr-2 pl-2 text-left hover:bg-accent/60"
      onClick={props.onCheckout}
      onContextMenu={(event) => {
        event.preventDefault();
        void showContextMenu(
          [{ id: "checkout", label: gt("Switch to Branch"), icon: "git-branch" }],
          {
            x: event.clientX,
            y: event.clientY,
          },
        ).then((clicked) => {
          if (clicked === "checkout") props.onCheckout();
        });
      }}
    >
      <GitBranch
        className={cn("size-3.5 shrink-0", branch.current ? "text-info" : "text-muted-foreground")}
      />
      <span
        className={cn(
          "min-w-0 shrink truncate text-xs",
          branch.current ? "font-medium text-foreground" : "text-foreground/90",
        )}
      >
        {branch.name}
      </span>
      {track ? (
        <span className="shrink-0 text-3xs text-muted-foreground tabular-nums">{track}</span>
      ) : null}
      {branch.worktreePath ? <TreePalm className="size-3 shrink-0 text-muted-foreground" /> : null}
      <span className="ml-auto shrink-0 pl-2 text-2xs text-muted-foreground tabular-nums">
        {formatScmRelativeTime(branch.authorDate)}
      </span>
    </button>
  );
}

/** A stash row, with apply and drop behind its context menu. */
function StashRow(props: {
  readonly label: string;
  readonly date: string;
  readonly onApply: () => void;
  readonly onDrop: () => void;
}) {
  const gt = useGT();
  const showContextMenu = useScmContextMenu();
  return (
    <button
      type="button"
      className="flex h-6 w-full cursor-pointer items-center gap-1.5 rounded-sm pr-2 pl-2 text-left hover:bg-accent/60"
      onClick={props.onApply}
      onContextMenu={(event) => {
        event.preventDefault();
        void showContextMenu(
          [
            { id: "apply", label: gt("Apply Stash") },
            { id: "drop", label: gt("Drop Stash"), destructive: true, separatorBefore: true },
          ],
          { x: event.clientX, y: event.clientY },
        ).then((clicked) => {
          if (clicked === "apply") props.onApply();
          else if (clicked === "drop") props.onDrop();
        });
      }}
    >
      <Inbox className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 shrink truncate text-foreground/90 text-xs">{props.label}</span>
      <span className="ml-auto shrink-0 pl-2 text-2xs text-muted-foreground tabular-nums">
        {formatScmRelativeTime(props.date)}
      </span>
    </button>
  );
}

export interface GitLensAccordionProps {
  readonly view: GitLensViewId;
  readonly onViewChange: (view: GitLensViewId) => void;
  readonly status: ScmStatusResult;
  readonly log: ScmLogResult | null;
  readonly logPending: boolean;
  readonly viewData: ScmViewResult | null;
  readonly viewPending: boolean;
  readonly viewError: string | null;
  readonly fileHistory: ScmTimelineResult | null;
  readonly fileHistoryPath: string | null;
  /** A folder's history is titled as one, as GitLens does. */
  readonly fileHistoryIsFolder: boolean;
  /** Pinned by "Open Folder History"; otherwise it follows the open file. */
  readonly fileHistoryPinned: boolean;
  readonly onUnpinHistory: () => void;
  /** Open the path's uncommitted changes, the row GitLens lists first. */
  readonly onOpenUncommitted: (path: string) => void;
  readonly onRefresh: () => void;
  readonly onSelectCommit: (commit: ScmCommit) => void;
  readonly onCheckoutBranch: (name: string) => void;
  readonly onApplyStash: (ref: string) => void;
  readonly onDropStash: (ref: string) => void;
  readonly onRemoteAction: (action: "fetch" | "pull" | "push") => void;
  readonly onOpenTimelineEntry: (path: string, sha: string, subject: string) => void;
}

export function GitLensAccordion(props: GitLensAccordionProps) {
  const gt = useGT();
  const messages = useMessages();
  const [showAllViews, setShowAllViews] = useState(false);
  const active = GITLENS_VIEWS.find((entry) => entry.id === props.view) ?? GITLENS_VIEWS[0];
  // The header shows a handful of switchers inline and the rest behind the
  // overflow, the way GitLens does when the sidebar is narrow.
  const inlineViews = showAllViews ? GITLENS_VIEWS : GITLENS_VIEWS.slice(0, 6);

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-center gap-0.5 px-2 pb-1">
        <span className="shrink-0 pr-1 font-medium text-2xs text-muted-foreground uppercase tracking-wide">
          {active.id === "file-history" && props.fileHistoryIsFolder
            ? gt("Folder History", { $context: "git view name" })
            : messages(active.label)}
        </span>
        {props.status.repository.branch ? (
          <span className="min-w-0 shrink truncate text-2xs text-muted-foreground">
            {props.status.repository.branch}
          </span>
        ) : null}
        <span className="min-w-0 flex-1" />
        {props.view === "commits" ? (
          <>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost-muted"
                    size="icon-xs"
                    aria-label={gt("Push", { $context: "git action" })}
                    onClick={() => props.onRemoteAction("push")}
                  />
                }
              >
                <ArrowUpFromLine className="size-3.5" />
              </TooltipTrigger>
              <TooltipPopup>{gt("Push", { $context: "git action" })}</TooltipPopup>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost-muted"
                    size="icon-xs"
                    aria-label={gt("Pull", { $context: "git action" })}
                    onClick={() => props.onRemoteAction("pull")}
                  />
                }
              >
                <ArrowDownToLine className="size-3.5" />
              </TooltipTrigger>
              <TooltipPopup>{gt("Pull", { $context: "git action" })}</TooltipPopup>
            </Tooltip>
          </>
        ) : null}
        {inlineViews.map((entry) => {
          const Icon = entry.icon;
          return (
            <Tooltip key={entry.id}>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant={entry.id === props.view ? "ghost" : "ghost-muted"}
                    size="icon-xs"
                    aria-label={messages(entry.label)}
                    aria-pressed={entry.id === props.view}
                    onClick={() => props.onViewChange(entry.id)}
                  />
                }
              >
                <Icon className="size-3.5" />
              </TooltipTrigger>
              <TooltipPopup>{messages(entry.label)}</TooltipPopup>
            </Tooltip>
          );
        })}
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost-muted"
                size="icon-xs"
                aria-label={gt("Refresh")}
                onClick={props.onRefresh}
              />
            }
          >
            <RefreshCw className={cn("size-3.5", props.viewPending && "animate-spin")} />
          </TooltipTrigger>
          <TooltipPopup>{gt("Refresh")}</TooltipPopup>
        </Tooltip>
        <Menu>
          <MenuTrigger
            render={
              <Button
                type="button"
                variant="ghost-muted"
                size="icon-xs"
                aria-label={gt("Show or hide views")}
              />
            }
          >
            <span aria-hidden="true" className="text-sm leading-none">
              ⋯
            </span>
          </MenuTrigger>
          <MenuPopup align="end" className="min-w-48">
            {GITLENS_VIEWS.map((entry) => (
              <MenuItem key={entry.id} onClick={() => props.onViewChange(entry.id)}>
                {messages(entry.label)}
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem onClick={() => setShowAllViews((value) => !value)}>
              {showAllViews ? gt("Show Fewer Buttons") : gt("Show All Buttons")}
            </MenuItem>
          </MenuPopup>
        </Menu>
      </div>

      {props.viewError ? (
        <p className="px-3 py-3 text-destructive-foreground text-xs">{props.viewError}</p>
      ) : props.view === "commits" ? (
        <CommitsView
          status={props.status}
          log={props.log}
          isPending={props.logPending}
          onSelectCommit={props.onSelectCommit}
          onRemoteAction={props.onRemoteAction}
        />
      ) : props.view === "file-history" ? (
        <div className="min-w-0">
          {props.fileHistoryPath === null ? (
            <p className="px-3 py-3 text-muted-foreground text-xs">
              <T>Open a file to see its history.</T>
            </p>
          ) : (
            <>
              <div className="flex h-6 items-center gap-1.5 pr-1 pl-2">
                <FileClock className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 shrink truncate text-muted-foreground text-xs">
                  {props.fileHistoryPath}
                </span>
                {props.fileHistoryPinned ? (
                  <>
                    <span className="shrink-0 text-2xs text-muted-foreground">
                      <T>(pinned)</T>
                    </span>
                    <span className="min-w-0 flex-1" />
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost-muted"
                            size="icon-xs"
                            aria-label={gt("Unpin, follow the open file again")}
                            onClick={props.onUnpinHistory}
                          />
                        }
                      >
                        <PinOff className="size-3.5" />
                      </TooltipTrigger>
                      <TooltipPopup>{gt("Unpin, follow the open file again")}</TooltipPopup>
                    </Tooltip>
                  </>
                ) : null}
              </div>
              {props.fileHistory?.hasUncommittedChanges ? (
                <Row
                  indent={1}
                  icon={<GitCommitHorizontal className="size-3.5 text-warning" />}
                  title={gt("Uncommitted changes")}
                  trailing={gt("now", { $context: "relative time" })}
                  onClick={() => props.onOpenUncommitted(props.fileHistoryPath ?? "")}
                />
              ) : null}
              {(props.fileHistory?.entries ?? []).map((entry) => (
                <Row
                  key={entry.sha}
                  indent={1}
                  icon={<GitCommitHorizontal className="size-3.5 text-muted-foreground" />}
                  title={entry.subject || gt("(no message)")}
                  detail={entry.authorName}
                  trailing={formatScmRelativeTime(entry.authorDate)}
                  onClick={() =>
                    props.onOpenTimelineEntry(props.fileHistoryPath ?? "", entry.sha, entry.subject)
                  }
                />
              ))}
              {props.fileHistory && props.fileHistory.entries.length === 0 ? (
                <p className="px-3 py-3 text-muted-foreground text-xs">
                  {props.fileHistoryIsFolder
                    ? gt("No commits touch this folder yet.")
                    : gt("No commits touch this file yet.")}
                </p>
              ) : null}
            </>
          )}
        </div>
      ) : props.viewData === null ? (
        <p className="px-3 py-3 text-muted-foreground text-xs">
          {props.viewPending ? gt("Loading…") : gt("Nothing to show.")}
        </p>
      ) : props.viewData._tag === "branches" ? (
        <div className="min-w-0">
          {props.viewData.branches.map((branch) => (
            <BranchRow
              key={branch.name}
              branch={branch}
              onCheckout={() => props.onCheckoutBranch(branch.name)}
            />
          ))}
        </div>
      ) : props.viewData._tag === "remotes" ? (
        <div className="min-w-0">
          {props.viewData.remotes.map((remote) => (
            <Row
              key={remote.name}
              icon={<Cloud className="size-3.5 text-muted-foreground" />}
              title={remote.name}
              detail={remote.fetchUrl ?? remote.pushUrl ?? ""}
              trailing={`${remote.branchCount}`}
            />
          ))}
          {props.viewData.remotes.length === 0 ? (
            <p className="px-3 py-3 text-muted-foreground text-xs">
              <T>No remotes configured.</T>
            </p>
          ) : null}
        </div>
      ) : props.viewData._tag === "stashes" ? (
        <div className="min-w-0">
          {props.viewData.stashes.map((stash) => (
            <StashRow
              key={stash.ref}
              label={stash.message || stash.ref}
              date={stash.date}
              onApply={() => props.onApplyStash(stash.ref)}
              onDrop={() => props.onDropStash(stash.ref)}
            />
          ))}
          {props.viewData.stashes.length === 0 ? (
            <p className="px-3 py-3 text-muted-foreground text-xs">
              <T>No stashes.</T>
            </p>
          ) : null}
        </div>
      ) : props.viewData._tag === "tags" ? (
        <div className="min-w-0">
          {props.viewData.tags.map((tag) => (
            <Row
              key={tag.name}
              icon={<Tag className="size-3.5 text-muted-foreground" />}
              title={tag.name}
              detail={tag.subject}
              trailing={formatScmRelativeTime(tag.date)}
            />
          ))}
          {props.viewData.tags.length === 0 ? (
            <p className="px-3 py-3 text-muted-foreground text-xs">
              <T>No tags.</T>
            </p>
          ) : null}
        </div>
      ) : props.viewData._tag === "worktrees" ? (
        <div className="min-w-0">
          {props.viewData.worktrees.map((worktree) => (
            <Row
              key={worktree.path}
              icon={<TreePalm className="size-3.5 text-muted-foreground" />}
              title={worktree.branch ?? worktree.sha.slice(0, 7)}
              detail={worktree.path}
              {...(worktree.isCurrent
                ? { trailing: "current" }
                : worktree.isMain
                  ? { trailing: "main" }
                  : {})}
            />
          ))}
        </div>
      ) : (
        <div className="min-w-0">
          {props.viewData.contributors.map((contributor) => (
            <Row
              key={`${contributor.email}:${contributor.name}`}
              icon={<Users className="size-3.5 text-muted-foreground" />}
              title={contributor.name || contributor.email}
              detail={`${contributor.commitCount} ${contributor.commitCount === 1 ? "commit" : "commits"}`}
              trailing={formatScmRelativeTime(contributor.latestDate)}
            />
          ))}
          {props.viewData.contributors.length === 0 ? (
            <p className="px-3 py-3 text-muted-foreground text-xs">
              <T>No contributors yet.</T>
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
