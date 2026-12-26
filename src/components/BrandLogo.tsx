export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#231F27" stroke="#6B587C" strokeWidth="2.4" />
      <circle cx="32" cy="30" r="14.5" stroke="#6B587C" strokeWidth="2.2" />
      <path d="M40 39L48.5 47.5" stroke="#F3BF4C" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M32 17.5L35.1 26.9L44.5 30L35.1 33.1L32 42.5L28.9 33.1L19.5 30L28.9 26.9L32 17.5Z" fill="#F3BF4C" />
    </svg>
  );
}

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <BrandMark className={compact ? 'h-8 w-8' : 'h-10 w-10'} />
      <div className="min-w-0">
        <span className="font-display text-lg font-bold tracking-[0.14em] text-[#F7F5F9]">
          QELVARA
        </span>
        {!compact && (
          <p className="truncate text-[10.5px] font-medium tracking-wide text-[#C8C0D0]">
            Ask a question, get an answer like a boon.
          </p>
        )}
      </div>
    </div>
  );
}
