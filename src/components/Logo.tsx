import { Link } from "react-router-dom";

// Feedbite's mark: the editor's red margin rule next to lines of text.
// The same glyph is used for the Summarize button in the extension.
export const SummarizeIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
    <rect x="2" y="2.5" width="1.75" height="11" rx="0.875" fill="hsl(var(--pencil))" />
    <path d="M6.5 4.5h7.5M6.5 8h7.5M6.5 11.5h4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

// The app mark: same geometry as public/favicon.svg and extension/icons.
export const LogoMark = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
    <rect width="16" height="16" rx="3.5" fill="#1f1b16" />
    <rect x="3.5" y="3.5" width="2" height="9" rx="1" fill="#e0645a" />
    <path d="M7.75 5h4.75M7.75 8h4.75M7.75 11h3" stroke="#f7f4ee" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

const Logo = () => (
  <Link to="/" className="inline-flex items-center gap-2 rounded-md text-ink" aria-label="Feedbite home">
    <LogoMark className="h-6 w-6" />
    <span className="text-[17px] font-semibold leading-none">Feedbite</span>
  </Link>
);

export default Logo;
