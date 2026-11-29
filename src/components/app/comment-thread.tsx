"use client";

import * as React from "react";
import { SmilePlus, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { formatRelative } from "@/lib/jalali";
import { addCommentAction, deleteCommentAction, toggleReactionAction } from "@/server/actions/collaboration";
import { cn } from "@/lib/utils";

export type CommentItem = {
  id: string;
  body: string;
  createdAt: Date | string;
  author: { id: string; name: string; avatarColor: string | null };
  reactions: { emoji: string; userId: string }[];
  replies: {
    id: string;
    body: string;
    createdAt: Date | string;
    author: { id: string; name: string; avatarColor: string | null };
  }[];
};

const EMOJIS = ["👍", "❤️", "🎉", "👀", "🙏"] as const;

export function CommentThread({
  entity,
  entityId,
  comments,
  currentUserId,
  canComment,
}: {
  entity: "task" | "project";
  entityId: string;
  comments: CommentItem[];
  currentUserId: string;
  canComment: boolean;
}) {
  const [replyTo, setReplyTo] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const [text, setText] = React.useState("");
  const [replyText, setReplyText] = React.useState("");

  function submit(body: string, parentId: string | null) {
    if (!body.trim()) return;
    startTransition(async () => {
      setError(null);
      const result = await addCommentAction({ entity, entityId, body, parentId });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setText("");
      setReplyText("");
      setReplyTo(null);
    });
  }

  function react(commentId: string, emoji: (typeof EMOJIS)[number]) {
    startTransition(async () => {
      const result = await toggleReactionAction({ commentId, emoji });
      if (!result.ok) setError(result.error);
    });
  }

  function remove(commentId: string) {
    startTransition(async () => {
      const result = await deleteCommentAction(commentId, entity, entityId);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="space-y-5">
      {comments.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-surface-2 px-4 py-6 text-center text-[12.5px] text-muted">
          هنوز دیدگاهی ثبت نشده است. اولین نفر باشید.
        </p>
      ) : (
        <ul className="space-y-5">
          {comments.map((comment) => {
            const grouped = EMOJIS.map((emoji) => ({
              emoji,
              count: comment.reactions.filter((r) => r.emoji === emoji).length,
              mine: comment.reactions.some((r) => r.emoji === emoji && r.userId === currentUserId),
            })).filter((r) => r.count > 0);
            return (
              <li key={comment.id} className="flex gap-3">
                <Avatar name={comment.author.name} color={comment.author.avatarColor} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-foreground">{comment.author.name}</span>
                    <span className="text-[11px] text-muted">{formatRelative(comment.createdAt)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[13px] leading-6 text-foreground-soft">{comment.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {grouped.map((reaction) => (
                      <button
                        key={reaction.emoji}
                        type="button"
                        onClick={() => react(comment.id, reaction.emoji)}
                        className={cn(
                          "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors",
                          reaction.mine
                            ? "border-primary/40 bg-primary-soft text-primary-strong"
                            : "border-border bg-surface text-muted hover:border-border-strong",
                        )}
                        aria-pressed={reaction.mine}
                      >
                        <span>{reaction.emoji}</span>
                        {reaction.count}
                      </button>
                    ))}
                    {canComment ? (
                      <span className="group relative">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="افزودن واکنش"
                          onClick={() => react(comment.id, "👍")}
                          title="واکنش 👍"
                        >
                          <SmilePlus className="size-3.5" />
                        </Button>
                      </span>
                    ) : null}
                    {canComment ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTo(replyTo === comment.id ? null : comment.id);
                          setReplyText("");
                        }}
                        className="rounded px-1.5 py-0.5 text-[11px] text-muted transition-colors hover:text-foreground"
                      >
                        پاسخ
                      </button>
                    ) : null}
                    {comment.author.id === currentUserId ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="حذف دیدگاه"
                        onClick={() => remove(comment.id)}
                        disabled={pending}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    ) : null}
                  </div>

                  {comment.replies.length > 0 ? (
                    <ul className="mt-3 space-y-3 border-s-2 border-border ps-3">
                      {comment.replies.map((reply) => (
                        <li key={reply.id} className="flex gap-2.5">
                          <Avatar name={reply.author.name} color={reply.author.avatarColor} size="xs" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[12.5px] font-medium text-foreground">{reply.author.name}</span>
                              <span className="text-[10.5px] text-muted">{formatRelative(reply.createdAt)}</span>
                            </div>
                            <p className="mt-0.5 whitespace-pre-line text-[12.5px] leading-6 text-foreground-soft">
                              {reply.body}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {replyTo === comment.id ? (
                    <div className="mt-2 space-y-1.5">
                      <Textarea
                        value={replyText}
                        onChange={(event) => setReplyText(event.target.value)}
                        placeholder="پاسخ خود را بنویسید…"
                        className="min-h-16 text-[13px]"
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={pending || !replyText.trim()}
                          onClick={() => submit(replyText, comment.id)}
                        >
                          ارسال پاسخ
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setReplyTo(null)}>
                          انصراف
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {error ? (
        <p className="rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[12px] text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {canComment ? (
        <div className="space-y-2 rounded-lg border border-border bg-surface-2 p-3">
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="دیدگاه خود را بنویسید… (می‌توانید با @ هم‌تیمی را منشن کنید)"
            className="min-h-20 text-[13px]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted">برای ثبت دیدگاه از دکمه ارسال استفاده کنید.</span>
            <Button type="button" size="sm" disabled={pending || !text.trim()} onClick={() => submit(text, null)}>
              {pending ? "در حال ارسال…" : "ارسال دیدگاه"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
