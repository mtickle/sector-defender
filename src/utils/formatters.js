export function formatCompact(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs < 10_000) return Math.round(num).toLocaleString();

  const units = [
    { threshold: 1e12, suffix: "T" },
    { threshold: 1e9, suffix: "B" },
    { threshold: 1e6, suffix: "M" },
    { threshold: 1e3, suffix: "K" },
  ];

  for (const { threshold, suffix } of units) {
    if (abs >= threshold) {
      const scaled = num / threshold;
      const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      return `${Number(scaled.toFixed(decimals))}${suffix}`;
    }
  }
  return Math.round(num).toLocaleString();
}

export function formatStatReadout(stat) {
  if (typeof stat !== "string") return stat;
  return stat.replace(/^(\d+(?:\.\d+)?)/, (_, digits) =>
    formatCompact(Number(digits))
  );
}
