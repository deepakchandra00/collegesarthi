"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import CollegeCard, { CollegeCardData } from "@/components/CollegeCard";

type Facet = { value: string; count: number };
type Facets = { states: Facet[]; categories: Facet[]; types: Facet[]; streams: Facet[]; exams: Facet[] };

type ApiResponse = {
  total: number;
  page: number;
  totalPages: number;
  colleges: CollegeCardData[];
  facets: Facets;
};

const SORTS = [
  { value: "relevance", label: "Relevance" },
  { value: "rating", label: "Rating: High to Low" },
  { value: "nirf", label: "NIRF Rank" },
  { value: "feesLow", label: "Fees: Low to High" },
  { value: "feesHigh", label: "Fees: High to Low" },
  { value: "name", label: "Name: A-Z" },
];

const FEE_BUCKETS = [
  { label: "Under ₹50K / yr", max: 50000 },
  { label: "₹50K - ₹1L / yr", min: 50000, max: 100000 },
  { label: "₹1L - ₹3L / yr", min: 100000, max: 300000 },
  { label: "₹3L - ₹5L / yr", min: 300000, max: 500000 },
  { label: "Above ₹5L / yr", min: 500000 },
];

export default function CollegesPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-10 text-sm text-slate-500">
          Loading colleges...
        </div>
      }
    >
      <CollegesContent />
    </Suspense>
  );
}

