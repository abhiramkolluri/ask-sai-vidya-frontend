import React from "react";

const FIRST = 24;

export function TopicChip({ topic, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen({ topic: topic.name })}
      className="inline-flex items-baseline gap-2 rounded-full border border-orange-200 bg-white px-4 py-2 text-[17px] text-gray-900 transition hover:border-primary hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      {topic.name}
      <span className="text-base text-primary">
        {topic.count}
        <span className="sr-only"> discourses</span>
      </span>
    </button>
  );
}

// Sai Rhythms' topic tags. `topics` arrives with the most used first, and is
// missing when the API is older than this page.
// Topics with a single talk are left to the search box and the reader's own links.
export default function TopicsSection({ topics: everyTopic = [], onOpen }) {
  const [all, setAll] = React.useState(false);
  const topics = everyTopic.filter((topic) => topic.count > 1);
  if (topics.length === 0) return null;
  const shown = all ? [...topics].sort((a, b) => a.name.localeCompare(b.name)) : topics.slice(0, FIRST);
  return (
    <section className="mb-12">
      <div className="mb-4 border-b border-orange-200 pb-3">
        <h2 className="text-[28px] font-semibold leading-tight text-gray-900">Topics</h2>
        <p className="mt-1 text-[17px] leading-relaxed text-gray-700">Discourses on one subject, from every collection.</p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {shown.map((topic) => (
          <TopicChip key={topic.name} topic={topic} onOpen={onOpen} />
        ))}
      </div>
      {topics.length > FIRST && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="mt-3 rounded-md px-2 py-2 text-base font-semibold text-primary hover:bg-orange-50"
        >
          {all ? "Show fewer" : `Show all ${topics.length} topics`}
        </button>
      )}
    </section>
  );
}
