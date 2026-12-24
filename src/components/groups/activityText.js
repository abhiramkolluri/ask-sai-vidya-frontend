import { splitSavedTitle } from "../../contexts/StudyGroupsContext";

// Human-readable lines for the activity feed (backend: groups.py::_log).
export function describeActivity(a) {
  const who = a.actor_name || a.actor_email || "Someone";
  const title = splitSavedTitle(a.summary || "").title;
  switch (a.action) {
    case "created_group":
      return `${who} created the group`;
    case "renamed_group":
      return `${who} renamed the group to "${a.summary}"`;
    case "invited":
      return `${who} invited ${a.summary || "someone"}`;
    case "joined":
      return `${who} joined`;
    case "declined":
      return `${who} declined the invitation`;
    case "left":
      return `${who} left the group`;
    case "removed_member":
      return `${who} removed ${a.summary || "a member"}`;
    case "added_discourse":
      return `${who} added "${title}"`;
    case "added_annotations":
      return `${who} added highlights to "${title}"`;
    case "removed_discourse":
      return `${who} removed "${title}"`;
    case "added_highlight":
      return `${who} highlighted a passage in "${title}"`;
    case "added_comment":
      return `${who} commented on "${title}"`;
    case "edited_comment":
      return `${who} edited a comment on "${title}"`;
    case "deleted_annotation":
      return `${who} removed an annotation from "${title}"`;
    case "added_thread":
      return `${who} shared the conversation "${a.summary}"`;
    case "removed_thread":
      return `${who} removed the conversation "${a.summary}"`;
    case "added_file":
      return `${who} uploaded "${a.summary}"`;
    case "removed_file":
      return `${who} deleted the file "${a.summary}"`;
    case "created_folder":
      return `${who} created the folder "${a.summary}"`;
    default:
      return `${who} made a change`;
  }
}

export function timeAgo(iso) {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const s = Math.max(0, (Date.now() - then) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
