"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { feeRange, initials, avatarGradient, typeBadgeClass } from "@/lib/format";

export type CollegeCardData = {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  type: string;
  category: string | null;
  streams: string;
  rating: number | null;
  reviewsCount: number;
  feesMin: number | null;
  feesMax: number | null;
  nirfRank: number | null;
  hostelAvailable: boolean;
  established: number | null;
  examsAccepted: string | null;
  fakeUniversity?: boolean;
  nirfParticipant?: boolean;
};

export function useShortlist() {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    try {
      setList(JSON.parse(localStorage.getItem("shortlist") || "[]"));
    } catch {}
  }, []);
  const toggle = (id: string) => {
    let next: string[];
    try {
      const cur: string[] = JSON.parse(localStorage.getItem("shortlist") || "[]");
      next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    } catch {
      next = [id];
    }
    localStorage.setItem("shortlist", JSON.stringify(next));
    setList(next);
    window.dispatchEvent(new Event("shortlist-updated"));
  };
  return { list, toggle };
}

export default function CollegeCard({ college }: { college: CollegeCardData }) {
  const { list, toggle } = useShortlist();
  const saved = list.includes(college.id);
  const streamList = college.streams.split(",").slice(0, 3);

  // UGC fake-university alert card
  if ((college as any).fakeUniversity) {
    return (
      <div className="bg-rose-50 rounded-xl border-2 border-rose-300 p-4 flex gap-4">
        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <Link href={`/colleges/${college.slug}`} className="font-semibold text-rose-900 hover:text-rose-700 line-clamp-2">
            {college.name}
          </Link>
          <div className="text-xs text-rose-700 mt-0.5">{college.city}, {college.state}</div>
          <div className="mt-2 bg-white/70 border border-rose-200 rounded-lg px-3 py-2 text-xs text-rose-800">
            <span className="font-bold">UGC ALERT:</span> The University Grants Commission lists this as a
            <span className="font-bold"> fake university</span>. Degrees issued by it are not recognised. Do not pay any admission fee.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 hover:border-brand/40 hover:shadow-lg transition-all p-4 flex gap-4">
      {/* Avatar block */}
      <div
        className={`hidden sm:flex w-16 h-16 rounded-xl bg-gradient-to-br ${avatarGradient(
          college.name
        )} text-white font-bold text-xl items-center justify-center shrink-0`}
      >
        {initials(college.name)}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/colleges/${college.slug}`}
              className="font-semibold text-slate-900 hover:text-brand leading-snug line-clamp-2"
            >
              {college.name}
            </Link>
            <div className="text-xs text-slate-500 mt-0.5">
              {college.city}, {college.state}
              {college.established ? ` • Est. ${college.established}` : ""}
            </div>
          </div>
          <button
            onClick={() => toggle(college.id)}
            title={saved ? "Remove from shortlist" : "Add to shortlist"}
            className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${
              saved
                ? "bg-accent/10 border-accent text-accent"
                : "border-slate-200 text-slate-300 hover:text-accent hover:border-accent/50"
            }`}
          >
            <svg className="w-4 h-4" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${typeBadgeClass(college.type, college.category)}`}>
            {college.category || college.type}
          </span>
          {college.nirfRank && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              NIRF #{college.nirfRank}
            </span>
          )}
          {(college as any).nirfParticipant && !college.nirfRank && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50/60 text-indigo-600 border border-indigo-100">
              NIRF 2025 participant
            </span>
          )}
          {college.hostelAvailable && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-50 text-slate-600 border border-slate-200">
              Hostel
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 mt-2">
          {streamList.map((s) => (
            <span key={s} className="text-[11px] text-slate-500 bg-slate-50 px-2 py-0.5 rounded">
              {s}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-3 text-sm">
          {college.rating != null && (
            <span className="font-semibold text-emerald-600">
              ★ {college.rating.toFixed(1)}
              <span className="text-xs text-slate-400 font-normal ml-1">
                ({college.reviewsCount} reviews)
              </span>
            </span>
          )}
          <span className="text-slate-600 text-sm font-medium">{feeRange(college.feesMin, college.feesMax)}</span>
        </div>

        <div className="flex items-center gap-3 mt-3">
          <Link
            href={`/colleges/${college.slug}`}
            className="text-xs font-semibold text-white bg-brand hover:bg-brand-dark px-4 py-1.5 rounded-full transition-colors"
          >
            View Details
          </Link>
          <Link
            href={`/colleges/${college.slug}#enquiry`}
            className="text-xs font-semibold text-brand border border-brand/40 hover:bg-brand-light px-4 py-1.5 rounded-full transition-colors"
          >
            Apply / Enquire
          </Link>
        </div>
      </div>
    </div>
  );
}
