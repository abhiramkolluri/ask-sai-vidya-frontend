import { useMutation } from "react-query";
import { apiRoute } from "../../helpers/apiRoute";

// Two-step export (see backend docexport/): POST /export/outline drafts a cited
// outline with one LLM call; POST /export/render turns the (possibly edited)
// outline into a .pptx/.docx. Sources are re-resolved server-side both times,
// so quote text always comes from the corpus, never from this client.

export const MAX_EXPORT = 20; // the server's limit, docexport MAX_SOURCES

async function postJson(path, body, token) {
  const res = await fetch(apiRoute(path), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    // fall through to the generic error below
  }
  if (!res.ok) {
    throw new Error(
      (data && data.error) ||
        (res.status === 401 ? "Please sign in again to export." : "Export failed. Please try again.")
    );
  }
  return data;
}

export function downloadBase64File({ filename, mime, data_base64 }) {
  const bin = atob(data_base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useExportOutline(token) {
  return useMutation((body) => postJson("export/outline", body, token));
}

export function useExportRender(token) {
  return useMutation((body) => postJson("export/render", body, token), {
    onSuccess: (file) => downloadBase64File(file),
  });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Source spec from verified search citations (pending/unverified ones are skipped). */
export function sourcesFromCitations(citations = []) {
  return {
    search_results: citations
      .filter((c) => c && (c.passage_id || c._id))
      .slice(0, MAX_EXPORT)
      .map((c) => ({ _id: c._id, passage_id: c.passage_id, best_sentence: c.best_sentence || "" })),
  };
}

/** Source spec from saved discourses (only ids the server has persisted). */
export function sourcesFromSaved(saved = []) {
  return {
    saved_discourse_ids: saved
      .map((s) => s && s.id)
      .filter((id) => typeof id === "string" && UUID_RE.test(id))
      .slice(0, MAX_EXPORT),
  };
}
