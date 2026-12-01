import { useEffect, useState } from "react";

const API_URL = "http://localhost:3000";
const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const metricCards = [
  {
    key: "researcher_count",
    label: "Researchers",
    detail: "Explore UNIB researcher profiles",
    icon: (
      <svg className="h-full w-full" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"
          d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2m16-13a4 4 0 010 8m4 5v-2a4 4 0 00-3-3.87M9 11a4 4 0 100-8 4 4 0 000 8z" />
      </svg>
    ),
  },
  {
    key: "sinta_score_total",
    label: "SINTA Score",
    detail: "Combined institutional score",
    icon: (
      <svg className="h-full w-full" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"
          d="M12 3l2.2 4.46 4.92.72-3.56 3.47.84 4.9L12 14.23l-4.4 2.32.84-4.9-3.56-3.47 4.92-.72L12 3z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"
          d="M5 18.5V21h14v-2.5" />
      </svg>
    ),
  },
  {
    key: "publication_count",
    label: "Publications",
    detail: "Browse published research",
    icon: (
      <svg className="h-full w-full" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"
          d="M5 4.5A2.5 2.5 0 017.5 2H20v17H7.5A2.5 2.5 0 015 16.5v-12zM5 16.5A2.5 2.5 0 017.5 14H20M9 6h7m-7 4h7" />
      </svg>
    ),
  },
  {
    key: "project_count",
    label: "Projects",
    detail: "Research and community impact",
    icon: (
      <svg className="h-full w-full" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"
          d="M2 9l10-6 10 6-10 6L2 9z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"
          d="M6 12v5c3.5 2.6 8.5 2.6 12 0v-5M22 9v6" />
      </svg>
    ),
  },
];

export default function HomeStats() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadSummary() {
      try {
        const response = await fetch(`${API_URL}/home/summary`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Homepage statistics request failed (${response.status}).`);
        }

        const payload = await response.json();
        const values = payload?.data;
        const hasValidValues = metricCards.every((card) =>
          Number.isFinite(Number(values?.[card.key])) && Number(values[card.key]) >= 0
        );
        if (!hasValidValues) {
          throw new Error("Homepage statistics response has an invalid shape.");
        }

        setSummary(values);
      } catch (requestError) {
        if (requestError.name === "AbortError") return;
        console.error("Failed to load homepage statistics:", requestError);
        setError("Statistics are temporarily unavailable. Please try again later.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadSummary();
    return () => controller.abort();
  }, []);

  return (
    <section
      aria-label="UNIB research statistics"
      className="relative z-10 -mt-7 pb-10 sm:-mt-10 sm:pb-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metricCards.map((card) => (
            <article
              key={card.key}
              aria-label={`${card.label}: ${summary ? numberFormat.format(Number(summary[card.key])) : "statistics"}`}
              className="group relative flex min-h-[118px] items-center gap-4 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#062d53] via-[#07355f] to-[#0b4774] px-5 py-5 text-white shadow-[0_16px_34px_-18px_rgba(7,38,77,0.72)] transition duration-300 hover:-translate-y-1 hover:border-yellow-300/50 hover:shadow-[0_24px_42px_-20px_rgba(7,38,77,0.78)]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/[0.06] transition-transform duration-300 group-hover:scale-125"
              />
              <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/15 transition-colors duration-300 group-hover:bg-yellow-400/15 group-hover:text-yellow-200">
                <span className="h-8 w-8">{card.icon}</span>
              </span>
              <span className="relative min-w-0">
                <span className="block text-2xl font-extrabold leading-none tracking-tight sm:text-[1.7rem]">
                  {loading ? "—" : summary ? numberFormat.format(Number(summary[card.key])) : "—"}
                </span>
                <span className="mt-2 block text-sm font-bold text-white">{card.label}</span>
                <span className="mt-1 block text-xs text-blue-100/75">{card.detail}</span>
              </span>
            </article>
          ))}
        </div>
        {error && (
          <p role="status" className="mt-3 text-center text-sm text-slate-500">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
