import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Modal, { PrimaryButton, SecondaryButton } from "./Modal";
import { useStudyGroups } from "../../contexts/StudyGroupsContext";

// "Create Study Group". Opened from the sidebar, the groups page, and the
// "Add to group" dialog (which passes onCreated to keep going).
export default function CreateGroupDialog({ open, onClose, onCreated, navigateOnCreate = true }) {
  const { createGroup, notify } = useStudyGroups();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setError("");
    }
  }, [open]);

  const submit = async (e) => {
    e?.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const group = await createGroup(name.trim(), description.trim());
      onClose();
      if (onCreated) {
        onCreated(group);
      } else {
        notify(`Created "${group.name}". Invite people from the group page.`);
        if (navigateOnCreate) navigate(`/home?tab=groups&group=${group.id}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create Study Group">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
          Name
          <input
            autoFocus
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Thursday Gita Vahini circle"
            className="rounded-lg border border-gray-200 px-3 py-2 text-[15px] font-normal outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
          Description <span className="font-normal text-gray-400">(optional)</span>
          <textarea
            value={description}
            maxLength={500}
            rows={2}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What will the group study?"
            className="resize-none rounded-lg border border-gray-200 px-3 py-2 text-[15px] font-normal outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-3">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={!name.trim() || saving}>
            {saving ? "Creating…" : "Create group"}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