function CollegesContent() {
  const sp = useSearchParams();
  const router = useRouter();

  // filter state initialised from URL
  const [q, setQ] = useState(sp.get("q") || "");
  const [type, setType] = useState(sp.get("type") || "");
  const [category, setCategory] = useState(sp.get("category") || "");
  const [state, setState] = useState(sp.get("state") || "");
  const [stream, setStream] = useState(sp.get("stream") || "");
  const [exam, setExam] = useState(sp.get("exam") || "");
  const [minRating, setMinRating] = useState(sp.get("minRating") || "");
  const [nirfOnly, setNirfOnly] = useState(sp.get("nirfOnly") === "1");
  const [hostelOnly, setHostelOnly] = useState(sp.get("hostelOnly") === "1");
  const [feeBucket, setFeeBucket] = useState(sp.get("feeBucket") || "");
  const [sort, setSort] = useState(sp.get("sort") || "relevance");
  const [page, setPage] = useState(parseInt(sp.get("page") || "1", 10));

  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // when arriving via URL links (e.g. footer), resync state
  useEffect(() => {
    setQ(sp.get("q") || "");
    setType(sp.get("type") || "");
    setCategory(sp.get("category") || "");
    setState(sp.get("state") || "");
    setStream(sp.get("stream") || "");
    setExam(sp.get("exam") || "");
    setMinRating(sp.get("minRating") || "");
    setNirfOnly(sp.get("nirfOnly") === "1");
    setHostelOnly(sp.get("hostelOnly") === "1");
    setFeeBucket(sp.get("feeBucket") || "");
    setSort(sp.get("sort") || "relevance");
    setPage(parseInt(sp.get("page") || "1", 10));
  }, [sp]);

  const bucket = FEE_BUCKETS.find((b) => b.label === feeBucket);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (type) params.set("type", type);
    if (category) params.set("category", category);
    if (state) params.set("state", state);
    if (stream) params.set("stream", stream);
    if (exam) params.set("exam", exam);
    if (minRating) params.set("minRating", minRating);
    if (nirfOnly) params.set("nirfOnly", "1");
    if (hostelOnly) params.set("hostelOnly", "1");
    if (bucket?.min) params.set("minFees", String(bucket.min));
    if (bucket?.max) params.set("maxFees", String(bucket.max));
    if (feeBucket) params.set("feeBucket", feeBucket);
    if (sort !== "relevance") params.set("sort", sort);
    if (page > 1) params.set("page", String(page));
    return params.toString();
  }, [q, type, category, state, stream, exam, minRating, nirfOnly, hostelOnly, feeBucket, sort, page, bucket]);

  const fetchColleges = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/colleges?${queryString}&perPage=12`);
      setData(await res.json());
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    fetchColleges();
    // keep URL shareable
    const qs = queryString.replace(/&?feeBucket=[^&]*/, "");
    router.replace(`/colleges${qs ? `?${qs}` : ""}`, { scroll: false });
  }, [fetchColleges, queryString, router]);

  const resetAll = () => {
    setQ(""); setType(""); setCategory(""); setState(""); setStream("");
    setExam(""); setMinRating(""); setNirfOnly(false); setHostelOnly(false);
    setFeeBucket(""); setSort("relevance"); setPage(1);
  };

  const activeFilterCount = [
    type, category, state, stream, exam, minRating, feeBucket,
    nirfOnly ? "1" : "", hostelOnly ? "1" : "",
  ].filter(Boolean).length;

  const changePage = (p: number) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const filterPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-800 text-sm">
          Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
        </span>
        {activeFilterCount > 0 && (
          <button onClick={resetAll} className="text-xs text-brand font-semibold hover:underline">
            Clear all
          </button>
        )}
      </div>

      {/* Stream */}
      <FilterGroup title="Stream">
        <div className="flex flex-wrap gap-1.5">
          {data?.facets.streams.slice(0, 10).map((f) => (
            <button
              key={f.value}
              onClick={() => { setStream(stream === f.value ? "" : f.value); setPage(1); }}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                stream === f.value
                  ? "bg-brand text-white border-brand"
                  : "border-slate-200 text-slate-600 hover:border-brand/50"
              }`}
            >
              {f.value} <span className="opacity-60">{f.count}</span>
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* Institute type */}
      <FilterGroup title="Institute Type">
        <div className="flex flex-wrap gap-1.5">
          {data?.facets.types.map((f) => (
            <button
              key={f.value}
              onClick={() => { setType(type === f.value ? "" : f.value); setPage(1); }}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                type === f.value
                  ? "bg-brand text-white border-brand"
                  : "border-slate-200 text-slate-600 hover:border-brand/50"
              }`}
            >
              {f.value} <span className="opacity-60">{f.count}</span>
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* Category */}
      <FilterGroup title="Category">
        <div className="space-y-1 max-h-48 overflow-y-auto thin-scroll pr-1">
          {data?.facets.categories.map((f) => (
            <label key={f.value} className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer hover:text-slate-900">
              <input
                type="radio"
                checked={category === f.value}
                onChange={() => { setCategory(category === f.value ? "" : f.value); setPage(1); }}
                className="accent-brand"
              />
              <span className="flex-1">{f.value}</span>
              <span className="text-xs text-slate-400">{f.count}</span>
            </label>
          ))}
        </div>
      </FilterGroup>

      {/* State */}
      <FilterGroup title="State">
        <select
          value={state}
          onChange={(e) => { setState(e.target.value); setPage(1); }}
          className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand/30"
        >
          <option value="">All states</option>
          {data?.facets.states.map((f) => (
            <option key={f.value} value={f.value}>
              {f.value} ({f.count})
            </option>
          ))}
        </select>
      </FilterGroup>

      {/* Fees */}
      <FilterGroup title="Annual Fees">
        <div className="space-y-1">
          {FEE_BUCKETS.map((b) => (
            <label key={b.label} className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer hover:text-slate-900">
              <input
                type="radio"
                checked={feeBucket === b.label}
                onChange={() => { setFeeBucket(feeBucket === b.label ? "" : b.label); setPage(1); }}
                className="accent-brand"
              />
              {b.label}
            </label>
          ))}
        </div>
      </FilterGroup>

      {/* Rating */}
      <FilterGroup title="Minimum Rating">
        <div className="flex flex-wrap gap-1.5">
          {["3", "3.5", "4", "4.5"].map((r) => (
            <button
              key={r}
              onClick={() => { setMinRating(minRating === r ? "" : r); setPage(1); }}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                minRating === r
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "border-slate-200 text-slate-600 hover:border-emerald-500/50"
              }`}
            >
              ★ {r}+
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* Exam */}
      <FilterGroup title="Accepted Exams">
        <div className="flex flex-wrap gap-1.5">
          {data?.facets.exams.slice(0, 8).map((f) => (
            <button
              key={f.value}
              onClick={() => { setExam(exam === f.value ? "" : f.value); setPage(1); }}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                exam === f.value
                  ? "bg-brand text-white border-brand"
                  : "border-slate-200 text-slate-600 hover:border-brand/50"
              }`}
            >
              {f.value}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* Toggles */}
      <div className="space-y-2 pt-1 border-t border-slate-100">
        <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
          <input type="checkbox" checked={nirfOnly} onChange={(e) => { setNirfOnly(e.target.checked); setPage(1); }} className="accent-brand" />
          NIRF ranked only
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
          <input type="checkbox" checked={hostelOnly} onChange={(e) => { setHostelOnly(e.target.checked); setPage(1); }} className="accent-brand" />
          Hostel available
        </label>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Heading + search bar */}
      <div className="mb-5">
        <h1 className="text-xl md:text-2xl font-bold text-slate-900">
          {stream ? `${stream} Colleges` : "All Colleges & Universities"}
          {state ? ` in ${state}` : ""}
        </h1>
        <div className="flex flex-col sm:flex-row gap-3 mt-4">
          <div className="relative flex-1">
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Refine search - college name, city..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
            />
            <svg className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </div>
          <select
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(1); }}
            className="h-10 text-sm border border-slate-300 rounded-lg px-3 bg-white focus:outline-none focus:ring-2 focus:ring-brand/30"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          <button
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            className="lg:hidden h-10 px-4 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 bg-white"
          >
            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
          </button>
        </div>
      </div>

      <div className="flex gap-6">
        {/* Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="bg-white rounded-xl border border-slate-200 p-4 sticky top-20">
            {filterPanel}
          </div>
        </aside>

        {/* Mobile filter drawer */}
        {mobileFiltersOpen && (
          <div className="lg:hidden fixed inset-0 z-50 bg-black/40" onClick={() => setMobileFiltersOpen(false)}>
            <div
              className="absolute bottom-0 left-0 right-0 max-h-[80vh] overflow-y-auto bg-white rounded-t-2xl p-5"
              onClick={(e) => e.stopPropagation()}
            >
              {filterPanel}
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full mt-4 bg-brand text-white font-semibold text-sm py-2.5 rounded-lg"
              >
                Show {data?.total ?? ""} results
              </button>
            </div>
          </div>
        )}

        {/* Results */}
        <div className="flex-1 min-w-0">
          <div className="text-sm text-slate-500 mb-3">
            {loading ? "Searching..." : `${data?.total ?? 0} colleges found`}
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse">
                  <div className="h-5 bg-slate-200 rounded w-2/3 mb-2" />
                  <div className="h-3.5 bg-slate-100 rounded w-1/3 mb-3" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : data && data.colleges.length > 0 ? (
            <>
              <div className="space-y-3">
                {data.colleges.map((c) => (
                  <CollegeCard key={c.id} college={c} />
                ))}
              </div>

              {/* Pagination */}
              {data.totalPages > 1 && (
                <div className="flex items-center justify-center gap-1.5 mt-6">
                  <button
                    onClick={() => changePage(page - 1)}
                    disabled={page <= 1}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 disabled:opacity-40 bg-white"
                  >
                    ←
                  </button>
                  {Array.from({ length: data.totalPages }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => changePage(i + 1)}
                      className={`w-9 h-9 text-sm rounded-lg border transition-colors ${
                        page === i + 1
                          ? "bg-brand text-white border-brand font-semibold"
                          : "border-slate-200 bg-white hover:border-brand/50"
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                  <button
                    onClick={() => changePage(page + 1)}
                    disabled={page >= data.totalPages}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 disabled:opacity-40 bg-white"
                  >
                    →
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
              <div className="text-4xl mb-3">🔍</div>
              <div className="font-semibold text-slate-700">No colleges match your filters</div>
              <div className="text-sm text-slate-500 mt-1">
                Try removing some filters or widening your search
              </div>
              <button
                onClick={resetAll}
                className="mt-4 text-sm font-semibold text-brand border border-brand/40 px-4 py-1.5 rounded-full hover:bg-brand-light"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">{title}</div>
      {children}
    </div>
  );
}
