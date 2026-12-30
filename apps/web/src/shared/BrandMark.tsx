interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 36 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="bf-brand-amber" x1="14" y1="12" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--phase-work-from)" />
          <stop offset="100%" stopColor="var(--phase-work-to)" />
        </linearGradient>
        <linearGradient id="bf-brand-teal" x1="10" y1="48" x2="54" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--phase-stretch-from)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--phase-stretch-to)" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="var(--surface-subtle)" />
      <circle
        cx="32"
        cy="32"
        r="24"
        stroke="url(#bf-brand-teal)"
        strokeWidth="2.2"
        strokeDasharray="36 16"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M23.5 27V22C23.5 17.3 27.3 13.5 32 13.5C36.7 13.5 40.5 17.3 40.5 22V27"
        stroke="url(#bf-brand-amber)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M18.5 36C18.5 28.8 24 24.5 32 24.5C40 24.5 45.5 28.8 45.5 36C45.5 43.8 40 49 32 49C24 49 18.5 43.8 18.5 36Z"
        fill="url(#bf-brand-amber)"
      />
      <path
        d="M24.5 33.2C25.5 29.6 28.4 28.2 32 28.2"
        stroke="#FFF7ED"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}
