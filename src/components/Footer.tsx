import TernLogo from "./TernLogo";
import TernFlock from "./TernFlock";

const footerLinks = [
  { label: "App", href: "/" },
  { label: "Assessment", href: "/assessment" },
  { label: "Experts", href: "/experts" },
  { label: "Resources", href: "/explore#home" },
  { label: "Offerings", href: "/explore#offerings" },
  { label: "Categories", href: "/explore#categories" },
  { label: "Compare", href: "/explore#compare" },
  { label: "Roles", href: "/explore#roles" },
  { label: "Search", href: "/explore#search" },
];

/** Colophon-style footer: centred mono lines over a dithered band. */
export default function Footer() {
  return (
    <footer className="relative overflow-hidden pt-16">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="ms-rule-labelled mb-12">GrowTern</div>

        <div className="relative flex flex-col items-center text-center gap-6 font-mono text-[11px] uppercase tracking-[0.06em]">
          <div className="absolute -top-6 left-0 w-[180px] sm:w-[280px] opacity-25 pointer-events-none hidden sm:block">
            <TernFlock flip />
          </div>

          <TernLogo size={28} className="accent-icon" />
          <p>| GrowTern |</p>
          <p className="opacity-70 leading-relaxed max-w-md">
            A career growth manual for students and professionals in the Philippines.
            <br />
            Assess, identify and grow your IT career path.
          </p>

          <nav aria-label="Footer" className="flex items-center justify-center gap-x-5 gap-y-2 flex-wrap">
            {footerLinks.map((link) => (
              <a key={link.label} href={link.href} className="opacity-60 hover:opacity-100 hover:text-[var(--accent)] transition-colors">
                {link.label}
              </a>
            ))}
          </nav>

          <p className="opacity-50">| &copy; {new Date().getFullYear()} GrowTern · Built for Asia-Pacific |</p>
        </div>
      </div>
      <div className="ms-dither-band mt-14" aria-hidden />
    </footer>
  );
}
