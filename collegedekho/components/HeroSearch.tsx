"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Suggestion = {
  slug: string;
  name: string;
  city: string;
  state: string;
};

export default function HeroSearch() {
  const [q, setQ] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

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

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    router.push(`/colleges?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div ref={boxRef} className="relative max-w-2xl mx-auto mt-8">
      <form
        onSubmit={submit}
        className="flex bg-white rounded-full shadow-xl overflow-hidden ring-4 ring-white/10"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by college name, city or stream..."
          className="flex-1 px-5 py-3.5 text-slate-800 text-sm focus:outline-none"
        />
        <button
          type="submit"
          className="bg-accent hover:bg-amber-600 text-white font-semibold text-sm px-6 transition-colors"
        >
          Search
        </button>
      </form>

      {open && suggestions.length > 0 && (
        <div className="absolute top-14 left-4 right-4 bg-white rounded-xl shadow-2xl overflow-hidden z-10">
          {suggestions.map((s) => (
            <button
              key={s.slug}
              onClick={() => router.push(`/colleges/${s.slug}`)}
              className="w-full text-left px-4 py-2.5 hover:bg-brand-light transition-colors border-b border-slate-50 last:border-0"
            >
              <div className="text-sm font-medium text-slate-800">{s.name}</div>
              <div className="text-xs text-slate-500">
                {s.city}, {s.state}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
