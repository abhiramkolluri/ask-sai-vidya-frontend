import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MdGroups, MdAdd } from "react-icons/md";
import Modal from "./Modal";
import CreateGroupDialog from "./CreateGroupDialog";
import { useStudyGroups } from "../../contexts/StudyGroupsContext";
import { useSavedDiscourses } from "../../contexts/SavedDiscoursesContext";

// One dialog for every "Add to group" entry point (bookmark, highlight,
// comment, saved discourse, chat thread). Mounted once in App; opened with
// openAddToGroup(item). Items are COPIED into the group: the user's own saved
// discourse or thread is left exactly as it was.
export default function AddToGroupDialog() {
  const { addTarget, closeAddToGroup, groups, addItemToGroup, notify, loadGroups } = useStudyGroups();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const { savedDiscourses } = useSavedDiscourses();
  // Notes on a saved discourse are private: they're shared only if this is
  // ticked, and it starts unticked for every discourse.
  const [shareNotes, setShareNotes] = useState(false);
  useEffect(() => setShareNotes(false), [addTarget]);

  const savedId = addTarget?.payload?.saved_discourse_id;
  const noteCount = (savedId && savedDiscourses.find((s) => s.id === savedId)?.discourse?.highlights?.length) || 0;
  const sharedComment = addTarget?.payload?.annotations?.[0]?.comment;

  const close = () => {
    setError("");
    setBusyId(null);
    closeAddToGroup();
  };

  const add = async (group) => {
    if (!addTarget) return;
    const item = shareNotes && noteCount > 0
      ? { ...addTarget, payload: { ...addTarget.payload, include_annotations: true } }
      : addTarget;
    setBusyId(group.id);
    setError("");
    try {
      const result = await addItemToGroup(group.id, item);
      let message = `Added to "${group.name}"`;
      if (item.kind === "discourse" && result?.already_in_group) {
        message = result.annotations_added
          ? `Added ${result.annotations_added} annotation${result.annotations_added === 1 ? "" : "s"} to "${group.name}"`
          : `Already in "${group.name}"`;
      }
      notify(message, {
        action: { label: "Open group", onClick: () => navigate(`/home?tab=groups&group=${group.id}`) },
      });
      loadGroups();
      close();
    } catch (err) {
      setError(err.message);
      setBusyId(null);
    }
  };

  const what = addTarget?.kind === "thread" ? "this conversation" : addTarget?.annotationCount === 1 ? "this highlight" : "this discourse";

  return (
    <>
      <Modal open={Boolean(addTarget) && !creating} onClose={close} title="Add to study group">
        <div className="flex flex-col gap-4">
          <div className="rounded-lg bg-orange-50/70 px-3 py-2.5">
            <p className="text-[13px] text-gray-500">Adding {what}</p>
            <p className="truncate text-[15px] font-medium text-gray-800" title={addTarget?.label}>
              {addTarget?.label}
            </p>
            <p className="mt-1 text-[12px] text-gray-500">
              The group gets its own copy. Your personal version stays as it is.
            </p>
          </div>

          {noteCount > 0 && (
            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={shareNotes}
                onChange={(e) => setShareNotes(e.target.checked)}
                className="mt-1 accent-[#BC5B01]"
              />
              <span>
                Also share my {noteCount} private highlight{noteCount === 1 ? "" : "s"} and comments on this discourse
                <span className="block text-[12px] text-gray-500">
                  {shareNotes ? "Everyone in the group will see them." : "They'll stay visible only to you."}
                </span>
              </span>
            </label>
          )}
          {sharedComment && (
            <p className="text-sm text-gray-700">
              Your comment will be shared with it: <span className="font-medium">“{sharedComment}”</span>
            </p>
          )}

          {groups.length > 0 ? (
            <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => add(g)}
                  className="flex items-center gap-3 rounded-xl border border-gray-100 px-3 py-2.5 text-left transition-colors hover:border-orange-200 hover:bg-orange-50/60 disabled:opacity-60"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[#BC5B01]">
                    <MdGroups size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-gray-800">{g.name}</span>
                    {g.description && <span className="block truncate text-[12px] text-gray-500">{g.description}</span>}
                  </span>
                  {busyId === g.id && <span className="text-[12px] text-gray-500">Adding…</span>}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">You're not in any study groups yet.</p>
          )}

          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-orange-300 px-3 py-2.5 text-sm font-medium text-[#BC5B01] hover:bg-orange-50"
          >
            <MdAdd size={18} />
            New study group
          </button>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </Modal>

      <CreateGroupDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(group) => {
          setCreating(false);
          add(group);
        }}
      />
    </>
  );
}
