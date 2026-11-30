/** The Mono mark: a dotted note in two squares and a dot. */
export function MonoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="240 240 544 544" aria-hidden className={className}>
      <rect x="240" y="240" width="256" height="256" rx="56" fill="currentColor" />
      <rect x="240" y="528" width="256" height="256" rx="56" fill="currentColor" />
      <circle cx="656" cy="656" r="128" className="fill-brand" />
    </svg>
  );
}
