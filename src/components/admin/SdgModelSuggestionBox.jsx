import React, { useState } from "react";
import { ADMIN_API_URL } from "../../utils/adminApi";
import { SDG_FORM_OPTIONS, SDG_STYLES } from "../../data/adminPublicationsData";

const sdgLabelById = new Map(SDG_FORM_OPTIONS.map((option) => [option.id, option.label]));

export default function SdgModelSuggestionBox({ title, selectedSdgs = [], onAddSdg }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [suggestion, setSuggestion] = useState(null);

  const trimmedTitle = String(title ?? "").trim();

  const handlePredict = async () => {
    if (!trimmedTitle) {
      setError("Isi judul terlebih dahulu untuk mendapatkan saran SDG.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${ADMIN_API_URL}/api/sdg-model/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ id: "operator-form", title: trimmedTitle }],
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Layanan model SDG gagal merespons.");
      }
      setSuggestion(data?.items?.[0] ?? null);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Gagal memuat saran SDG dari model."
      );
    } finally {
      setLoading(false);
    }
  };

  const alternatives = Array.isArray(suggestion?.ranked_alternatives)
    ? suggestion.ranked_alternatives
    : [];

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePredict}
          disabled={loading || !trimmedTitle}
          className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Menganalisis judul..." : "Sarankan SDG (Model)"}
        </button>
        <span className="text-[11px] text-slate-500">
          Kandidat satu-label dari model (perlu tinjauan manusia; skor margin bukan probabilitas).
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {error}
        </p>
      )}

      {suggestion && (
        <div className="mt-2.5">
          {alternatives.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {alternatives.map((alt) => {
                const isSelected = selectedSdgs.includes(alt.sdg);
                const style = SDG_STYLES[alt.sdg] ?? { dot: "#64748b" };
                const label = sdgLabelById.get(alt.sdg) ?? `SDG ${alt.sdg}`;
                return (
                  <button
                    key={alt.sdg}
                    type="button"
                    disabled={isSelected}
                    onClick={() => onAddSdg?.(alt.sdg)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      isSelected
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-300 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: style.dot }}
                    />
                    <span>{label}</span>
                    <span className="text-[10px] text-slate-500">
                      (margin: {Number(alt.margin).toFixed(2)})
                    </span>
                    {isSelected && <span className="text-[10px] font-semibold">· Dipilih</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Model tidak menemukan fitur kata yang cukup pada judul ini.
            </p>
          )}
          {suggestion.passes_margin_screen && (
            <p className="mt-1.5 text-[11px] font-medium text-blue-700">
              Prioritas tinjauan tinggi (margin_gap: {Number(suggestion.margin_gap).toFixed(2)}).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
