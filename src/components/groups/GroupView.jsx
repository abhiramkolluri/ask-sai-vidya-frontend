import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FaSpinner } from "react-icons/fa";
import { GoArrowUpRight } from "react-icons/go";
import { BsTrash, BsHighlighter } from "react-icons/bs";
import { MdGroups, MdAdd, MdPersonAdd, MdOutlineAutoStories, MdArrowBack, MdSlideshow } from "react-icons/md";
import DecorativeBackground from "../common/DecorativeBackground";
import Modal, { PrimaryButton, SecondaryButton } from "./Modal";
import CreateGroupDialog from "./CreateGroupDialog";
import GroupFiles from "./GroupFiles";
import { useAuth } from "../../contexts/AuthContext";
import { useStudyGroups, splitSavedTitle } from "../../contexts/StudyGroupsContext";
import { citationDate, citationSource } from "../../helpers/citationLine";
import { formatCollection } from "../../helpers/formatCollection";
import { timeAgo } from "./timeAgo";

// An open group refreshes this often while the tab is visible ("near-live").
export const GROUP_POLL_MS = 15000;

const SUBTABS = [
  { key: "discourses", label: "Discourses", icon: MdOutlineAutoStories },
  { key: "annotations", label: "Annotations", icon: BsHighlighter },
  { key: "slides", label: "Slides", icon: MdSlideshow },
];

export default function GroupView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const groupId = searchParams.get("group");
  const { invites, groupsLoaded } = useStudyGroups();
  const invite = groupId && invites.find((inv) => inv.id === groupId);
  const showOverview = () => setSearchParams({ tab: "groups" });
  return (
    <div className="relative isolate h-full overflow-hidden">
      <DecorativeBackground />
      <div className="h-full overflow-y-auto px-3 py-4 sm:px-6 sm:py-6">
        {groupId && !groupsLoaded ? (
          // Until the invites are in, a pending invitee's group would show as
          // "doesn't exist": the API hides groups from non-members.
          <div className="flex justify-center py-16"><FaSpinner className="animate-spin text-orange-400" size={28} /></div>
        ) : invite ? (
          <GroupInvitation key={groupId} invite={invite} onBack={showOverview} />
        ) : groupId ? (
          <GroupDetail key={groupId} groupId={groupId} onBack={showOverview} />
        ) : (
          <GroupsOverview onOpen={(id) => setSearchParams({ tab: "groups", group: id })} />
        )}
      </div>
    </div>
  );
}

// ─── All groups ────────────────────────────────────────────────────────────────

