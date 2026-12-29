"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Clock, Search } from "lucide-react";

const KEY = "recent-searches";

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function SearchBox() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<{ name: string; slug: string }>>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [popular, setPopular] = useState<string[]>([]);
  const popularLoaded = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setRecent(readRecent()), []);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) return setSuggestions([]);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const data = (await res.json()) as { suggestions: Array<{ name: string; slug: string }> };
        setSuggestions(data.suggestions);
      } catch {
        /* aborted or offline */
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function submit(term: string) {
    const q = term.trim();
    if (!q) return;
    try {
      localStorage.setItem(KEY, JSON.stringify([q, ...readRecent().filter((r) => r !== q)].slice(0, 5)));
    } catch {
      /* storage unavailable */
    }
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  const idle = open && value.trim().length < 2;
  const showRecent = idle && recent.length > 0;
  const showPopular = idle && popular.length > 0;
  const showSuggestions = open && suggestions.length > 0;

  return (
    <form
      action="/search"
      role="search"
      className="flex min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        submit(value);
      }}
    >
      <div ref={box} className="relative flex-1">
        <label htmlFor="q" className="sr-only">Search products</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          id="q"
          name="q"
          type="search"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => {
            setOpen(true);
            if (!popularLoaded.current) { popularLoaded.current = true; fetch("/api/search/popular").then((r) => r.json()).then((d: { terms: string[] }) => setPopular(d.terms ?? [])).catch(() => undefined); }
          }}
          placeholder="Search products, brands and categories"
          className="h-10 w-full rounded-l-card bg-surface pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand"
        />
        {(showRecent || showSuggestions || showPopular) && (
          <ul className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-card border bg-white text-sm shadow-md">
            {showSuggestions
              ? suggestions.map((s) => (
                  <li key={s.slug}>
                    <Link href={`/products/${s.slug}`} onClick={() => setOpen(false)} className="block truncate px-3 py-2 hover:bg-surface">
                      {s.name}
                    </Link>
                  </li>
                ))
              : (
                <>
                  {recent.map((r) => (
                    <li key={`r-${r}`}>
                      <button type="button" onClick={() => submit(r)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface">
                        <Clock className="h-4 w-4 text-muted" /> {r}
                      </button>
                    </li>
                  ))}
                  {popular.length > 0 && <li className="px-3 pb-1 pt-2 text-xs font-semibold text-muted">Popular searches</li>}
                  {popular.map((t) => (
                    <li key={`p-${t}`}>
                      <button type="button" onClick={() => submit(t)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface">
                        <Search className="h-4 w-4 text-muted" /> {t}
                      </button>
                    </li>
                  ))}
                </>
              )}
          </ul>
        )}
      </div>
      <button type="submit" className="hidden h-10 rounded-r-card bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark sm:block">
        Search
      </button>
    </form>
  );
}
