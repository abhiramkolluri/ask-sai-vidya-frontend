import React, { useCallback, useEffect, useRef, useState } from "react";
import { FaSpinner } from "react-icons/fa";
import { BsTrash } from "react-icons/bs";
import {
  MdChevronRight, MdCreateNewFolder, MdEdit, MdFileDownload, MdFolder, MdPictureAsPdf, MdSlideshow, MdUploadFile,
} from "react-icons/md";
import Modal, { PrimaryButton, SecondaryButton } from "./Modal";
import { useStudyGroups } from "../../contexts/StudyGroupsContext";
import { timeAgo } from "./timeAgo";

// Slides shared in a group, in folders. Files go straight between the browser
// and storage using short-lived links from the backend (group_files.py).

const ACCEPT = ".pdf,.pptx,.ppt,.odp,.key";
// Mirrors group_files.py, to refuse a large file before uploading any of it.
const MAX_FILE_MB = 25;

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
const isPdf = (name) => /\.pdf$/i.test(name);

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Folders from the top level down to `folderId`.
function pathTo(folders, folderId) {
  const path = [];
  let folder = folders.find((f) => f.id === folderId);
  while (folder && !path.includes(folder)) {
    path.unshift(folder);
    const parentId = folder.parent_id;
    folder = folders.find((f) => f.id === parentId);
  }
  return path;
}

