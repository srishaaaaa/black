"use client";

import React, { useEffect, useState } from "react";

/**
 * Day / Month / Year picker shown as three small dropdowns (DD · MM · YYYY) instead of a
 * browser date box. Value in and out is "YYYY-MM-DD", or "" when not fully chosen.
 */
export default function DateParts({
  value,
  onChange,
  className = "",
  yearsBack = 6,
  yearsAhead = 1,
}: {
  value: string;
  onChange: (iso: string) => void;
  className?: string;
  yearsBack?: number;
  yearsAhead?: number;
}) {
  const parse = (v: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
    return m ? { y: m[1], m: m[2], d: m[3] } : { y: "", m: "", d: "" };
  };
  const [parts, setParts] = useState(parse(value));

  // Follow outside changes (period pills, Clear filters).
  useEffect(() => {
    setParts((cur) => {
      const next = parse(value);
      if (!value && (cur.y || cur.m || cur.d) && !(cur.y && cur.m && cur.d)) return cur; // keep a half-picked date
      return next.y === cur.y && next.m === cur.m && next.d === cur.d ? cur : next;
    });
  }, [value]);

  const update = (patch: Partial<typeof parts>) => {
    const next = { ...parts, ...patch };
    if (next.y && next.m && next.d) {
      const last = new Date(Number(next.y), Number(next.m), 0).getDate();
      if (Number(next.d) > last) next.d = String(last).padStart(2, "0");
      setParts(next);
      onChange(`${next.y}-${next.m}-${next.d}`);
    } else {
      setParts(next);
      if (value) onChange("");
    }
  };

  const thisYear = new Date().getFullYear();
  const years: string[] = [];
  for (let y = thisYear + yearsAhead; y >= thisYear - yearsBack; y--) years.push(String(y));
  if (parts.y && !years.includes(parts.y)) years.push(parts.y);
  const pad = (n: number) => String(n).padStart(2, "0");

  const sel =
    "appearance-none bg-transparent text-xs font-bold text-black outline-none cursor-pointer text-center rounded-md hover:bg-black/5 focus:bg-[#D4AF37]/10 px-1 py-0.5";

  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      <select aria-label="Day" value={parts.d} onChange={(e) => update({ d: e.target.value })} className={`${sel} w-[34px]`}>
        <option value="">DD</option>
        {Array.from({ length: 31 }, (_, i) => pad(i + 1)).map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      <span className="text-xs font-black text-black/30">/</span>
      <select aria-label="Month" value={parts.m} onChange={(e) => update({ m: e.target.value })} className={`${sel} w-[34px]`}>
        <option value="">MM</option>
        {Array.from({ length: 12 }, (_, i) => pad(i + 1)).map((m) => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>
      <span className="text-xs font-black text-black/30">/</span>
      <select aria-label="Year" value={parts.y} onChange={(e) => update({ y: e.target.value })} className={`${sel} w-[48px]`}>
        <option value="">YYYY</option>
        {years.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
    </span>
  );
}
