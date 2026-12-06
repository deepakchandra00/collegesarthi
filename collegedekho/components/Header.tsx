"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type Suggestion = {
  slug: string;
  name: string;
  city: string;
  state: string;
  category: string | null;
  type: string;
  rating: number | null;
};

export default function Header() {
  const [q, setQ] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [shortlistCount, setShortlistCount] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem("shortlist") || "[]");
      setShortlistCount(list.length);
    } catch {}
    const onUpdate = () => {
      try {
        const list = JSON.parse(localStorage.getItem("shortlist") || "[]");
        setShortlistCount(list.length);
      } catch {}
    };
    window.addEventListener("shortlist-updated", onUpdate);
    return () => window.removeEventListener("shortlist-updated", onUpdate);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/colleges/suggest?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        setSuggestions(data.suggestions || []);
        setOpen(true);
      } catch {}
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    router.push(`/colleges?q=${encodeURIComponent(q.trim())}`);
  };

  const navLink = (href: string, label: string) => (
    <Link
      href={href}
      className={`text-sm font-medium transition-colors hover:text-brand ${
        pathname === href ? "text-brand" : "text-slate-600"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-brand flex items-center justify-center text-white font-bold text-lg">
            ग
          </div>
          <div className="leading-tight">
            <div className="font-bold text-slate-900 text-lg tracking-tight">
              College<span className="text-brand">Saarthi</span>
            </div>
            <div className="text-[10px] text-slate-500 -mt-0.5 hidden sm:block">
              Your guide to 45,000+ colleges
            </div>
          </div>
        </Link>

        {/* Search */}
        <div ref={boxRef} className="relative flex-1 max-w-xl hidden md:block">
          <form onSubmit={search}>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => q.length >= 2 && setOpen(true)}
              placeholder="Search colleges, universities, cities..."
              className="w-full h-10 pl-10 pr-4 rounded-full border border-slate-300 bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand focus:bg-white transition"
            />
            <svg
              className="absolute left-3.5 top-2.5 w-5 h-5 text-slate-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </form>

          {open && suggestions.length > 0 && (
            <div className="absolute top-12 left-0 right-0 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
              {suggestions.map((s) => (
                <Link
                  key={s.slug}
                  href={`/colleges/${s.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between px-4 py-2.5 hover:bg-brand-light transition-colors"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-800">{s.name}</div>
                    <div className="text-xs text-slate-500">
                      {s.city}, {s.state}
                    </div>
                  </div>
                  {s.rating != null && (
                    <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-1.5 py-0.5 rounded">
                      ★ {s.rating.toFixed(1)}
                    </span>
                  )}
                </Link>
              ))}
              <button
                onClick={search as unknown as React.MouseEventHandler}
                className="w-full text-center text-xs font-semibold text-brand py-2 border-t border-slate-100 hover:bg-brand-light"
              >
                View all results for &quot;{q}&quot;
              </button>
            </div>
          )}
        </div>

        <nav className="hidden lg:flex items-center gap-5 ml-auto">
          {navLink("/colleges?type=University", "Universities")}
          {navLink("/colleges?stream=Engineering", "Engineering")}
          {navLink("/colleges?stream=Medical", "Medical")}
          {navLink("/colleges?stream=Management", "MBA")}
          {navLink("/admin", "Admin")}
        </nav>

        <Link
          href="/shortlist"
          className="relative ml-auto lg:ml-0 md:ml-0 flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-brand transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
          <span className="hidden sm:inline">Shortlist</span>
          {shortlistCount > 0 && (
            <span className="absolute -top-1.5 -right-2 bg-accent text-white text-[10px] font-bold w-4.5 h-4.5 min-w-4.5 px-1 rounded-full flex items-center justify-center">
              {shortlistCount}
            </span>
          )}
        </Link>
      </div>

      {/* Mobile search */}
      <div className="md:hidden px-4 pb-3">
        <form onSubmit={search} className="relative">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search colleges, cities..."
            className="w-full h-9 pl-9 pr-3 rounded-full border border-slate-300 bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
          />
          <svg
            className="absolute left-3 top-2 w-4.5 h-4.5 text-slate-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.35-4.35" />
          </svg>
        </form>
      </div>
    </header>
  );
}
