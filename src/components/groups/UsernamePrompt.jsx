import React, { useEffect, useState } from "react";
import Modal, { PrimaryButton } from "./Modal";
import { useAuth } from "../../contexts/AuthContext";
import { useStudyGroups } from "../../contexts/StudyGroupsContext";

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

// Shown once to a signed-in user who has no username yet (everyone who signed
// up before usernames existed, and every Google sign-in). Usernames are how
// people find each other for study groups, so it can't be skipped.
export default function UsernamePrompt() {
  const { user } = useAuth();
  const { me, setMe, api } = useStudyGroups();
  const [value, setValue] = useState("");
  const [status, setStatus] = useState(null); // null | "checking" | "ok" | "taken" | "invalid"
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const open = Boolean(user?.token && me && !me.username);
  const normalised = value.trim().replace(/^@/, "").toLowerCase();

  useEffect(() => {
    if (!open || !normalised) {
      setStatus(null);
      return undefined;
    }
    if (!USERNAME_RE.test(normalised)) {
      setStatus("invalid");
      return undefined;
    }
    setStatus("checking");
    const t = setTimeout(async () => {
      try {
        const r = await api(`users/username-available?username=${encodeURIComponent(normalised)}`);
        setStatus(r.available ? "ok" : "taken");
      } catch {
        setStatus(null);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [normalised, open, api]);

  const submit = async (e) => {
    e?.preventDefault();
    if (status !== "ok") return;
    setSaving(true);
    setError("");
    try {
      const profile = await api("users/me/username", {
        method: "PUT",
        body: { username: normalised, first_name: user.first_name || "", last_name: user.last_name || "" },
      });
      setMe(profile);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const hint = {
    invalid: "3–20 characters: lowercase letters, numbers, _ and .",
    taken: "That username is taken.",
    checking: "Checking…",
    ok: "Available",
  }[status];

  return (
    <Modal open={open} dismissible={false} title="Choose a username">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-sm leading-relaxed text-gray-600">
          Study group members find each other by username. Pick one to continue. You only need to do this once.
        </p>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
          Username
          <div className="flex items-center rounded-lg border border-gray-200 px-3 focus-within:border-orange-300 focus-within:ring-2 focus-within:ring-orange-100">
            <span className="text-gray-400">@</span>
            <input
              autoFocus
              value={value}
              maxLength={21}
              onChange={(e) => setValue(e.target.value)}
              placeholder="your_name"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="w-full bg-transparent px-1 py-2 text-[15px] font-normal outline-none"
            />
          </div>
          {hint && (
            <span className={`text-[13px] font-normal ${status === "ok" ? "text-green-700" : status === "checking" ? "text-gray-500" : "text-red-600"}`}>
              {hint}
            </span>
          )}
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end">
          <PrimaryButton type="submit" disabled={status !== "ok" || saving}>
            {saving ? "Saving…" : "Continue"}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
