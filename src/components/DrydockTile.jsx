export function DrydockTile({
  badge,
  title,
  desc,
  costLines = [],
  disabled = false,
  tone = "amber", // "amber" | "emerald" | "cyan" | "fuchsia"
  active = false,
  onClick,
}) {
  const toneStyles = {
    amber: {
      cardActive:
        "border-amber-400/60 bg-slate-950/90 hover:border-amber-300 active:scale-[0.98]",
      title: "text-amber-200",
      badge: "text-amber-300",
      footerActive: "border-amber-300/50 bg-amber-400 text-slate-950",
    },
    emerald: {
      cardActive:
        "border-emerald-400/50 bg-slate-950/90 hover:border-emerald-300 active:scale-[0.98]",
      title: "text-slate-100",
      badge: "text-emerald-300",
      footerActive: "border-emerald-300/50 bg-emerald-400 text-slate-950",
    },
    cyan: {
      cardActive: active
        ? "border-cyan-400 bg-cyan-950/50"
        : "border-slate-800 bg-slate-950/75 hover:border-slate-600",
      title: "text-cyan-200",
      badge: "text-cyan-300",
      footerActive: active
        ? "border-cyan-400/50 bg-cyan-400 text-slate-950"
        : "border-slate-800 bg-slate-900 text-cyan-300/80",
    },
    fuchsia: {
      cardActive:
        "border-fuchsia-400/60 bg-slate-950/90 hover:border-fuchsia-300 active:scale-[0.98]",
      title: "text-fuchsia-200",
      badge: "text-fuchsia-300",
      footerActive: "border-fuchsia-300/50 bg-fuchsia-400 text-slate-950",
    },
  };

  const palette = toneStyles[tone] || toneStyles.amber;

  const cardClass = disabled
    ? "border-slate-800 bg-slate-950/60 opacity-75"
    : palette.cardActive;

  const footerClass = disabled
    ? "border-slate-800 bg-slate-900 text-slate-400"
    : palette.footerActive;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-[5.5rem] flex-col justify-between overflow-hidden rounded-xl border text-center transition sm:aspect-square sm:min-h-0 ${cardClass}`}
    >
      <div className="flex flex-1 flex-col items-center justify-center px-1.5 py-1">
        {badge && (
          <span
            className={`rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold ${palette.badge}`}
          >
            {badge}
          </span>
        )}
        <div
          className={`mt-0.5 line-clamp-2 text-xs font-black leading-tight ${palette.title}`}
        >
          {title}
        </div>
        {desc && (
          <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
            {desc}
          </div>
        )}
      </div>

      <div
        className={`w-full border-t px-1.5 py-1 text-[10px] font-extrabold leading-tight tracking-wide ${footerClass}`}
      >
        {costLines.map((line, idx) => (
          <div key={idx}>{line}</div>
        ))}
      </div>
    </button>
  );
}
