import React, { useState } from 'react';
import type { Lang } from '../i18n/translations';
import { COPY } from '../i18n/translations';
import type { CurrencyCode } from '../engines/membership';
import type { ApiConnectionMode } from '../engines/apiClient';
import {
  CloseIcon,
  MenuIcon,
  MoonIcon,
  QrIcon,
  SunIcon,
  VanguardMark,
} from './Icons';

interface NavbarProps {
  readonly lang: Lang;
  readonly setLang: (l: Lang) => void;
  readonly currency: CurrencyCode;
  readonly setCurrency: (c: CurrencyCode) => void;
  readonly dark: boolean;
  readonly setDark: (d: boolean) => void;
  readonly activeBookingCount: number;
  readonly apiMode: ApiConnectionMode;
  readonly onToggleShortcuts?: () => void;
  readonly docsSlot?: React.ReactNode;
}

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  setLang,
  currency,
  setCurrency,
  dark,
  setDark,
  activeBookingCount,
  apiMode,
  onToggleShortcuts,
  docsSlot,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = COPY[lang].nav;

  const navItems = [
    { href: '#readiness-lab', label: t.readiness },
    { href: '#metabolic-lab', label: t.metabolic },
    { href: '#periodization-lab', label: t.periodization },
    { href: '#timetable', label: t.timetable },
    { href: '#membership', label: t.membership },
  ];

  return (
    <header className="no-print sticky top-0 z-40 h-[52px] border-b border-[var(--vg-border)] bg-[var(--vg-bg)]">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-4">
        {/* Brand */}
        <a
          href="#top"
          className="flex shrink-0 items-center gap-2 focus:outline-none"
          aria-label="Vanguard Obsidian Biomechanics Lab v6.0"
        >
          <VanguardMark className="h-7 w-7 text-[var(--vg-ink)]" />
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold tracking-[0.14em] text-[var(--vg-ink)]">
                VANGUARD
              </span>
              <span className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] px-1 py-0.5 font-mono-num text-[9px] font-bold tracking-[0.08em] text-[var(--vg-accent)]">
                v6.0
              </span>
            </div>
            <span className="font-mono-num mt-0.5 text-[8.5px] tracking-[0.18em] text-[var(--vg-muted)]">
              BIOMECHANICS LAB
            </span>
          </div>
        </a>

        {/* Desktop Compact Nav */}
        <nav
          className="hidden items-center gap-3.5 xl:gap-5 lg:flex"
          aria-label="Main navigation"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-[10.5px] font-semibold tracking-[0.06em] uppercase text-[var(--vg-muted)] transition-colors hover:text-[var(--vg-ink)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Utility Controls */}
        <div className="flex items-center gap-1.5">
          {/* Zero-Error LIVE API | DETERMINISTIC TWIN Status Pill */}
          <span
            data-testid="api-mode-badge"
            className="hidden xl:inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1 font-mono-num text-[9.5px] font-semibold tracking-wider text-[var(--vg-muted)]"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                apiMode === 'live' ? 'bg-emerald-400' : 'bg-sky-400'
              }`}
            />
            <span>{apiMode === 'live' ? 'LIVE API' : 'DETERMINISTIC TWIN'}</span>
          </span>

          {/* Lang Toggle */}
          <div
            className="flex items-center rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface)] p-0.5 text-[10px] font-mono-num"
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              data-testid="lang-en-btn"
              onClick={() => setLang('en')}
              className={`rounded px-1.5 py-0.5 font-bold transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#a3e635] text-[#08090c]'
                  : 'text-[var(--vg-muted)] hover:text-[var(--vg-ink)]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              data-testid="lang-vi-btn"
              onClick={() => setLang('vi')}
              className={`rounded px-1.5 py-0.5 font-bold transition-colors cursor-pointer ${
                lang === 'vi'
                  ? 'bg-[#a3e635] text-[#08090c]'
                  : 'text-[var(--vg-muted)] hover:text-[var(--vg-ink)]'
              }`}
            >
              VI
            </button>
          </div>

          {/* Currency Toggle */}
          <button
            type="button"
            onClick={() => setCurrency(currency === 'VND' ? 'USD' : 'VND')}
            className="hidden md:inline-flex items-center rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1 font-mono-num text-[10px] font-semibold text-[var(--vg-ink)] transition-colors hover:border-[var(--vg-accent)] cursor-pointer"
            aria-label="Toggle currency"
          >
            {currency === 'VND' ? 'VNĐ' : 'USD'}
          </button>

          {/* Keyboard Shortcuts Legend Pill */}
          {onToggleShortcuts && (
            <button
              type="button"
              data-testid="shortcut-legend-trigger"
              onClick={onToggleShortcuts}
              className="hidden sm:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface)] font-mono-num text-[11px] font-bold text-[var(--vg-accent)] transition-colors hover:border-[var(--vg-accent)] cursor-pointer"
              aria-label={lang === 'en' ? 'Studio keyboard shortcuts (?)' : 'Phím tắt Studio (?)'}
            >
              ?
            </button>
          )}

          {/* Obsidian Lab / Swiss Daylight Theme Toggle */}
          <button
            type="button"
            data-testid="theme-mode-toggle"
            onClick={() => setDark(!dark)}
            className="inline-flex h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 text-[var(--vg-ink)] transition-colors hover:border-[var(--vg-accent)] cursor-pointer"
            aria-label={
              dark
                ? 'Switch to Clinical Daylight mode'
                : 'Switch to Obsidian Lab mode'
            }
          >
            {dark ? (
              <SunIcon className="h-3.5 w-3.5 text-[#a3e635]" />
            ) : (
              <MoonIcon className="h-3.5 w-3.5" />
            )}
            <span className="hidden xl:inline font-mono-num text-[9.5px] font-semibold tracking-[0.06em] uppercase">
              {dark ? t.obsidian : t.daylight}
            </span>
          </button>

          {/* Active Bookings pill */}
          <a
            href="#timetable"
            className="hidden shrink-0 whitespace-nowrap md:inline-flex items-center gap-1.5 rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1 font-mono-num text-[10px] font-semibold text-[var(--vg-ink)] transition-colors hover:border-[var(--vg-accent)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#a3e635]" />
            <span>{activeBookingCount}</span>
            <span className="text-[var(--vg-muted)]">{t.bookings}</span>
          </a>

          {/* Project Documentation Dossier Launcher */}
          {docsSlot}

          {/* Member Pass jump button */}
          <a
            href="#member-pass"
            className="hidden shrink-0 whitespace-nowrap sm:inline-flex items-center gap-1 rounded-md bg-[#a3e635] px-2.5 py-1 text-[11px] font-bold tracking-wide text-[#08090c] transition-transform hover:brightness-105"
          >
            <QrIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{t.myPass}</span>
          </a>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-ink)] lg:hidden cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <CloseIcon className="h-4 w-4" /> : <MenuIcon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[var(--vg-border)] bg-[var(--vg-surface)] px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-1.5 text-xs font-semibold text-[var(--vg-ink)] hover:bg-[var(--vg-surface-alt)]"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-1 flex items-center justify-between gap-2 border-t border-[var(--vg-border)] pt-2">
              <button
                type="button"
                onClick={() => setCurrency(currency === 'VND' ? 'USD' : 'VND')}
                className="rounded-md border border-[var(--vg-border)] bg-[var(--vg-bg)] px-2.5 py-1 font-mono-num text-xs font-semibold text-[var(--vg-ink)]"
              >
                {currency === 'VND' ? 'VNĐ' : 'USD'}
              </button>
              <a
                href="#member-pass"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#a3e635] px-2.5 py-1 text-xs font-bold text-[#08090c]"
              >
                <QrIcon className="h-3.5 w-3.5" />
                <span>{t.myPass}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
