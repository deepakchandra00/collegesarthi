"use client";

import { useState } from "react";

type DraftCourse = {
  name: string;
  level: string;
  stream: string;
  duration: string | null;
  feesAnnual: number | null;
  seatsTotal: number | null;
  eligibility: string | null;
  confidence: number;
};

type Draft = {
  summary: string | null;
  established: number | null;
  city: string | null;
  state: string | null;
  website: string | null;
  feesMin: number | null;
  feesMax: number | null;
  examsAccepted: string[] | null;
  facilities: string[];
  courses: DraftCourse[];
};

type ExtractResult = {
  sourceUrl: string;
  overallConfidence: number;
  recommendation: string;
  draft: Draft;
};

export default function ExtractModal({
  college,
  onClose,
  onApplied,
}: {
  college: { id: string; name: string; city: string; state: string };
  onClose: () => void;
  onApplied: () => void;
}) {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<"input" | "extracting" | "review" | "applying" | "done" | "error">("input");
  const [result, setResult] = useState<ExtractResult | null>(null);
  const [error, setError] = useState("");

  const extract = async () => {
    if (!/^https?:\/\/.+\..+/.test(url)) {
      setError("Enter a valid URL starting with http:// or https://");
      return;
    }
    setError("");
    setStatus("extracting");
    try {
      const res = await fetch("/api/admin/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, collegeName: college.name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");
      setResult(data);
      setStatus("review");
    } catch (e: any) {
      setError(e?.message || "Extraction failed");
      setStatus("error");
    }
  };

  const apply = async (verified: boolean) => {
    if (!result) return;
    setStatus("applying");
    try {
      const res = await fetch(`/api/admin/colleges/${college.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft: result.draft, sourceUrl: result.sourceUrl, verified }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Apply failed");
      }
      setStatus("done");
      setTimeout(() => {
        onApplied();
        onClose();
      }, 1200);
    } catch (e: any) {
      setError(e?.message || "Apply failed");
      setStatus("error");
    }
  };

  const confColor = (c: number) =>
    c >= 90
      ? "bg-emerald-50 text-emerald-600"
      : c >= 60
      ? "bg-amber-50 text-amber-600"
      : "bg-rose-50 text-rose-600";

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto thin-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-start justify-between">
          <div>
            <h3 className="font-bold text-slate-900">AI Data Extraction</h3>
            <p className="text-xs text-slate-500 mt-0.5">{college.name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl leading-none">
            ×
          </button>
        </div>

        <div className="p-6">
          {/* Step 1: URL input */}
          {status === "input" && (
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-2">
                College website / fees page URL
              </label>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.college.edu.in/admissions/fees"
                className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                onKeyDown={(e) => e.key === "Enter" && extract()}
              />
              <p className="text-xs text-slate-400 mt-2">
                Tip: a dedicated fees / courses / prospectus page gives far better extraction than
                the homepage.
              </p>
              {error && <div className="text-xs text-rose-600 mt-2">{error}</div>}
              <button
                onClick={extract}
                className="mt-4 w-full bg-brand hover:bg-brand-dark text-white font-semibold text-sm py-2.5 rounded-lg transition-colors"
              >
                Run AI Extraction
              </button>
            </div>
          )}

          {/* Step 2: extracting */}
          {status === "extracting" && (
            <div className="py-16 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-brand-light mb-4">
                <svg className="animate-spin w-6 h-6 text-brand" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
                </svg>
              </div>
              <div className="font-semibold text-slate-800">Fetching page &amp; extracting data...</div>
              <p className="text-xs text-slate-500 mt-1">
                Reading the website, identifying courses, fees, seats and facilities
              </p>
            </div>
          )}

          {/* Step 3: review draft */}
          {status === "review" && result && (
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className={`text-sm font-bold px-3 py-1 rounded-full ${confColor(result.overallConfidence)}`}>
                  {result.overallConfidence}% overall confidence
                </span>
                <span className="text-xs text-slate-500">{result.recommendation}</span>
              </div>

              {result.draft.summary && (
                <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-600 mb-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase mb-1">Summary</div>
                  {result.draft.summary}
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4 text-xs">
                {result.draft.established && <Field label="Established" value={String(result.draft.established)} />}
                {result.draft.city && <Field label="City" value={result.draft.city} />}
                {result.draft.state && <Field label="State" value={result.draft.state} />}
                {result.draft.feesMin && (
                  <Field label="Fee range" value={`₹${result.draft.feesMin.toLocaleString("en-IN")} - ₹${(result.draft.feesMax || result.draft.feesMin).toLocaleString("en-IN")}`} />
                )}
              </div>

              {result.draft.examsAccepted && result.draft.examsAccepted.length > 0 && (
                <div className="mb-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase mb-1.5">Exams</div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.draft.examsAccepted.map((e) => (
                      <span key={e} className="text-xs bg-brand-light text-brand px-2 py-1 rounded-full">{e}</span>
                    ))}
                  </div>
                </div>
              )}

              {result.draft.facilities.length > 0 && (
                <div className="mb-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase mb-1.5">Facilities</div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.draft.facilities.map((f) => (
                      <span key={f} className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-full">{f}</span>
                    ))}
                  </div>
                </div>
              )}

              <div className="text-xs font-semibold text-slate-400 uppercase mb-1.5">
                Courses extracted ({result.draft.courses.length})
              </div>
              <div className="border border-slate-100 rounded-lg overflow-hidden mb-5">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-left text-slate-400">
                      <th className="py-2 px-3">Course</th>
                      <th className="py-2 px-3">Level</th>
                      <th className="py-2 px-3">Fees/yr</th>
                      <th className="py-2 px-3">Seats</th>
                      <th className="py-2 px-3">Conf.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.draft.courses.map((c, i) => (
                      <tr key={i} className="border-t border-slate-50">
                        <td className="py-2 px-3 text-slate-700">{c.name}</td>
                        <td className="py-2 px-3 text-slate-500">{c.level}</td>
                        <td className="py-2 px-3 text-slate-600">
                          {c.feesAnnual ? `₹${c.feesAnnual.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-2 px-3 text-slate-500">{c.seatsTotal ?? "—"}</td>
                        <td className="py-2 px-3">
                          <span className={`font-bold px-1.5 py-0.5 rounded ${confColor(c.confidence)}`}>
                            {c.confidence}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  onClick={() => apply(true)}
                  disabled={result.draft.courses.length === 0 && !result.draft.summary}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-lg"
                >
                  Apply &amp; mark verified
                </button>
                <button
                  onClick={() => apply(false)}
                  disabled={result.draft.courses.length === 0 && !result.draft.summary}
                  className="flex-1 bg-brand hover:bg-brand-dark disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-lg"
                >
                  Apply as draft (unverified)
                </button>
                <button
                  onClick={() => { setStatus("input"); setResult(null); }}
                  className="sm:w-32 border border-slate-300 hover:bg-slate-50 text-slate-600 font-semibold text-sm py-2.5 rounded-lg"
                >
                  Retry
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-3 text-center">
                Source: {result.sourceUrl} - every applied field stores this URL as evidence.
              </p>
            </div>
          )}

          {status === "applying" && (
            <div className="py-16 text-center">
              <svg className="animate-spin w-8 h-8 text-brand mx-auto mb-3" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
              </svg>
              <div className="font-semibold text-slate-800">Saving to database...</div>
            </div>
          )}

          {status === "done" && (
            <div className="py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </div>
              <div className="font-semibold text-slate-800">Applied successfully</div>
            </div>
          )}

          {status === "error" && (
            <div className="py-12 text-center">
              <div className="text-rose-500 text-xl mb-2">Extraction failed</div>
              <p className="text-sm text-slate-500">{error}</p>
              <button
                onClick={() => { setStatus("input"); setError(""); }}
                className="mt-4 bg-brand text-white text-sm font-semibold px-5 py-2 rounded-lg hover:bg-brand-dark"
              >
                Try another URL
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
      <div className="text-[10px] text-slate-400 uppercase">{label}</div>
      <div className="text-slate-700 font-medium text-xs">{value}</div>
    </div>
  );
}
