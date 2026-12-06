"use client";

import { useState } from "react";

type Course = {
  id: string;
  name: string;
  level: string;
  stream: string;
  duration: string | null;
  feesAnnual: number | null;
  seatsTotal: number | null;
  eligibility: string | null;
  confidence: number;
};

function CourseTable({ courses }: { courses: Course[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
            <th className="py-2 pr-4">Course</th>
            <th className="py-2 pr-4">Duration</th>
            <th className="py-2 pr-4">Annual Fees</th>
            <th className="py-2 pr-4">Seats</th>
            <th className="py-2 pr-4">Eligibility</th>
            <th className="py-2">Data</th>
          </tr>
        </thead>
        <tbody>
          {courses.map((c) => (
            <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50/50">
              <td className="py-3 pr-4">
                <div className="font-medium text-slate-800">{c.name}</div>
                <div className="text-xs text-slate-400">{c.stream}</div>
              </td>
              <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">{c.duration || "—"}</td>
              <td className="py-3 pr-4 font-semibold text-slate-800 whitespace-nowrap">
                {c.feesAnnual ? `₹${c.feesAnnual.toLocaleString("en-IN")}` : "—"}
              </td>
              <td className="py-3 pr-4 text-slate-600">{c.seatsTotal ?? "—"}</td>
              <td className="py-3 pr-4 text-slate-500 text-xs">{c.eligibility || "—"}</td>
              <td className="py-3">
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                    c.confidence >= 90
                      ? "bg-emerald-50 text-emerald-600"
                      : c.confidence >= 60
                      ? "bg-amber-50 text-amber-600"
                      : "bg-rose-50 text-rose-600"
                  }`}
                  title="Data confidence score from the AI extraction pipeline"
                >
                  {c.confidence}%
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function CourseTabs({
  ugCourses,
  pgCourses,
  otherCourses,
}: {
  ugCourses: Course[];
  pgCourses: Course[];
  otherCourses: Course[];
}) {
  const tabs: { key: string; label: string; courses: Course[] }[] = [
    { key: "ug", label: `Undergraduate (${ugCourses.length})`, courses: ugCourses },
    { key: "pg", label: `Postgraduate (${pgCourses.length})`, courses: pgCourses },
    { key: "other", label: `Diploma / Doctoral (${otherCourses.length})`, courses: otherCourses },
  ].filter((t) => t.courses.length > 0);

  const [active, setActive] = useState(tabs[0]?.key || "ug");

  return (
    <div>
      <div className="flex gap-1 border-b border-slate-100 mb-4 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setActive(t.key)}
            className={`text-sm font-semibold px-4 py-2 border-b-2 -mb-px whitespace-nowrap transition-colors ${
              active === t.key
                ? "border-brand text-brand"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => active === t.key && <CourseTable key={t.key} courses={t.courses} />)}
    </div>
  );
}
