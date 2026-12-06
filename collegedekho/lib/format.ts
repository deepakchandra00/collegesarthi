export function formatINR(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)} L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}K`;
  return `₹${n}`;
}

export function feeRange(min: number | null | undefined, max: number | null | undefined): string {
  if (min == null && max == null) return "Fees not available";
  if (min && max && min !== max) return `${formatINR(min)} - ${formatINR(max)}/yr`;
  return `${formatINR((min ?? max)!)}${(min ?? max)! >= 100000 ? "" : ""}/yr`;
}

export function typeBadgeClass(type: string, category?: string | null): string {
  const c = (category || "").toLowerCase();
  if (c.includes("iit") || c.includes("nit") || c.includes("iiit")) return "bg-amber-100 text-amber-800 border-amber-200";
  if (c.includes("medical")) return "bg-rose-100 text-rose-700 border-rose-200";
  if (c.includes("management")) return "bg-violet-100 text-violet-700 border-violet-200";
  if (c.includes("law")) return "bg-sky-100 text-sky-700 border-sky-200";
  if (type === "University") return "bg-blue-100 text-blue-700 border-blue-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export function initials(name: string): string {
  const stop = new Set(["of", "and", "for", "the", "in", "&"]);
  const words = name
    .replace(/[^a-zA-Z\s]/g, "")
    .split(/\s+/)
    .filter((w) => w && !stop.has(w.toLowerCase()))
    .slice(0, 3);
  return words.map((w) => w[0].toUpperCase()).join("") || "C";
}

export function avatarGradient(seed: string): string {
  const gradients = [
    "from-blue-500 to-indigo-600",
    "from-emerald-500 to-teal-600",
    "from-violet-500 to-purple-600",
    "from-rose-500 to-pink-600",
    "from-amber-500 to-orange-600",
    "from-cyan-500 to-blue-600",
  ];
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return gradients[h % gradients.length];
}
