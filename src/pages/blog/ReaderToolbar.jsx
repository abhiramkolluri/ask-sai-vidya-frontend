import React from "react";
import { Link } from "react-router-dom";

const BASE =
  "relative flex min-h-[46px] lg:min-h-[40px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[13px] font-medium text-gray-800 transition-colors hover:bg-orange-50 disabled:opacity-60 lg:flex-none lg:flex-row lg:gap-1.5 lg:px-2.5 lg:text-base";

// One reader action: icon over a short label on phones and tablets, icon beside the
// full label from `lg` up.
export function ToolbarButton({ icon, label, shortLabel = label, count = 0, to, className = "", ...rest }) {
  const content = (
    <>
      <span className="text-primary" aria-hidden="true">{icon}</span>
      <span className="whitespace-nowrap lg:hidden">{shortLabel}</span>
      <span className="hidden whitespace-nowrap lg:inline">{label}</span>
      {count > 0 && (
        <span className="absolute right-1 top-0.5 min-w-[20px] rounded-full bg-primary px-1.5 text-center text-[12px] font-semibold leading-5 text-white lg:static">
          {count}
        </span>
      )}
    </>
  );
  return to ? (
    <Link to={to} className={`${BASE} ${className}`} {...rest}>{content}</Link>
  ) : (
    <button type="button" className={`${BASE} ${className}`} {...rest}>{content}</button>
  );
}

// Every action for the discourse, in one bar that stays at the top of the
// screen while reading.
// `title` is empty until the page's own title has scrolled out of view. Its
// space is reserved (or, on small screens, it hangs below the bar), so showing
// it never moves the text being read.
export default function ReaderToolbar({ title, children }) {
  const [back, ...actions] = React.Children.toArray(children);
  return (
    <div
      role="toolbar"
      aria-label="Discourse actions"
      className="font-ui sticky top-0 z-30 border-y border-orange-200/70 bg-[#FFFCF8]/95 shadow-sm backdrop-blur"
    >
      <div className="flex items-center gap-0.5 px-2 py-1 lg:gap-1 lg:px-2.5">
        {back}
        <div aria-hidden="true" className="hidden min-w-0 flex-1 truncate px-3 text-center text-[17px] font-semibold text-gray-900 lg:block">
          {title}
        </div>
        {actions}
      </div>
      {title && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-full truncate border-b border-orange-200/70 bg-[#FFFCF8] px-4 py-1 text-center text-base font-semibold text-gray-900 lg:hidden"
        >
          {title}
        </div>
      )}
    </div>
  );
}
