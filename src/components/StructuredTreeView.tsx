import React, { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";

interface TreeItemProps {
  label?: string;
  value: unknown;
  depth: number;
}

const TreeItem: React.FC<TreeItemProps> = ({ label, value, depth }) => {
  const [open, setOpen] = useState(depth < 2);

  const isArray = Array.isArray(value);
  const isObject = value !== null && typeof value === "object" && !isArray;

  if (!isArray && !isObject) {
    let valClass = "text-slate-700 dark:text-slate-200";
    let display = String(value);

    if (typeof value === "string") {
      valClass = "text-emerald-600 dark:text-emerald-400";
      display = `"${value}"`;
    } else if (typeof value === "number") {
      valClass = "text-amber-600 dark:text-amber-400";
    } else if (typeof value === "boolean") {
      valClass = "text-purple-600 dark:text-purple-400";
    } else if (value === null) {
      valClass = "text-slate-400 italic";
      display = "null";
    }

    return (
      <div
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
        className="py-0.5 text-xs font-mono flex items-baseline gap-1.5"
      >
        {label !== undefined && (
          <span className="text-sky-600 dark:text-sky-400 shrink-0">
            {label}:
          </span>
        )}
        <span className={`${valClass} break-all`}>{display}</span>
      </div>
    );
  }

  const entries: [string, unknown][] = isArray
    ? value.map((item, idx) => [`[${idx}]`, item])
    : Object.entries(value as Record<string, unknown>);

  const summary = isArray
    ? `Array(${entries.length})`
    : `{${entries.length}}`;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{ paddingLeft: `${depth * 14}px` }}
        className="w-full text-left py-0.5 text-xs font-mono flex items-center gap-1 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 rounded"
      >
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
        {label !== undefined && (
          <span className="text-sky-600 dark:text-sky-400">{label}:</span>
        )}
        <span className="text-slate-500 dark:text-slate-400">{summary}</span>
      </button>

      {open &&
        entries.map(([k, v]) => (
          <TreeItem key={k} label={k} value={v} depth={depth + 1} />
        ))}
    </div>
  );
};

interface StructuredTreeViewProps {
  data: unknown;
}

export const StructuredTreeView: React.FC<StructuredTreeViewProps> = ({
  data,
}) => {
  return (
    <div className="p-3 select-text overflow-auto h-full">
      <TreeItem value={data} depth={0} />
    </div>
  );
};
