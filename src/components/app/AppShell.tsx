"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  BriefcaseBusiness,
  ClipboardCheck,
  Inbox,
  Home,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Sun,
  Target,
  UserPlus,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import TernLogo from "@/components/TernLogo";
import { signOut, useAccount } from "@/components/account/useAccount";
import { clearUserPreferences } from "@/data/userTypes";
import { applyTheme, getSavedTheme, saveTheme, type ThemeMode } from "@/lib/theme";

const NAV = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/assessment", label: "Assessment", Icon: ClipboardCheck },
  { href: "/career-path", label: "Career Path", Icon: Target },
  { href: "/experts", label: "Experts", Icon: Users },
  { href: "/dashboard", label: "My Account", Icon: UserRound },
];

const THEMES: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function initials(name: string | null | undefined, email: string | undefined) {
  const source = name || email || "?";
  return source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 accent-text" aria-label="GrowTern home">
      <TernLogo size={26} />
      <span className="font-mono text-[22px] leading-none uppercase tracking-[0.02em]">GrowTern</span>
    </Link>
  );
}

/** Feature-focused app layout: sidebar on desktop, top bar + bottom tabs on mobile. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { account, isLoaded } = useAccount();
  const [theme, setTheme] = useState<ThemeMode>("system");

  useEffect(() => {
    const saved = getSavedTheme();
    setTheme(saved);
    applyTheme(saved);
  }, []);

  const changeTheme = (mode: ThemeMode) => {
    setTheme(mode);
    saveTheme(mode);
  };

  const handleSignOut = () => {
    clearUserPreferences();
    signOut();
  };

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="app-sidebar hidden lg:flex fixed inset-y-0 left-0 w-[248px] flex-col z-40">
        <div className="px-5 pt-7 pb-5">
          <Brand />
          <p className="text-[10px] uppercase tracking-[0.08em] opacity-55 mt-2">[ Career assessment · Philippines ]</p>
        </div>
        <div className="px-5"><div className="ms-rule" aria-hidden /></div>

        <nav aria-label="App" className="flex-1 px-3 pt-6 space-y-0.5 overflow-y-auto">
          <p className="ms-meta px-3 pb-2">Contents</p>
          {NAV.map(({ href, label }, i) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`app-nav-link ${active ? "app-nav-link--active" : ""}`}
              >
                <span className="ms-index" aria-hidden>{String(i + 1).padStart(2, "0")}.</span>
                <span>{label}</span>
                <span className="ms-leader-fill" aria-hidden />
              </Link>
            );
          })}
          <div className="pt-4 mt-4 border-t border-dashed border-[var(--hairline-strong)]">
            <Link href="/explore" className="app-nav-link">
              <BookOpen size={14} strokeWidth={2} aria-hidden />
              <span>Free resources</span>
              <span className="ms-leader-fill" aria-hidden />
            </Link>
            {account?.role === "expert" && (
              <Link href="/expert" className={`app-nav-link ${isActive(pathname, "/expert") ? "app-nav-link--active" : ""}`}>
                <BriefcaseBusiness size={14} strokeWidth={2} aria-hidden />
                <span>Expert desk</span>
                <span className="ms-leader-fill" aria-hidden />
              </Link>
            )}
            {(account?.role === "admin" || account?.role === "reviewer") && (
              <Link href="/admin" className={`app-nav-link ${isActive(pathname, "/admin") ? "app-nav-link--active" : ""}`}>
                <ShieldCheck size={14} strokeWidth={2} aria-hidden />
                <span>Admin console</span>
                <span className="ms-leader-fill" aria-hidden />
              </Link>
            )}
            {process.env.NODE_ENV !== "production" && (
              <Link href="/dev/mailbox" className="app-nav-link">
                <Inbox size={14} strokeWidth={2} aria-hidden />
                <span>Local mailbox</span>
                <span className="ms-leader-fill" aria-hidden />
              </Link>
            )}
          </div>
        </nav>

        <div className="p-4 space-y-3 border-t border-[var(--hairline-strong)]">
          <div className="grid grid-cols-3 border border-[var(--hairline-strong)]" role="group" aria-label="Theme">
            {THEMES.map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                title={label}
                aria-pressed={theme === value}
                onClick={() => changeTheme(value)}
                className={`flex items-center justify-center gap-1 py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] transition-colors border-r last:border-r-0 border-[var(--hairline-strong)] ${
                  theme === value ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "opacity-60 hover:opacity-100 hover:text-[var(--accent)]"
                }`}
              >
                <Icon size={12} aria-hidden /> {label === "System" ? "Auto" : label}
              </button>
            ))}
          </div>

          {!isLoaded ? (
            <div className="h-[58px] border border-dashed border-[var(--hairline-strong)] animate-pulse-subtle" />
          ) : account ? (
            <div className="flex items-center gap-3 p-2 border border-[var(--hairline-strong)] bg-[var(--paper)]">
              <span className="w-9 h-9 accent-bg accent-text flex items-center justify-center font-mono text-xs flex-shrink-0">
                {initials(account.name, account.email)}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{account.name ?? "Personal account"}</p>
                <p className="text-[10px] opacity-55 truncate">
                  {account.role !== "learner" ? `${account.role} · ` : ""}
                  {account.email}
                </p>
              </div>
              <button type="button" onClick={handleSignOut} title="Sign out" aria-label="Sign out" className="p-1.5 opacity-50 hover:opacity-100 hover:text-red-500">
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Link href="/sign-up" className="btn-primary w-full justify-center text-xs py-2.5">
                <UserPlus size={14} /> Create personal account
              </Link>
              <Link href="/sign-in" className="btn-secondary w-full justify-center text-xs py-2.5">
                <LogIn size={14} /> Sign in
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="app-topbar lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 h-14">
        <Brand />
        {isLoaded && account && account.role !== "learner" && (
          <Link href={account.role === "expert" ? "/expert" : "/admin"} className="btn-secondary text-xs px-3 py-1.5 ml-auto mr-2">
            {account.role === "expert" ? "Expert desk" : "Admin"}
          </Link>
        )}
        {isLoaded &&
          (account ? (
            <Link href="/dashboard" aria-label="My account" className="w-8 h-8 accent-bg accent-text flex items-center justify-center text-[11px]">
              {initials(account.name, account.email)}
            </Link>
          ) : (
            <Link href="/sign-in" className="btn-secondary text-xs px-3 py-1.5">
              Sign in
            </Link>
          ))}
      </header>

      <main className="lg:pl-[248px] relative z-[2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 lg:pt-10 pb-28 lg:pb-12">{children}</div>
      </main>

      {/* Mobile bottom tabs */}
      <nav aria-label="App" className="app-bottombar lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-5">
        {NAV.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 py-2 text-[10px] uppercase tracking-[0.04em] border-t-2 ${active ? "accent-text border-[var(--accent)] bg-[var(--accent-wash)]" : "opacity-60 border-transparent"}`}
            >
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
              {label.replace("My ", "")}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
