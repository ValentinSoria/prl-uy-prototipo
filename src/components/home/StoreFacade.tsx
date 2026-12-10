/** Ilustración arquitectónica genérica de un local (no es una fotografía ni reproduce el local real). */
export function StoreFacade({ className, title = "Ilustración de una fachada de tienda" }: { className?: string; title?: string }) {
  const stone = "#e9e1d2", stoneDark = "#d9cdb8", bronze = "#6f4428", glass = "#cfd7df", navy = "#0c1b36";
  return (
    <svg viewBox="0 0 800 600" className={className} role="img" aria-label={title}>
      <title>{title}</title>
      <rect width="800" height="600" fill="#f3eee4" />
      {/* Fachada */}
      <rect x="60" y="70" width="680" height="470" fill={stone} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => <line key={i} x1="60" x2="740" y1={95 + i * 38} y2={95 + i * 38} stroke={stoneDark} strokeWidth="1" />)}
      <rect x="60" y="70" width="680" height="26" fill={stoneDark} />
      <rect x="40" y="540" width="720" height="14" fill="#cbbda5" />
      {/* Banda del cartel */}
      <rect x="150" y="128" width="500" height="54" fill={navy} />
      <text x="400" y="163" textAnchor="middle" fontFamily="var(--font-display), Georgia, serif" fontSize="25" letterSpacing="7" fill="#f8f5ef">POLO RALPH LAUREN</text>
      {/* Vanos */}
      {[110, 330, 550].map((x, i) => (
        <g key={x}>
          <rect x={x} y="220" width="140" height="300" fill={glass} />
          <rect x={x} y="220" width="140" height="300" fill="none" stroke={bronze} strokeWidth="6" />
          <line x1={x + 70} x2={x + 70} y1="220" y2="520" stroke={bronze} strokeWidth="3" />
          <line x1={x} x2={x + 140} y1="300" y2="300" stroke={bronze} strokeWidth="3" />
          {i === 1 ? (
            <>
              <rect x={x + 18} y="320" width="104" height="200" fill="#a9b4bf" />
              <circle cx={x + 62} cy="420" r="3" fill={bronze} /><circle cx={x + 78} cy="420" r="3" fill={bronze} />
            </>
          ) : (
            <>
              <rect x={x + 20} y="360" width="36" height="120" fill="#f8f5ef" opacity=".7" />
              <path d={`M${x + 84} 470 l10-90 h24 l10 90 z`} fill={navy} opacity=".55" />
              <rect x={x + 18} y="482" width="104" height="8" fill={bronze} opacity=".6" />
            </>
          )}
        </g>
      ))}
      {/* Toldos */}
      {[110, 550].map((x) => <path key={x} d={`M${x - 8} 206 h156 l-14 18 h-128 z`} fill="#1e3a2d" />)}
      <rect x="40" y="554" width="720" height="46" fill="#e4dac9" />
    </svg>
  );
}
