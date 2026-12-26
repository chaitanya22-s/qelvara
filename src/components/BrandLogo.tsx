export function BrandMark({
  className = 'h-9 w-9',
  variant = 'espresso',
}: {
  className?: string;
  variant?: 'espresso' | 'outline';
}) {
  if (variant === 'outline') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M24 4L28.5 19.5L44 24L28.5 28.5L24 44L19.5 28.5L4 24L19.5 19.5L24 4Z"
          stroke="#35251C"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="24" r="3.2" fill="#35251C" />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" fill="#35251C" />
      <path
        d="M32 13L36.2 27.8L51 32L36.2 36.2L32 51L27.8 36.2L13 32L27.8 27.8L32 13Z"
        fill="#FFFBF2"
      />
      <circle cx="32" cy="32" r="3.6" fill="#B59F8E" />
    </svg>
  );
}

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <BrandMark variant="outline" className={compact ? 'h-8 w-8' : 'h-10 w-10'} />
      <div className="min-w-0 leading-tight">
        <div className="font-display text-2xl font-semibold tracking-[0.06em] text-[#35251C]">
          QELVARA
        </div>
        {!compact && (
          <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.26em] text-[#35251C]/75">
            AI Assistant
          </p>
        )}
      </div>
    </div>
  );
}
