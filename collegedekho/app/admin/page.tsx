"use client";

import { useCallback, useEffect, useState } from "react";
import ExtractModal from "@/components/ExtractModal";

type AdminCollege = {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  type: string;
  completeness: number;
  verified: boolean;
  lastVerifiedAt: string | null;
  _count: { courses: number; enquiries: number };
};

type Stats = { totalColleges: number; totalCourses: number; verifiedCount: number; enquiryCount: number };

export default function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [colleges, setColleges] = useState<AdminCollege[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [extractFor, setExtractFor] = useState<AdminCollege | null>(null);

  useEffect(() => {
    fetch("/api/admin/login")
      .then((res) => {
        setAuthenticated(res.ok);
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setAuthChecked(true));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setAuthError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(data.error || "Login failed");
        return;
      }
      setAuthenticated(true);
      setPassword("");
    } catch {
      setAuthError("Network error while logging in");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuthenticated(false);
    setColleges([]);
    setStats(null);
  };

  const load = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/colleges?q=${encodeURIComponent(q)}`);
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      setColleges(data.colleges || []);
      setStats(data.stats || null);
    } finally {
      setLoading(false);
    }
  }, [q, authenticated]);

  useEffect(() => {
    if (!authenticated) return;
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, authenticated]);

  const markVerified = async (id: string) => {
    await fetch(`/api/admin/colleges/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft: {}, verified: true }),
    });
    load();
  };

  if (!authChecked) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center text-sm text-slate-500">
        Checking admin session...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Admin Sign In</h1>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            Enter your admin password to access the data pipeline and AI extraction tools.
          </p>
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
            />
            {authError && <div className="text-xs text-rose-600">{authError}</div>}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full h-10 rounded-lg bg-brand hover:bg-brand-dark text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loggingIn ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin - Data Pipeline</h1>
          <p className="text-sm text-slate-500 mt-1">
            Review queue (lowest completeness first) + AI extraction. This is where your team
            enriches college profiles at scale.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-xs text-slate-400 bg-white border border-slate-200 rounded-lg px-3 py-2">
            <span className="font-semibold text-slate-600">Workflow:</span> paste college website URL →
            AI extracts courses/fees/seats → review confidence → apply
          </div>
          <button
            onClick={handleLogout}
            className="text-xs font-semibold text-slate-600 hover:text-rose-600 bg-white border border-slate-200 rounded-lg px-3 py-2 transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Colleges in DB", value: stats.totalColleges, color: "text-brand" },
            { label: "Courses listed", value: stats.totalCourses, color: "text-emerald-600" },
            { label: "Verified profiles", value: stats.verifiedCount, color: "text-indigo-600" },
            { label: "Admission enquiries", value: stats.enquiryCount, color: "text-amber-600" },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4">
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="relative mb-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find a college in the queue..."
          className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
        />
        <svg className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.35-4.35" />
        </svg>
      </div>

      {/* Queue table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400 uppercase bg-slate-50 border-b border-slate-100">
                <th className="py-3 px-4">College</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Completeness</th>
                <th className="py-3 px-4">Courses</th>
                <th className="py-3 px-4">Leads</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    <td colSpan={7} className="py-4 px-4">
                      <div className="h-4 bg-slate-100 rounded animate-pulse w-1/2" />
                    </td>
                  </tr>
                ))
              ) : (
                colleges.map((c) => (
                  <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{c.name}</div>
                      <div className="text-xs text-slate-400">{c.type}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-xs">
                      {c.city}, {c.state}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              c.completeness >= 80
                                ? "bg-emerald-500"
                                : c.completeness >= 50
                                ? "bg-amber-500"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${c.completeness}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-600">{c.completeness}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{c._count.courses}</td>
                    <td className="py-3 px-4 text-slate-600">{c._count.enquiries}</td>
                    <td className="py-3 px-4">
                      {c.verified ? (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          Verified
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                          Needs review
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => setExtractFor(c)}
                          className="text-xs font-semibold text-white bg-brand hover:bg-brand-dark px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap"
                        >
                          AI Extract
                        </button>
                        {!c.verified && (
                          <button
                            onClick={() => markVerified(c.id)}
                            className="text-xs font-semibold text-emerald-700 border border-emerald-300 hover:bg-emerald-50 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap"
                          >
                            Verify
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 grid md:grid-cols-2 gap-4">
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-slate-600">
          <div className="font-semibold text-slate-800 mb-1.5">Bulk data import</div>
          Load AISHE / UGC / team CSV files from the terminal:
          <code className="block mt-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-700">
            npm run import-colleges path/to/file.csv --upsert
          </code>
          <div className="text-xs text-slate-500 mt-2">
            Dedupes by AISHE code; <code>--upsert</code> merges new fields into existing rows.
          </div>
        </div>
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-sm text-slate-600">
          <div className="font-semibold text-slate-800 mb-1.5">Data confidence policy</div>
          Green (&ge;90%) courses auto-publish. Amber (60-89%) and red (&lt;60%) need a quick
          human glance before applying - that&apos;s the 1-person QA workflow.
        </div>
      </div>

      {extractFor && (
        <ExtractModal
          college={extractFor}
          onClose={() => setExtractFor(null)}
          onApplied={load}
        />
      )}
    </div>
  );
}
