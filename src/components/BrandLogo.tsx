export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="qlv-bg" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#121B2E" />
          <stop offset="100%" stopColor="#070A12" />
        </linearGradient>
        <linearGradient id="qlv-ring" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="qlv-star" x1="20" y1="16" x2="44" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="55%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#qlv-bg)" stroke="url(#qlv-ring)" strokeWidth="2.4" />
      <circle cx="32" cy="30" r="14.5" stroke="url(#qlv-ring)" strokeWidth="2.2" opacity="0.9" />
      <path d="M40 39L48.5 47.5" stroke="#F59E0B" strokeWidth="3.1" strokeLinecap="round" />
      <path d="M32 17.5L35.1 26.9L44.5 30L35.1 33.1L32 42.5L28.9 33.1L19.5 30L28.9 26.9L32 17.5Z" fill="url(#qlv-star)" />
    </svg>
  );
}

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative">
        <div className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-cyan-400/25 via-transparent to-amber-400/25 blur-md" />
        <BrandMark className={compact ? 'relative h-8 w-8' : 'relative h-10 w-10'} />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="font-display text-lg font-bold tracking-[0.14em] text-white">
            QELVARA
          </span>
        </div>
        {!compact && (
          <p className="truncate text-[10.5px] font-medium tracking-wide text-slate-400">
            Ask a question, get an answer like a boon.
          </p>
        )}
      </div>
    </div>
  );
}
