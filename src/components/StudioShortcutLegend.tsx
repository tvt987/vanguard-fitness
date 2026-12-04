import React from 'react';
import type { Lang } from '../i18n/translations';
import { CloseIcon } from './Icons';

interface StudioShortcutLegendProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
}

export const StudioShortcutLegend: React.FC<StudioShortcutLegendProps> = ({
  open,
  lang,
  onClose,
}) => {
  if (!open) return null;

  const items = [
    {
      keys: '1 – 5',
      desc:
        lang === 'en'
          ? 'Jump to 3D Twin · Readiness · Metabolic · Periodization · Timetable'
          : 'Chuyển nhanh VĐV 3D · Phục Hồi · Chuyển Hóa · Giáo Án · Lịch Lớp',
    },
    {
      keys: 'Space',
      desc:
        lang === 'en'
          ? 'Play / pause 3D kinematic runner & treadmill belt'
          : 'Tạm dừng / chạy mô phỏng chạy bộ 3D & băng tải',
    },
    {
      keys: 'R',
      desc:
        lang === 'en'
          ? 'Smoothly reset 3D camera to Studio Orbit preset'
          : 'Đặt lại góc camera 3D về Studio Orbit chuẩn',
    },
    {
      keys: 'L',
      desc:
        lang === 'en'
          ? 'Toggle English / Vietnamese interface'
          : 'Chuyển đổi nhanh ngôn ngữ EN / VI',
    },
    {
      keys: '? / Esc',
      desc:
        lang === 'en'
          ? 'Toggle or dismiss VIP Pro Studio hotkey legend'
          : 'Mở hoặc đóng bảng phím tắt VIP Pro Studio',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={lang === 'en' ? 'Vanguard Studio Keyboard Shortcuts' : 'Phím tắt Vanguard Studio'}
      data-testid="studio-shortcut-legend"
      className="no-print fixed right-4 bottom-4 z-50 w-[min(92vw,370px)] rounded-2xl border border-[var(--vg-border)] bg-[var(--vg-surface)]/95 p-4 text-[var(--vg-ink)] shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--vg-border)] pb-2.5">
        <div>
          <div className="font-mono-num text-[10px] font-bold tracking-[0.16em] uppercase text-[var(--vg-accent)]">
            VIP PRO STUDIO · HOTKEYS
          </div>
          <div className="font-display text-sm font-bold">
            {lang === 'en' ? 'Kinematic Studio Shortcuts' : 'Phím Tắt Studio Sinh Học 3D'}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'en' ? 'Close shortcuts' : 'Đóng phím tắt'}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] text-[var(--vg-ink)] transition-colors hover:border-[var(--vg-accent)]"
        >
          <CloseIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li
            key={item.keys}
            className="flex items-start justify-between gap-3 text-xs leading-snug"
          >
            <kbd className="shrink-0 rounded border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] px-2 py-0.5 font-mono-num text-[10px] font-bold text-[var(--vg-accent)]">
              {item.keys}
            </kbd>
            <span className="text-right text-[var(--vg-muted)]">{item.desc}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
