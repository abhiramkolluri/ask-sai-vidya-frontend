import React from "react";
import { groupByDecade, yearRange } from "../../helpers/collectionLabel";

const plural = (n) => `${n} ${n === 1 ? "discourse" : "discourses"}`;

function Card({ entry, onOpen }) {
  const name = entry.volume != null ? `Volume ${entry.volume}` : entry.year || "Undated";
  const years = yearRange(entry);
  return (
    <button
      type="button"
      onClick={() => onOpen(entry)}
      className="flex h-full flex-col rounded-lg border border-orange-200/70 bg-white px-4 py-3 text-left transition hover:border-primary hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="text-xl font-semibold leading-snug text-gray-900">{name}</span>
      {years && <span className="text-[17px] text-gray-800">{years}</span>}
      <span className="mt-0.5 text-base text-primary">{plural(entry.count)}</span>
    </button>
  );
}

// Sathya Sai Speaks, browsed by volume or by year. `volumes` is missing when
// the API is older than this page; the years then stand alone.
export default function SathyaSaiSpeaksSection({ description, volumes = [], years, view, onViewChange, onOpen }) {
  const byVolume = volumes.length > 0 && view !== "year";
  return (
    <section className="mb-12">
      <div className="mb-5 flex flex-col gap-4 border-b border-orange-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[28px] font-semibold leading-tight text-gray-900">Sathya Sai Speaks</h2>
          {description && <p className="mt-1 max-w-xl text-[17px] leading-relaxed text-gray-700">{description}</p>}
        </div>
        {volumes.length > 0 && (
          <div role="group" aria-label="Browse Sathya Sai Speaks" className="flex shrink-0 self-start rounded-lg border border-orange-200 bg-white p-1 sm:self-auto">
            {[
              ["volume", "By volume", byVolume],
              ["year", "By year", !byVolume],
            ].map(([key, label, active]) => (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => onViewChange(key)}
                className={`rounded-md px-4 py-1.5 text-base font-semibold transition-colors ${
                  active ? "bg-primary text-white" : "text-gray-800 hover:bg-orange-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {groupByDecade(byVolume ? volumes : years).map(({ title, items }) => (
        <div key={title} className="mb-6">
          <h3 className="mb-2 text-lg font-semibold text-gray-700">{title}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((entry) => (
              <Card key={entry.key} entry={entry} onOpen={onOpen} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