export default function GroupFiles({ groupId, isOwner, myEmail, lastActivity }) {
  const { api, notify } = useStudyGroups();
  const base = `groups/${groupId}`;
  const [data, setData] = useState(null); // {folders, files}
  const [error, setError] = useState("");
  const [openFolderId, setOpenFolderId] = useState(null);
  const [uploading, setUploading] = useState("");
  const [dialog, setDialog] = useState(null); // {kind: "create" | "folder" | "file" | "delete", item?, isFolder?}
  const picker = useRef(null);

  const load = useCallback(async () => {
    try {
      setData(await api(`${base}/files`));
      setError("");
    } catch (e) {
      if (e.status !== 401) setError(e.message);
    }
  }, [api, base]);

  // Reloads when the group's activity changes rather than on its own timer.
  useEffect(() => {
    load();
  }, [load, lastActivity]);

  if (!data) {
    return error ? (
      <div className="flex flex-col items-center gap-3 py-12 text-center text-sm text-gray-600">
        <p>Couldn't load the slides. {error}</p>
        <SecondaryButton onClick={load}>Try again</SecondaryButton>
      </div>
    ) : (
      <div className="flex justify-center py-12"><FaSpinner className="animate-spin text-orange-400" size={24} /></div>
    );
  }

  const path = pathTo(data.folders, openFolderId);
  // If someone deleted the open folder, this falls back to the top level.
  const folderId = path.length ? openFolderId : null;
  const folders = data.folders.filter((f) => f.parent_id === folderId).sort(byName);
  const files = data.files.filter((f) => f.folder_id === folderId).sort(byName);

  const upload = async (picked) => {
    let done = 0;
    for (const file of picked) {
      setUploading(picked.length > 1 ? `Uploading ${file.name} (${done + 1} of ${picked.length})…` : `Uploading ${file.name}…`);
      try {
        if (file.size > MAX_FILE_MB * 1024 * 1024) {
          throw new Error(`it's over ${MAX_FILE_MB} MB. Saving the deck as a PDF usually makes it much smaller.`);
        }
        const started = await api(`${base}/files`, {
          method: "POST",
          body: { name: file.name, size: file.size, folder_id: folderId },
        });
        const res = await fetch(started.upload_url, {
          method: "PUT",
          headers: { "Content-Type": started.content_type },
          body: file,
        });
        if (!res.ok) throw new Error("the upload didn't finish. Please try again.");
        await api(`${base}/files/${started.file.id}/complete`, { method: "POST" });
        done += 1;
      } catch (e) {
        notify(`${file.name}: ${e.message}`, { tone: "error" });
      }
    }
    setUploading("");
    if (done) notify(done === 1 ? "Uploaded 1 file" : `Uploaded ${done} files`);
    await load();
  };

  const openFile = async (file, download = false) => {
    // Open the tab during the click: browsers block one opened after waiting.
    const tab = isPdf(file.name) && !download ? window.open("", "_blank") : null;
    if (tab) tab.opener = null;
    try {
      const { url } = await api(`${base}/files/${file.id}/link${download ? "?download=1" : ""}`);
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch (e) {
      tab?.close();
      notify(e.message, { tone: "error" });
    }
  };

  const save = async (request, message) => {
    await request();
    setDialog(null);
    notify(message);
    await load();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Folder" className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 text-sm">
          {[{ id: null, name: "All slides" }, ...path].map((f, i) => (
            <React.Fragment key={f.id || "top"}>
              {i > 0 && <MdChevronRight size={16} className="text-gray-400" />}
              <button
                type="button"
                onClick={() => setOpenFolderId(f.id)}
                aria-current={f.id === folderId ? "true" : undefined}
                className={`max-w-[14rem] truncate rounded px-1.5 py-1 ${
                  f.id === folderId ? "font-semibold text-gray-900" : "text-gray-500 hover:text-[#BC5B01]"
                }`}
              >
                {f.name}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <SecondaryButton onClick={() => setDialog({ kind: "create" })} className="flex items-center gap-1.5">
          <MdCreateNewFolder size={17} /> New folder
        </SecondaryButton>
        <PrimaryButton onClick={() => picker.current?.click()} disabled={Boolean(uploading)} className="flex items-center gap-1.5">
          <MdUploadFile size={17} /> Upload slides
        </PrimaryButton>
        <input
          ref={picker}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          aria-label="Choose slides to upload"
          onChange={(e) => {
            const picked = Array.from(e.target.files || []);
            e.target.value = ""; // so the same file can be picked again
            if (picked.length) upload(picked);
          }}
        />
      </div>

      {uploading && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-orange-50 px-3 py-2 text-sm text-gray-700">
          <FaSpinner className="shrink-0 animate-spin text-orange-400" /> <span className="truncate">{uploading}</span>
        </p>
      )}

      {folders.length === 0 && files.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-orange-200 bg-white/70 py-12 text-center">
          <MdSlideshow size={36} className="mb-3 text-[#BC5B01]/40" />
          <p className="text-[16px] text-gray-700">{folderId ? "This folder is empty" : "No slides yet"}</p>
          <p className="mt-1 max-w-sm px-4 text-sm text-gray-500">
            {folderId
              ? "Upload slides here, or add a folder inside it."
              : "Make a folder for each session, then upload its slides. PDF, PowerPoint, Keynote and OpenDocument files work."}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {folders.map((f) => (
            <Row
              key={f.id}
              icon={MdFolder}
              name={f.name}
              detail={describeContents(data, f.id)}
              onOpen={() => setOpenFolderId(f.id)}
              canEdit={isOwner || f.created_by === myEmail}
              canDelete={isOwner}
              onEdit={() => setDialog({ kind: "folder", item: f })}
              onDelete={() => setDialog({ kind: "delete", item: f, isFolder: true })}
            />
          ))}
          {files.map((f) => (
            <Row
              key={f.id}
              icon={isPdf(f.name) ? MdPictureAsPdf : MdSlideshow}
              name={f.name}
              detail={`${formatSize(f.size)} · ${f.uploaded_by_name || f.uploaded_by} · ${timeAgo(f.uploaded_at)}`}
              onOpen={() => openFile(f)}
              onDownload={() => openFile(f, true)}
              canEdit={isOwner || f.uploaded_by === myEmail}
              canDelete={isOwner}
              onEdit={() => setDialog({ kind: "file", item: f })}
              onDelete={() => setDialog({ kind: "delete", item: f })}
            />
          ))}
        </ul>
      )}

      {dialog?.kind === "create" && (
        <NameDialog
          title="New folder"
          placeholder="e.g. Session 1"
          action="Create"
          onClose={() => setDialog(null)}
          onSave={({ name }) =>
            save(() => api(`${base}/folders`, { method: "POST", body: { name, parent_id: folderId } }), "Folder created")
          }
        />
      )}
      {dialog?.kind === "folder" && (
        <NameDialog
          title="Rename folder"
          initial={dialog.item.name}
          onClose={() => setDialog(null)}
          onSave={({ name }) =>
            save(() => api(`${base}/folders/${dialog.item.id}`, { method: "PUT", body: { name } }), "Folder renamed")
          }
        />
      )}
      {dialog?.kind === "file" && (
        <NameDialog
          title="Rename or move"
          initial={dialog.item.name}
          folders={data.folders}
          initialFolder={dialog.item.folder_id}
          onClose={() => setDialog(null)}
          onSave={(body) => save(() => api(`${base}/files/${dialog.item.id}`, { method: "PUT", body }), "Saved")}
        />
      )}
      {dialog?.kind === "delete" && (
        <DeleteDialog
          item={dialog.item}
          isFolder={dialog.isFolder}
          onClose={() => setDialog(null)}
          onDelete={() =>
            save(
              () => api(`${base}/${dialog.isFolder ? "folders" : "files"}/${dialog.item.id}`, { method: "DELETE" }),
              "Deleted"
            )
          }
        />
      )}
    </div>
  );
}

function describeContents({ folders, files }, id) {
  const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const inside = folders.filter((f) => f.parent_id === id).length;
  const slides = count(files.filter((f) => f.folder_id === id).length, "file");
  return inside ? `${count(inside, "folder")}, ${slides}` : slides;
}

function Row({ icon: Icon, name, detail, onOpen, onDownload, canEdit, canDelete, onEdit, onDelete }) {
  const action = "shrink-0 rounded p-2 text-gray-400 hover:bg-orange-50 hover:text-[#BC5B01]";
  return (
    <li className="flex items-center gap-1 rounded-xl border border-gray-100 bg-white p-3 shadow-sm hover:border-orange-200 sm:p-4">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Icon size={24} className="shrink-0 text-[#BC5B01]" />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold text-gray-900">{name}</span>
          <span className="block truncate text-[12px] text-gray-400">{detail}</span>
        </span>
      </button>
      {onDownload && (
        <button type="button" onClick={onDownload} className={action} aria-label={`Download ${name}`} title="Download">
          <MdFileDownload size={18} />
        </button>
      )}
      {canEdit && (
        <button type="button" onClick={onEdit} className={action} aria-label={`Edit ${name}`} title={onDownload ? "Rename or move" : "Rename"}>
          <MdEdit size={17} />
        </button>
      )}
      {canDelete && (
        <button type="button" onClick={onDelete} className="shrink-0 rounded p-2 text-red-500 hover:bg-red-50" aria-label={`Delete ${name}`} title="Delete">
          <BsTrash size={15} />
        </button>
      )}
    </li>
  );
}

const field =
  "rounded-lg border border-gray-200 px-3 py-2 text-[15px] font-normal outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100";

function NameDialog({ title, initial = "", placeholder, action = "Save", folders, initialFolder, onClose, onSave }) {
  const [name, setName] = useState(initial);
  const [folder, setFolder] = useState(initialFolder || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(folders ? { name: name.trim(), folder_id: folder || null } : { name: name.trim() });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const options = (folders || [])
    .map((f) => ({ id: f.id, name: pathTo(folders, f.id).map((p) => p.name).join(" / ") }))
    .sort(byName);

  return (
    <Modal open onClose={onClose} title={title}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
          Name
          <input autoFocus value={name} maxLength={120} placeholder={placeholder} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        {folders && (
          <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
            Folder
            <select value={folder} onChange={(e) => setFolder(e.target.value)} className={`${field} bg-white`}>
              <option value="">All slides (no folder)</option>
              {options.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-3">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={!name.trim() || saving}>{action}</PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ item, isFolder, onClose, onDelete }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const confirm = async () => {
    setBusy(true);
    try {
      await onDelete();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={isFolder ? "Delete this folder?" : "Delete this file?"}>
      <p className="mb-4 text-sm leading-relaxed text-gray-600">
        {isFolder ? `"${item.name}" will be deleted. Only empty folders can be deleted.` : `"${item.name}" will be deleted for everyone in the group. This can't be undone.`}
      </p>
      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-3">
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <button
          type="button"
          onClick={confirm}
          disabled={busy}
          className="rounded-lg border border-red-100 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-50"
        >
          Delete
        </button>
      </div>
    </Modal>
  );
}
