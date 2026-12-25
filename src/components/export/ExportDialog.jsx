import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { IoMdClose } from "react-icons/io";
import { IoArrowDown, IoArrowUp, IoTrashOutline } from "react-icons/io5";
import { FaSpinner } from "react-icons/fa";
import { useExportOutline, useExportRender } from "./useExport";

const FORMATS = [
  { id: "pptx", label: "PowerPoint", hint: "Slides with quotes and speaker notes" },
  { id: "docx", label: "Word document", hint: "Sections with block quotes and references" },
];

const inputCls =
  "w-full rounded-lg border border-gray-200 px-3 py-2 text-base text-gray-800 focus:border-orange-400 focus:outline-none";

/**
 * Export the given sources as a cited PowerPoint or Word file.
 *
 * Flow: pick format (+ optional title/audience) -> AI drafts an outline ->
 * user edits headings/bullets, reorders or removes slides -> download.
 * Quotes are shown read-only: the server inserts them verbatim from the corpus.
 */
export default function ExportDialog({ open, onClose, sources, topic = "", token, sourceLabel = "" }) {
  const [format, setFormat] = useState("pptx");
  const [title, setTitle] = useState("");
  const [audience, setAudience] = useState("");
  const [outline, setOutline] = useState(null);
  const [sourceList, setSourceList] = useState([]);
  const outlineM = useExportOutline(token);
  const renderM = useExportRender(token);

  useEffect(() => {
    if (!open) {
      setOutline(null);
      setSourceList([]);
      outlineM.reset();
      renderM.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const byId = useMemo(() => Object.fromEntries(sourceList.map((s) => [s.id, s])), [sourceList]);

  if (!open) return null;

  const draft = () =>
    outlineM.mutate(
      { sources, format, title: title || undefined, audience: audience || undefined, topic: topic || undefined },
      {
        onSuccess: (data) => {
          setOutline(data.outline);
          setSourceList(data.sources || []);
        },
      }
    );

  const download = () => renderM.mutate({ sources, format, outline });

  const updateSlide = (si, li, patch) =>
    setOutline((o) => ({
      ...o,
      sections: o.sections.map((sec, i) =>
        i !== si ? sec : { ...sec, slides: sec.slides.map((sl, j) => (j !== li ? sl : { ...sl, ...patch })) }
      ),
    }));

  const moveSlide = (si, li, dir) =>
    setOutline((o) => ({
      ...o,
      sections: o.sections.map((sec, i) => {
        if (i !== si) return sec;
        const slides = [...sec.slides];
        const j = li + dir;
        if (j < 0 || j >= slides.length) return sec;
        [slides[li], slides[j]] = [slides[j], slides[li]];
        return { ...sec, slides };
      }),
    }));

  const removeSlide = (si, li) =>
    setOutline((o) => ({
      ...o,
      sections: o.sections
        .map((sec, i) => (i !== si ? sec : { ...sec, slides: sec.slides.filter((_, j) => j !== li) }))
        .filter((sec) => sec.slides.length > 0),
    }));

  const slideCount = outline ? outline.sections.reduce((n, s) => n + s.slides.length, 0) : 0;
  const busy = outlineM.isLoading || renderM.isLoading;
  const error = outlineM.error || renderM.error;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onClick={busy ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h2 id="export-title" className="text-lg font-semibold text-gray-900" style={{ fontFamily: "'EB Garamond', serif" }}>
              {outline ? "Review your outline" : "Create a presentation or document"}
            </h2>
            {sourceLabel && <p className="mt-0.5 text-base text-gray-700">{sourceLabel}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded-full p-2 text-gray-700 hover:bg-gray-100 disabled:opacity-40">
            <IoMdClose size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {!outline ? (
            <div className="space-y-4">
              <fieldset>
                <legend className="mb-2 text-base font-medium text-gray-700">Format</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {FORMATS.map((f) => (
                    <label
                      key={f.id}
                      className={`cursor-pointer rounded-xl border p-3 transition ${format === f.id ? "border-orange-500 bg-orange-50" : "border-gray-200 hover:border-orange-300"}`}
                    >
                      <input type="radio" name="export-format" value={f.id} checked={format === f.id} onChange={() => setFormat(f.id)} className="sr-only" />
                      <div className="text-base font-semibold text-gray-900">{f.label}</div>
                      <div className="text-sm text-gray-700">{f.hint}</div>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="block">
                <span className="mb-1 block text-base font-medium text-gray-700">Title <span className="font-normal text-gray-600">(optional)</span></span>
                <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="We'll suggest one" />
              </label>
              <label className="block">
                <span className="mb-1 block text-base font-medium text-gray-700">Audience <span className="font-normal text-gray-600">(optional)</span></span>
                <input className={inputCls} value={audience} onChange={(e) => setAudience(e.target.value)} maxLength={200} placeholder="e.g. Bal Vikas class, youth study circle" />
              </label>
              <p className="text-sm leading-relaxed text-gray-700">
                AI drafts the structure. Quotations are inserted word-for-word from the discourses, each with its source.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Title</span>
                <input className={`${inputCls} font-semibold`} value={outline.title} maxLength={120} onChange={(e) => setOutline({ ...outline, title: e.target.value })} />
              </label>
              {outline.sections.map((sec, si) => (
                <section key={si}>
                  <input
                    className="mb-2 w-full border-b border-transparent bg-transparent text-base font-semibold text-[#BC5B01] focus:border-orange-300 focus:outline-none"
                    value={sec.heading}
                    maxLength={120}
                    aria-label={`Section ${si + 1} heading`}
                    onChange={(e) =>
                      setOutline({ ...outline, sections: outline.sections.map((s, i) => (i === si ? { ...s, heading: e.target.value } : s)) })
                    }
                  />
                  <div className="space-y-3">
                    {sec.slides.map((sl, li) => (
                      <div key={li} className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
                        <div className="flex items-center gap-1">
                          <input
                            className={`${inputCls} bg-white font-medium`}
                            value={sl.heading}
                            maxLength={120}
                            aria-label="Slide heading"
                            onChange={(e) => updateSlide(si, li, { heading: e.target.value })}
                          />
                          <button type="button" aria-label="Move up" onClick={() => moveSlide(si, li, -1)} disabled={li === 0} className="rounded p-2 text-gray-700 hover:bg-white disabled:opacity-30"><IoArrowUp /></button>
                          <button type="button" aria-label="Move down" onClick={() => moveSlide(si, li, 1)} disabled={li === sec.slides.length - 1} className="rounded p-2 text-gray-700 hover:bg-white disabled:opacity-30"><IoArrowDown /></button>
                          <button type="button" aria-label="Remove" onClick={() => removeSlide(si, li)} disabled={slideCount <= 1} className="rounded p-2 text-gray-700 hover:bg-white hover:text-red-600 disabled:opacity-30"><IoTrashOutline /></button>
                        </div>
                        {format === "docx" && (
                          <textarea
                            className={`${inputCls} mt-2 bg-white`}
                            rows={3}
                            value={sl.body}
                            aria-label="Paragraph"
                            onChange={(e) => updateSlide(si, li, { body: e.target.value })}
                          />
                        )}
                        {(format === "pptx" || (sl.bullets && sl.bullets.length > 0)) && (
                          <textarea
                            className={`${inputCls} mt-2 bg-white`}
                            rows={Math.max(2, (sl.bullets || []).length)}
                            value={(sl.bullets || []).join("\n")}
                            aria-label="Bullets, one per line"
                            placeholder="One bullet per line"
                            onChange={(e) => updateSlide(si, li, { bullets: e.target.value.split("\n") })}
                          />
                        )}
                        {(sl.source_refs || []).map((ref) =>
                          byId[ref] ? (
                            <div key={ref} className="mt-2 flex items-start gap-2 border-l-2 border-orange-300 pl-3">
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 text-base italic text-gray-700" style={{ fontFamily: "'EB Garamond', serif" }}>
                                  &ldquo;{byId[ref].quotes?.[0]}&rdquo;
                                </p>
                                <p className="mt-0.5 truncate text-sm text-gray-700">— {byId[ref].attribution}</p>
                              </div>
                              <button
                                type="button"
                                aria-label="Remove quote from this slide"
                                className="rounded p-1 text-gray-400 hover:text-red-600"
                                onClick={() => updateSlide(si, li, { source_refs: sl.source_refs.filter((r) => r !== ref) })}
                              >
                                <IoMdClose size={14} />
                              </button>
                            </div>
                          ) : null
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-base text-red-700">{error.message}</p>}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-5 py-3">
          {outline ? (
            <button type="button" onClick={() => setOutline(null)} disabled={busy} className="text-base text-gray-600 hover:text-gray-900 disabled:opacity-40">
              Start over
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={outline ? download : draft}
            disabled={busy}
            className="flex items-center gap-2 rounded-lg bg-[#BC5B01] px-4 py-2.5 text-base font-medium text-white transition hover:bg-orange-600 disabled:opacity-60"
          >
            {busy && <FaSpinner className="animate-spin" />}
            {outlineM.isLoading
              ? "Drafting outline…"
              : renderM.isLoading
              ? "Building file…"
              : outline
              ? `Download .${format}`
              : "Draft outline"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
