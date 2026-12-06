"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CollegeCard, { CollegeCardData } from "@/components/CollegeCard";

export default function ShortlistPage() {
  const [ids, setIds] = useState<string[]>([]);
  const [colleges, setColleges] = useState<CollegeCardData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      setIds(JSON.parse(localStorage.getItem("shortlist") || "[]"));
    } catch {
      setIds([]);
    }
  }, []);

  useEffect(() => {
    if (ids.length === 0) {
      setColleges([]);
      setLoading(false);
      return;
    }
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/colleges?perPage=50`);
        const data = await res.json();
        // filter to shortlisted ids (simple approach for v1)
        setColleges((data.colleges || []).filter((c: any) => ids.includes(c.id)));
      } catch {
        setColleges([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [ids]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-1">My Shortlist</h1>
      <p className="text-sm text-slate-500 mb-6">
        Colleges you saved while browsing - compare them side by side
      </p>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse h-28" />
          ))}
        </div>
      ) : colleges.length > 0 ? (
        <div className="space-y-3">
          {colleges.map((c) => (
            <CollegeCard key={c.id} college={c} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <div className="text-4xl mb-3">🔖</div>
          <div className="font-semibold text-slate-700">Your shortlist is empty</div>
          <div className="text-sm text-slate-500 mt-1">
            Tap the bookmark icon on any college to save it here
          </div>
          <Link
            href="/colleges"
            className="inline-block mt-4 text-sm font-semibold text-white bg-brand px-5 py-2 rounded-full hover:bg-brand-dark"
          >
            Browse Colleges
          </Link>
        </div>
      )}
    </div>
  );
}