function GroupsOverview({ onOpen }) {
  const { groups, invites, loadingGroups, respondToInvite, isUnread, notify } = useStudyGroups();
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(null);

  const respond = async (invite, accept) => {
    setBusy(invite.id);
    try {
      await respondToInvite(invite.id, accept);
      if (accept) onOpen(invite.id);
    } catch (e) {
      notify(e.message, { tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="px-2 text-center">
        <h1 className="text-2xl font-semibold text-gray-800 sm:text-3xl" style={{ fontFamily: "'EB Garamond', serif" }}>
          Study Groups
        </h1>
        <p className="mt-1 text-sm text-gray-700 sm:text-base">
          Study discourses together: share highlights, comments and conversations.
        </p>
      </div>

      <div className="flex justify-center">
        <PrimaryButton onClick={() => setCreateOpen(true)} className="flex items-center gap-2">
          <MdAdd size={18} /> Create Study Group
        </PrimaryButton>
      </div>

      {invites.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-gray-500">Invitations</h2>
          {invites.map((inv) => (
            <div key={inv.id} className="flex flex-col gap-3 rounded-xl border border-orange-200 bg-orange-50/60 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-gray-900">{inv.name}</p>
                <p className="text-[13px] text-gray-600">
                  {inv.invited_by_name ? `${inv.invited_by_name} invited you` : "You've been invited"}
                </p>
              </div>
              <div className="flex gap-2">
                <SecondaryButton disabled={busy === inv.id} onClick={() => respond(inv, false)}>Decline</SecondaryButton>
                <PrimaryButton disabled={busy === inv.id} onClick={() => respond(inv, true)}>Join</PrimaryButton>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-2">
        {loadingGroups && groups.length === 0 ? (
          <div className="flex justify-center py-12"><FaSpinner className="animate-spin text-orange-400" size={26} /></div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-center text-gray-700">
            <MdGroups size={44} className="mb-3 text-[#BC5B01]/40" />
            <p className="text-lg">No study groups yet</p>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Create one, invite people by username or email, then add discourses, highlights and conversations to it.
            </p>
          </div>
        ) : (
          groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onOpen(g.id)}
              className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 text-left shadow-sm transition hover:border-orange-200 hover:shadow-md"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#BC5B01]">
                <MdGroups size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[16px] font-semibold text-gray-900">{g.name}</span>
                  {isUnread(g) && <span className="h-2 w-2 shrink-0 rounded-full bg-[#BC5B01]" aria-label="New activity" />}
                </span>
                {g.description && <span className="block truncate text-[13px] text-gray-500">{g.description}</span>}
                <span className="block text-[12px] text-gray-400">
                  {g.role === "owner" ? "Owner" : "Member"} · active {timeAgo(g.last_activity_at)}
                </span>
              </span>
            </button>
          ))
        )}
      </section>

      <CreateGroupDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}

// ─── An invitation, opened from its link ───────────────────────────────────────

function GroupInvitation({ invite, onBack }) {
  const { respondToInvite, notify } = useStudyGroups();
  const [busy, setBusy] = useState(false);

  // Accepting drops the invite from the list, so GroupView then shows the group.
  const respond = async (accept) => {
    setBusy(true);
    try {
      await respondToInvite(invite.id, accept);
      if (!accept) onBack();
    } catch (e) {
      notify(e.message, { tone: "error" });
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <button type="button" onClick={onBack} className="flex w-fit items-center gap-1 text-sm text-gray-500 hover:text-[#BC5B01]">
        <MdArrowBack size={16} /> All study groups
      </button>
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-orange-100 bg-white p-6 text-center shadow-sm sm:p-8">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-[#BC5B01]">
          <MdGroups size={32} />
        </span>
        <div>
          <p className="text-[15px] text-gray-600">
            {invite.invited_by_name ? `${invite.invited_by_name} invited you to join` : "You're invited to join"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900" style={{ fontFamily: "'EB Garamond', serif" }}>{invite.name}</h1>
          {invite.description && <p className="mt-2 text-[15px] text-gray-600">{invite.description}</p>}
        </div>
        <div className="flex gap-2">
          <SecondaryButton disabled={busy} onClick={() => respond(false)}>Decline</SecondaryButton>
          <PrimaryButton disabled={busy} onClick={() => respond(true)}>Join group</PrimaryButton>
        </div>
      </div>
    </div>
  );
}

// ─── One group ─────────────────────────────────────────────────────────────────

function GroupDetail({ groupId, onBack }) {
  const { user } = useAuth();
  const { api, markSeen, notify, loadGroups } = useStudyGroups();
  const [group, setGroup] = useState(null);
  const [discourses, setDiscourses] = useState([]);
  const [threads, setThreads] = useState([]);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("discourses");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [openThread, setOpenThread] = useState(null);
  const [confirm, setConfirm] = useState(null); // {title, body, action, label}
  const loadedOnce = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const [g, ds, ts] = await Promise.all([
        api(`groups/${groupId}`),
        api(`groups/${groupId}/discourses`),
        api(`groups/${groupId}/threads`),
      ]);
      setGroup(g);
      setDiscourses(ds);
      setThreads(ts);
      setError("");
      markSeen(groupId, g.last_activity_at);
    } catch (e) {
      if (e.status === 404) setError(`This study group doesn't exist, or you're not a member. You're signed in as ${user?.email}.`);
      else if (e.status !== 401 && !loadedOnce.current) setError(e.message);
    } finally {
      loadedOnce.current = true;
    }
  }, [api, groupId, markSeen, user?.email]);

  useEffect(() => {
    refresh();
    const t = setInterval(() => document.visibilityState === "visible" && refresh(), GROUP_POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const isOwner = group?.role === "owner";
  // Every highlight and comment in the group, newest first.
  const annotations = discourses
    .flatMap((discourse) => (discourse.annotations || []).map((a) => ({ ...a, discourse })))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  const myEmail = user?.email;

  const run = async (fn, okMessage) => {
    try {
      await fn();
      if (okMessage) notify(okMessage);
      await refresh();
    } catch (e) {
      notify(e.message, { tone: "error" });
    }
  };

  if (error) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-16 text-center">
        <p className="text-gray-700">{error}</p>
        <SecondaryButton onClick={onBack}>All study groups</SecondaryButton>
      </div>
    );
  }
  if (!group) {
    return <div className="flex justify-center py-16"><FaSpinner className="animate-spin text-orange-400" size={28} /></div>;
  }

  const activeMembers = group.members.filter((m) => m.status === "active");
  const pendingMembers = group.members.filter((m) => m.status === "invited");

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <button type="button" onClick={onBack} className="flex w-fit items-center gap-1 text-sm text-gray-500 hover:text-[#BC5B01]">
        <MdArrowBack size={16} /> All study groups
      </button>

      {/* Header */}
      <div className="rounded-2xl border border-orange-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold text-gray-900" style={{ fontFamily: "'EB Garamond', serif" }}>{group.name}</h1>
            {group.description && <p className="mt-1 text-[15px] text-gray-600">{group.description}</p>}
          </div>
          <div className="flex shrink-0 gap-2">
            <PrimaryButton onClick={() => setInviteOpen(true)} className="flex items-center gap-1.5">
              <MdPersonAdd size={17} /> Invite
            </PrimaryButton>
            {isOwner ? (
              <SecondaryButton
                className="text-red-600"
                onClick={() =>
                  setConfirm({
                    title: "Delete this study group?",
                    body: "This deletes the group and everything shared in it for all members. Members' own saved discourses and conversations are not affected.",
                    label: "Delete group",
                    action: async () => {
                      await api(`groups/${groupId}`, { method: "DELETE" });
                      notify(`Deleted "${group.name}"`);
                      await loadGroups();
                      onBack();
                    },
                  })
                }
              >
                Delete
              </SecondaryButton>
            ) : (
              <SecondaryButton
                onClick={() =>
                  setConfirm({
                    title: "Leave this study group?",
                    body: "You'll lose access to what's shared here. Anything you added stays in the group for the others.",
                    label: "Leave group",
                    action: async () => {
                      await api(`groups/${groupId}/members/${group.member_id}`, { method: "DELETE" });
                      notify(`Left "${group.name}"`);
                      await loadGroups();
                      onBack();
                    },
                  })
                }
              >
                Leave
              </SecondaryButton>
            )}
          </div>
        </div>

        {/* Members */}
        <div className="mt-4 flex flex-wrap gap-2">
          {activeMembers.map((m) => (
            <MemberChip
              key={m.id}
              member={m}
              canRemove={isOwner && m.email !== myEmail}
              onRemove={() =>
                setConfirm({
                  title: `Remove ${m.display_name}?`,
                  body: "They'll lose access to this group. Anything they added stays.",
                  label: "Remove",
                  action: () => run(() => api(`groups/${groupId}/members/${m.id}`, { method: "DELETE" })),
                })
              }
            />
          ))}
          {pendingMembers.map((m) => (
            <MemberChip
              key={m.id}
              member={m}
              pending
              canRemove={isOwner}
              onRemove={() => run(() => api(`groups/${groupId}/members/${m.id}`, { method: "DELETE" }), "Invitation withdrawn")}
            />
          ))}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 rounded-lg bg-white/90 p-1 shadow-sm">
        {SUBTABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-xs sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm font-medium transition-colors ${
              tab === key ? "bg-[#BC5B01] text-white" : "text-gray-600 hover:bg-orange-50 hover:text-[#BC5B01]"
            }`}
          >
            <Icon size={16} />
            {label}
            <span className={`text-xs ${tab === key ? "text-white/80" : "text-gray-400"}`}>
              {key === "discourses" ? discourses.length : key === "annotations" ? annotations.length : ""}
            </span>
          </button>
        ))}
      </div>

      {tab === "discourses" && (
        <DiscourseList
          groupId={groupId}
          discourses={discourses}
          canRemove={isOwner}
          onRemove={(d) =>
            setConfirm({
              title: "Remove from group?",
              body: `"${splitSavedTitle(d.title).title}" and all of the group's highlights and comments on it will be removed from the group.`,
              label: "Remove",
              action: () => run(() => api(`groups/${groupId}/discourses/${d.id}`, { method: "DELETE" })),
            })
          }
        />
      )}

      {tab === "annotations" && <AnnotationList groupId={groupId} annotations={annotations} />}

      {tab === "annotations" && threads.length > 0 && (
        <ThreadList
          threads={threads}
          canRemove={isOwner}
          onOpen={async (t) => {
            try {
              setOpenThread(await api(`groups/${groupId}/threads/${t.id}`));
            } catch (e) {
              notify(e.message, { tone: "error" });
            }
          }}
          onRemove={(t) =>
            setConfirm({
              title: "Remove conversation from group?",
              body: `"${t.title}" will be removed from the group. The original stays in its owner's history.`,
              label: "Remove",
              action: () => run(() => api(`groups/${groupId}/threads/${t.id}`, { method: "DELETE" })),
            })
          }
        />
      )}

      {tab === "slides" && (
        <GroupFiles
          groupId={groupId}
          isOwner={isOwner}
          myEmail={myEmail}
          lastActivity={group.last_activity_at}
        />
      )}

      <InviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        groupId={groupId}
        onInvited={refresh}
      />

      <ThreadDialog thread={openThread} onClose={() => setOpenThread(null)} />

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title={confirm?.title}>
        <p className="mb-6 text-sm leading-relaxed text-gray-600">{confirm?.body}</p>
        <div className="flex justify-end gap-3">
          <SecondaryButton onClick={() => setConfirm(null)}>Cancel</SecondaryButton>
          <button
            type="button"
            onClick={async () => {
              const c = confirm;
              setConfirm(null);
              try {
                await c.action();
              } catch (e) {
                notify(e.message, { tone: "error" });
              }
            }}
            className="rounded-lg border border-red-100 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100"
          >
            {confirm?.label}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function MemberChip({ member, pending = false, canRemove, onRemove }) {
  return (
    <span
      className={`group inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] ${
        pending ? "border-dashed border-gray-300 text-gray-500" : "border-orange-200 bg-orange-50/60 text-gray-800"
      }`}
      title={member.email}
    >
      <span className="font-medium">{member.display_name || member.email}</span>
      {member.username && <span className="text-gray-400">@{member.username}</span>}
      {member.role === "owner" && <span className="text-[11px] font-semibold text-[#BC5B01]">owner</span>}
      {pending && <span className="text-[11px]">invited</span>}
      {canRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="ml-0.5 text-gray-300 hover:text-red-500"
          aria-label={pending ? "Withdraw invitation" : `Remove ${member.display_name}`}
        >
          ×
        </button>
      )}
    </span>
  );
}

// A discourse opened inside the group, where its annotations are shared.
const groupLink = (groupId, d) => (d.link ? `${d.link}?group=${groupId}&gd=${d.id}` : null);

function DiscourseList({ groupId, discourses, canRemove, onRemove }) {
  if (discourses.length === 0) {
    return (
      <EmptyState
        icon={MdOutlineAutoStories}
        title="No discourses yet"
        body="Use “Add to group” on a bookmark, a highlight, a comment or a saved discourse to share it here."
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {discourses.map((d) => {
        const { title, source } = splitSavedTitle(d.title);
        const href = groupLink(groupId, d);
        return (
          <div key={d.id} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-orange-200 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-lg font-bold text-gray-900">{title}</h3>
                {(source || d.collection_name) && (
                  <p className="break-words text-[15px] text-gray-600">{formatCollection(source || d.collection_name)}</p>
                )}
                <p className="mt-1 text-[12px] text-gray-400">
                  Added by {d.added_by_name || d.added_by} · {timeAgo(d.added_at)} ·{" "}
                  {d.annotation_count} highlight{d.annotation_count === 1 ? "" : "s"} & comments
                </p>
              </div>
              {canRemove && (
                <button type="button" onClick={() => onRemove(d)} className="shrink-0 rounded p-2 text-red-500 hover:bg-red-50" title="Remove from group">
                  <BsTrash size={16} />
                </button>
              )}
            </div>
            {href && (
              <Link
                to={href}
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#BC5B01] px-4 py-2 text-sm font-medium text-white hover:bg-orange-600"
              >
                Open & annotate together <GoArrowUpRight size={16} />
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

function AnnotationList({ groupId, annotations }) {
  if (annotations.length === 0) {
    return (
      <EmptyState
        icon={BsHighlighter}
        title="No annotations yet"
        body="Open a discourse from this group and highlight a passage or add a comment. It shows up here for everyone."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {annotations.map((a) => {
        const href = groupLink(groupId, a.discourse);
        const { title } = splitSavedTitle(a.discourse.title);
        return (
          <li key={a.id} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm hover:border-orange-200">
            <blockquote className="line-clamp-4 break-words border-l-4 border-orange-300 pl-3 text-[15px] text-gray-800">{a.text}</blockquote>
            {a.comment && <p className="mt-2 whitespace-pre-wrap break-words text-[15px] font-medium text-gray-900">{a.comment}</p>}
            <p className="mt-2 text-[12px] text-gray-500">
              {a.author_name || a.author_email} {a.comment ? "commented on" : "highlighted"}{" "}
              {href ? <Link to={href} className="font-semibold text-[#BC5B01] hover:underline">{title}</Link> : title}
              {" · "}{timeAgo(a.created_at)}
              {a.edited_by_name && ` · edited by ${a.edited_by_name}`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function ThreadList({ threads, canRemove, onOpen, onRemove }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-gray-500">Shared conversations</h2>
      {threads.map((t) => (
        <div key={t.id} className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm hover:border-orange-200">
          <button type="button" onClick={() => onOpen(t)} className="min-w-0 flex-1 text-left">
            <p className="truncate text-[15px] font-semibold text-gray-900">{t.title}</p>
            <p className="text-[12px] text-gray-400">
              {t.message_count} question{t.message_count === 1 ? "" : "s"} · shared by {t.added_by_name || t.added_by} · {timeAgo(t.added_at)}
            </p>
          </button>
          {canRemove && (
            <button type="button" onClick={() => onRemove(t)} className="shrink-0 rounded p-2 text-red-500 hover:bg-red-50" title="Remove from group">
              <BsTrash size={15} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function ThreadDialog({ thread, onClose }) {
  return (
    <Modal open={Boolean(thread)} onClose={onClose} title={thread?.title} maxWidth="max-w-2xl">
      <div className="flex flex-col gap-5">
        {(thread?.messages || []).map((m, i) => {
          const citations = m?.reply?.citations || [];
          return (
            <div key={i} className="flex flex-col gap-2">
              <p className="self-end rounded-2xl rounded-br-sm bg-orange-100/70 px-4 py-2 text-[15px] text-gray-900">{m.question}</p>
              {citations.length === 0 ? (
                <p className="text-[13px] text-gray-400">No discourses were found for this question.</p>
              ) : (
                citations.slice(0, 5).map((c) => (
                  <Link
                    key={c._id}
                    to={`/blog/${c._id}`}
                    className="rounded-xl border border-gray-100 p-3 hover:border-orange-200 hover:bg-orange-50/40"
                  >
                    <p className="text-[14px] font-semibold text-gray-900">{c.title}</p>
                    {c.collection && (
                      <p className="text-[12px] text-gray-500">
                        {[citationSource(c), citationDate(c)].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    {c.best_sentence && (
                      <p className="mt-1 text-[14px] italic text-gray-700" style={{ fontFamily: "'EB Garamond', serif" }}>
                        “{c.best_sentence}”
                      </p>
                    )}
                  </Link>
                ))
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

function InviteDialog({ open, onClose, groupId, onInvited }) {
  const { api, notify } = useStudyGroups();
  const [query, setQuery] = useState("");
  const [match, setMatch] = useState(null); // null | {username, display_name} | "none"
  // People without an account can be invited by email.
  const looksLikeEmail = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(query.trim());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setQuery("");
      setMatch(null);
      setError("");
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 3) {
      setMatch(null);
      return undefined;
    }
    const t = setTimeout(async () => {
      try {
        setMatch(await api(`users/lookup?q=${encodeURIComponent(q)}`));
      } catch (e) {
        setMatch(e.status === 404 ? "none" : null);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [query, open, api]);

  const submit = async (e) => {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSaving(true);
    setError("");
    try {
      const member = await api(`groups/${groupId}/invites`, { method: "POST", body: { q } });
      notify(`Invited ${member.display_name || q}. We're emailing them a link to join.`);
      onInvited?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Invite to study group">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
          Username or email
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="@username or name@example.com"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="rounded-lg border border-gray-200 px-3 py-2 text-[15px] font-normal outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
          />
        </label>
        {match && match !== "none" && (
          <p className="text-sm text-green-700">
            Found {match.display_name}
            {match.username ? ` (@${match.username})` : ""}
          </p>
        )}
        {match === "none" && (
          <p className="text-sm text-gray-500">{looksLikeEmail
              ? "They're new to Ask Sai Vidya. We'll email them a link to sign in and join."
              : "No Ask Sai Vidya user with that username. To invite someone new, enter their email address."}
          </p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-3">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={!query.trim() || saving || (match === "none" && !looksLikeEmail)}>
            {saving ? "Inviting…" : "Send invite"}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}

function EmptyState({ icon: Icon, title, body }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-orange-200 bg-white/70 py-12 text-center">
      <Icon size={36} className="mb-3 text-[#BC5B01]/40" />
      <p className="text-[16px] text-gray-700">{title}</p>
      <p className="mt-1 max-w-sm px-4 text-sm text-gray-500">{body}</p>
    </div>
  );
}
