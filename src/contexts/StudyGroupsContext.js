import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { apiRoute } from "../helpers/apiRoute";
import { useAuth } from "./AuthContext";

// Study groups: shared copies of saved discourses (with highlights/comments)
// and chat threads, plus slides. The backend is groups.py and group_files.py.
//
// Updates are polled (no websockets: prod is one small instance behind API
// Gateway). The group list is refreshed every LIST_POLL_MS so the sidebar's
// unread dots and invites stay current; an open group polls faster on its own
// (GroupView). "Unread" is client-side: the last activity time this browser
// has seen per group, kept in localStorage.

const LIST_POLL_MS = 30000;

const StudyGroupsContext = createContext(null);

export const useStudyGroups = () => useContext(StudyGroupsContext);

export class GroupApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const seenKey = (email) => `asv_group_seen_${email}`;

function loadSeen(email) {
  try {
    return JSON.parse(localStorage.getItem(seenKey(email)) || "{}");
  } catch {
    return {};
  }
}

export const StudyGroupsProvider = ({ children }) => {
  const { user } = useAuth();
  const signedIn = Boolean(user?.token && !user?.isAuth0);

  const [groups, setGroups] = useState([]);
  const [invites, setInvites] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupsLoaded, setGroupsLoaded] = useState(false); // first load finished
  const [me, setMe] = useState(null); // {email, username, display_name, ...}
  const [seen, setSeen] = useState({});
  const [toasts, setToasts] = useState([]);
  const [addTarget, setAddTarget] = useState(null); // item being added to a group
  const [createOpen, setCreateOpen] = useState(false);
  const toastId = useRef(0);

  const api = useCallback(
    async (path, { method = "GET", body } = {}) => {
      if (!user?.token) throw new GroupApiError(401, "Please sign in first.");
      const res = await fetch(apiRoute(path), {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!res.ok) {
        throw new GroupApiError(res.status, data?.error || data?.message || "Something went wrong. Please try again.");
      }
      return data;
    },
    [user]
  );

  const notify = useCallback((message, { tone = "info", action } = {}) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, message, tone, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 8000 : 4000);
  }, []);
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const loadGroups = useCallback(async () => {
    if (!signedIn) return;
    try {
      setLoadingGroups(true);
      const data = await api("groups");
      setGroups(data.groups || []);
      setInvites(data.invites || []);
    } catch (e) {
      // 401s are handled globally (AuthContext signs the user out).
      if (e.status !== 401) console.error("Failed to load study groups:", e);
    } finally {
      setLoadingGroups(false);
      setGroupsLoaded(true);
    }
  }, [api, signedIn]);

  const loadMe = useCallback(async () => {
    if (!signedIn) return;
    try {
      setMe(await api("users/me"));
    } catch (e) {
      if (e.status !== 401) console.error("Failed to load profile:", e);
    }
  }, [api, signedIn]);

  useEffect(() => {
    if (!signedIn) {
      setGroups([]);
      setInvites([]);
      setGroupsLoaded(false);
      setMe(null);
      return undefined;
    }
    setSeen(loadSeen(user.email));
    loadGroups();
    loadMe();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadGroups();
    }, LIST_POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && loadGroups();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [signedIn, user?.email, loadGroups, loadMe]);

  const markSeen = useCallback(
    (groupId, lastActivityAt) => {
      if (!user?.email || !groupId || !lastActivityAt) return;
      setSeen((prev) => {
        if (prev[groupId] && prev[groupId] >= lastActivityAt) return prev;
        const next = { ...prev, [groupId]: lastActivityAt };
        try {
          localStorage.setItem(seenKey(user.email), JSON.stringify(next));
        } catch {
          /* private mode: unread dots just won't persist */
        }
        return next;
      });
    },
    [user?.email]
  );

  const isUnread = useCallback(
    (group) => Boolean(group?.last_activity_at && (!seen[group.id] || seen[group.id] < group.last_activity_at)),
    [seen]
  );

  const unreadCount = useMemo(
    () => groups.filter(isUnread).length + invites.length,
    [groups, invites, isUnread]
  );

  const createGroup = useCallback(
    async (name, description = "") => {
      const group = await api("groups", { method: "POST", body: { name, description } });
      markSeen(group.id, group.last_activity_at);
      setGroups((g) => [group, ...g]);
      return group;
    },
    [api, markSeen]
  );

  const respondToInvite = useCallback(
    async (groupId, accept) => {
      await api(`groups/${groupId}/invites/${accept ? "accept" : "decline"}`, { method: "POST" });
      await loadGroups();
    },
    [api, loadGroups]
  );

  // ---- "Add to group" -----------------------------------------------------
  // An item is one of:
  //   {kind: "discourse", label, payload}  payload = {saved_discourse_id} or
  //                                        discourse fields (+ annotations)
  //   {kind: "thread", label, threadId}
  const openAddToGroup = useCallback(
    (item) => {
      if (!signedIn) {
        notify("Sign in to use study groups.", { tone: "error" });
        return;
      }
      setAddTarget(item);
    },
    [signedIn, notify]
  );
  const closeAddToGroup = useCallback(() => setAddTarget(null), []);

  const addItemToGroup = useCallback(
    async (groupId, item) => {
      if (item.kind === "thread") {
        return api(`groups/${groupId}/threads`, { method: "POST", body: { thread_id: item.threadId } });
      }
      return api(`groups/${groupId}/discourses`, { method: "POST", body: item.payload });
    },
    [api]
  );

  const value = {
    api,
    groups,
    invites,
    loadingGroups,
    groupsLoaded,
    loadGroups,
    me,
    setMe,
    loadMe,
    createGroup,
    respondToInvite,
    markSeen,
    isUnread,
    unreadCount,
    toasts,
    notify,
    dismissToast,
    addTarget,
    openAddToGroup,
    closeAddToGroup,
    addItemToGroup,
    createOpen,
    setCreateOpen,
  };

  return <StudyGroupsContext.Provider value={value}>{children}</StudyGroupsContext.Provider>;
};

// Payload helpers shared by every "Add to group" entry point.

// A discourse as the reader/Reply/Browse know it -> group payload. Uses the
// saved record when there is one (so all its highlights come along).
export function discoursePayload({ savedId, articleId, title, collection, content, link, annotations }) {
  if (savedId && !annotations) return { saved_discourse_id: savedId };
  return {
    article_uuid: articleId || (link || "").replace("/blog/", ""),
    title,
    collection_name: collection || "",
    content_preview: (content || "").slice(0, 2000),
    link: link || (articleId ? `/blog/${articleId}` : ""),
    ...(annotations ? { annotations } : {}),
  };
}

export function splitSavedTitle(full) {
  const m = (full || "").match(/^(.*?) of "(.*)"$/);
  return m ? { title: m[1], source: m[2] } : { title: full || "", source: "" };
}
