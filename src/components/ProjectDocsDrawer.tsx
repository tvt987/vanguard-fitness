import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../docs/04-engineering-skills.md?raw';
import type { Lang } from '../i18n/translations';
import { CloseIcon } from './Icons';

export interface ProjectDocEntry {
  readonly id: 'overview' | 'user-guide' | 'tech-architecture' | 'engineering-skills';
  readonly index: number;
  readonly filename: string;
  readonly tabLabelVi: string;
  readonly tabLabelEn: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly content: string;
}

export const PROJECT_DOCS: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    index: 0,
    filename: 'docs/01-project-overview.md',
    tabLabelVi: '01 Tổng Quan',
    tabLabelEn: '01 Overview',
    titleVi: 'Tổng Quan Dự Án',
    titleEn: 'Project Overview',
    content: overviewDoc,
  },
  {
    id: 'user-guide',
    index: 1,
    filename: 'docs/02-user-guide.md',
    tabLabelVi: '02 Hướng Dẫn',
    tabLabelEn: '02 User Guide',
    titleVi: 'Hướng Dẫn Sử Dụng',
    titleEn: 'Interactive User Guide',
    content: userGuideDoc,
  },
  {
    id: 'tech-architecture',
    index: 2,
    filename: 'docs/03-tech-architecture.md',
    tabLabelVi: '03 Công Nghệ',
    tabLabelEn: '03 Tech Stack',
    titleVi: 'Công Nghệ Bên Trong',
    titleEn: 'Tech Stack & Architecture',
    content: techArchDoc,
  },
  {
    id: 'engineering-skills',
    index: 3,
    filename: 'docs/04-engineering-skills.md',
    tabLabelVi: '04 Kỹ Năng',
    tabLabelEn: '04 Skills',
    titleVi: 'Kỹ Năng Kỹ Thuật',
    titleEn: 'Engineering Skills Matrix',
    content: skillsDoc,
  },
];

interface HeadingAnchor {
  readonly id: string;
  readonly level: number;
  readonly text: string;
}

type MarkdownBlock =
  | { readonly type: 'heading'; readonly level: 1 | 2 | 3 | 4; readonly id: string; readonly text: string }
  | { readonly type: 'paragraph'; readonly text: string }
  | { readonly type: 'blockquote'; readonly lines: readonly string[] }
  | { readonly type: 'hr' }
  | { readonly type: 'code'; readonly lang: string; readonly code: string }
  | { readonly type: 'ul'; readonly items: readonly string[] }
  | { readonly type: 'ol'; readonly items: readonly string[] }
  | { readonly type: 'table'; readonly headers: readonly string[]; readonly rows: readonly (readonly string[])[] };

function slugifyHeading(text: string, seen: Map<string, number>): string {
  const base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? `doc-sec-${base}` : `doc-sec-${base}-${count}`;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseMarkdownDocument(markdown: string): {
  readonly blocks: readonly MarkdownBlock[];
  readonly headings: readonly HeadingAnchor[];
} {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  const headings: HeadingAnchor[] = [];
  const seenSlugs = new Map<string, number>();

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (trimmed.length === 0) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // closing fence
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // ATX Headings (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      const id = slugifyHeading(text, seenSlugs);
      blocks.push({ type: 'heading', level, id, text });
      if (level === 2) {
        headings.push({ id, level, text });
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // GFM Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(rawLine);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const l = lines[i].trim();
        const m = /^[-*]\s+(.+)$/.exec(l);
        if (!m) break;
        items.push(m[1]);
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const l = lines[i].trim();
        const m = /^\d+\.\s+(.+)$/.exec(l);
        if (!m) break;
        items.push(m[1]);
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (coalesce consecutive non-structural lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith('```') ||
        cur.startsWith('>') ||
        /^(#{1,4})\s+/.test(cur) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        /^[-*]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        (cur.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
    } else {
      i += 1;
    }
  }

  return { blocks, headings };
}

function isSafeHref(rawUrl: string): boolean {
  const url = rawUrl.trim();
  return url.startsWith('https://') || url.startsWith('http://') || url.startsWith('#');
}

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\(([^)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] px-1.5 py-0.5 font-mono-num text-[11.5px] font-semibold text-[var(--vg-accent)]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-bold text-[var(--vg-ink)]">
          {renderInlineMarkdown(token.slice(2, -2), `${key}-b`)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic text-[var(--vg-ink)]">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (match[2] !== undefined && match[3] !== undefined) {
      const label = match[2];
      const href = match[3].trim();
      if (isSafeHref(href)) {
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        nodes.push(
          <a
            key={key}
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="font-semibold text-[var(--vg-accent)] underline decoration-[var(--vg-accent)]/50 underline-offset-2 hover:decoration-[var(--vg-accent)]"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(label);
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

const DocsBookIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    <path d="M8 7h8" />
    <path d="M8 11h6" />
  </svg>
);

const CopyIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

export interface ProjectDocsDrawerProps {
  readonly lang: Lang;
}

export const ProjectDocsDrawer: React.FC<ProjectDocsDrawerProps> = ({ lang }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const activeDoc = PROJECT_DOCS[activeIdx] ?? PROJECT_DOCS[0];
  const parsed = useMemo(
    () => parseMarkdownDocument(activeDoc.content),
    [activeDoc.content],
  );

  // Dispatch tvt:pause-bg-webgl whenever the Docs Drawer opens or closes (0% GPU while reading)
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: isOpen } }),
    );
    return () => {
      if (isOpen) {
        window.dispatchEvent(
          new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }),
        );
      }
    };
  }, [isOpen]);

  // Escape key dismissal + background body scroll lock while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  // Reset scroll position when switching tabs
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setCopied(false);
  }, [activeIdx, isOpen]);

  const handleCopyMarkdown = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(activeDoc.content);
      } else {
        const ta = document.createElement('textarea');
        ta.value = activeDoc.content;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleJumpSection = (sectionId: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`#${CSS.escape(sectionId)}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const drawerPortal =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-end bg-black/70 p-0 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsOpen(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                lang === 'en'
                  ? 'Vanguard Project Documentation Dossier'
                  : 'Hồ Sơ Tài Liệu Kỹ Thuật Dự Án Vanguard'
              }
              data-testid="project-docs-drawer"
              className="flex h-full w-full max-w-[980px] flex-col overflow-hidden border border-[var(--vg-border)] bg-[var(--vg-bg)] text-[var(--vg-ink)] shadow-2xl sm:max-h-[92vh] sm:rounded-2xl"
            >
              {/* Top Modal Header */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--vg-border)] bg-[var(--vg-surface)] px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold uppercase tracking-wider text-[var(--vg-accent)]">
                      VANGUARD v6.0 DOSSIER
                    </span>
                    <span className="hidden sm:inline truncate font-mono-num text-[10px] text-[var(--vg-muted)]">
                      {activeDoc.filename}
                    </span>
                  </div>
                  <h2 className="mt-1 truncate font-display text-sm font-bold sm:text-base text-[var(--vg-ink)]">
                    {lang === 'en'
                      ? `${activeDoc.titleEn} / ${activeDoc.titleVi}`
                      : `${activeDoc.titleVi} / ${activeDoc.titleEn}`}
                  </h2>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    data-testid="project-docs-copy-btn"
                    onClick={handleCopyMarkdown}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] px-2.5 font-mono-num text-[10.5px] font-bold text-[var(--vg-ink)] transition-colors hover:border-[var(--vg-accent)] cursor-pointer"
                  >
                    <CopyIcon className="h-3.5 w-3.5 text-[var(--vg-accent)]" />
                    <span>
                      {copied
                        ? lang === 'en'
                          ? 'Copied'
                          : 'Đã Chép'
                        : lang === 'en'
                          ? 'Copy MD'
                          : 'Sao Chép MD'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="project-docs-close-btn"
                    onClick={() => setIsOpen(false)}
                    aria-label={lang === 'en' ? 'Close documentation drawer' : 'Đóng tài liệu'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] text-[var(--vg-ink)] transition-colors hover:border-[var(--vg-accent)] cursor-pointer"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* 4 Standalone Document Tabs */}
              <div
                role="tablist"
                aria-label="Project Documentation Sections"
                className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-[var(--vg-border)] bg-[var(--vg-surface-alt)] p-2 sm:grid-cols-4 sm:px-5"
              >
                {PROJECT_DOCS.map((doc) => {
                  const selected = doc.index === activeIdx;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-testid={`project-docs-tab-${doc.index}`}
                      onClick={() => setActiveIdx(doc.index)}
                      className={`truncate rounded-lg border px-2.5 py-2 text-center font-mono-num text-[11px] font-bold tracking-wide cursor-pointer ${
                        selected
                          ? 'border-[#a3e635] bg-[#a3e635] text-[#08090c]'
                          : 'border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-ink)]/85 hover:border-[var(--vg-accent)] hover:text-[var(--vg-ink)]'
                      }`}
                    >
                      {lang === 'en' ? doc.tabLabelEn : doc.tabLabelVi}
                    </button>
                  );
                })}
              </div>

              {/* Quick Section Jump Bar */}
              {parsed.headings.length > 0 && (
                <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--vg-border)] bg-[var(--vg-surface)] px-4 py-2 sm:px-5">
                  <span className="shrink-0 font-mono-num text-[9.5px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                    {lang === 'en' ? 'JUMP:' : 'MỤC LỤC:'}
                  </span>
                  {parsed.headings.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleJumpSection(h.id)}
                      className="shrink-0 rounded-md border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] px-2 py-1 font-mono-num text-[10px] font-semibold text-[var(--vg-muted)] transition-colors hover:border-[var(--vg-accent)] hover:text-[var(--vg-ink)] cursor-pointer"
                    >
                      {h.text}
                    </button>
                  ))}
                </div>
              )}

              {/* Scrollable Pure-JSX Markdown Body */}
              <div
                ref={scrollContainerRef}
                className="scroll-contain flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6"
              >
                <article className="mx-auto max-w-[820px] space-y-4 text-[13.5px] leading-relaxed text-[var(--vg-ink)]">
                  {parsed.blocks.map((block, bIdx) => {
                    const key = `${activeDoc.id}-b-${bIdx}`;
                    if (block.type === 'heading') {
                      if (block.level === 1) {
                        return (
                          <h1
                            key={key}
                            id={block.id}
                            className="scroll-mt-4 border-b border-[var(--vg-border)] pb-2.5 font-display text-xl font-bold tracking-tight text-[var(--vg-ink)] sm:text-2xl"
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h1>
                        );
                      }
                      if (block.level === 2) {
                        return (
                          <h2
                            key={key}
                            id={block.id}
                            className="scroll-mt-4 pt-3 font-display text-base font-bold tracking-tight text-[var(--vg-accent)] sm:text-lg"
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h2>
                        );
                      }
                      if (block.level === 3) {
                        return (
                          <h3
                            key={key}
                            id={block.id}
                            className="scroll-mt-4 pt-1.5 font-display text-sm font-bold text-[var(--vg-ink)] sm:text-[15px]"
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h3>
                        );
                      }
                      return (
                        <h4
                          key={key}
                          id={block.id}
                          className="scroll-mt-4 font-mono-num text-xs font-bold uppercase tracking-wider text-[var(--vg-muted)]"
                        >
                          {renderInlineMarkdown(block.text, key)}
                        </h4>
                      );
                    }

                    if (block.type === 'hr') {
                      return (
                        <hr
                          key={key}
                          className="my-4 border-0 border-t border-[var(--vg-border)]"
                        />
                      );
                    }

                    if (block.type === 'blockquote') {
                      return (
                        <blockquote
                          key={key}
                          className="rounded-r-xl border-l-3 border-[var(--vg-accent)] bg-[var(--vg-surface)] px-4 py-3 text-[13px] text-[var(--vg-muted)]"
                        >
                          {block.lines.map((line, lIdx) => (
                            <p key={`${key}-q-${lIdx}`}>
                              {renderInlineMarkdown(line, `${key}-q-${lIdx}`)}
                            </p>
                          ))}
                        </blockquote>
                      );
                    }

                    if (block.type === 'code') {
                      return (
                        <div
                          key={key}
                          className="overflow-hidden rounded-xl border border-[var(--vg-border)] bg-[var(--vg-surface)]"
                        >
                          {block.lang && (
                            <div className="border-b border-[var(--vg-border)] bg-[var(--vg-surface-alt)] px-3 py-1 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                              {block.lang}
                            </div>
                          )}
                          <pre className="overflow-x-auto p-3.5 font-mono-num text-[11.5px] leading-relaxed text-[var(--vg-ink)]">
                            <code>{block.code}</code>
                          </pre>
                        </div>
                      );
                    }

                    if (block.type === 'table') {
                      return (
                        <div
                          key={key}
                          className="overflow-x-auto rounded-xl border border-[var(--vg-border)] bg-[var(--vg-surface)]"
                        >
                          <table className="w-full border-collapse text-left text-[12px]">
                            <thead className="bg-[var(--vg-surface-alt)] font-mono-num text-[10.5px] uppercase tracking-wider text-[var(--vg-muted)]">
                              <tr>
                                {block.headers.map((head, hIdx) => (
                                  <th
                                    key={`${key}-h-${hIdx}`}
                                    className="border-b border-[var(--vg-border)] px-3 py-2.5 font-bold"
                                  >
                                    {renderInlineMarkdown(head, `${key}-h-${hIdx}`)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--vg-border)]">
                              {block.rows.map((row, rIdx) => (
                                <tr
                                  key={`${key}-r-${rIdx}`}
                                  className="hover:bg-[var(--vg-surface-alt)]/50"
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={`${key}-r-${rIdx}-c-${cIdx}`}
                                      className="px-3 py-2 align-top text-[var(--vg-ink)]"
                                    >
                                      {renderInlineMarkdown(cell, `${key}-r-${rIdx}-c-${cIdx}`)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }

                    if (block.type === 'ul') {
                      return (
                        <ul
                          key={key}
                          className="list-disc space-y-1.5 pl-5 text-[var(--vg-ink)] marker:text-[var(--vg-accent)]"
                        >
                          {block.items.map((item, itIdx) => (
                            <li key={`${key}-u-${itIdx}`}>
                              {renderInlineMarkdown(item, `${key}-u-${itIdx}`)}
                            </li>
                          ))}
                        </ul>
                      );
                    }

                    if (block.type === 'ol') {
                      return (
                        <ol
                          key={key}
                          className="list-decimal space-y-1.5 pl-5 text-[var(--vg-ink)] marker:font-mono-num marker:font-bold marker:text-[var(--vg-accent)]"
                        >
                          {block.items.map((item, itIdx) => (
                            <li key={`${key}-o-${itIdx}`}>
                              {renderInlineMarkdown(item, `${key}-o-${itIdx}`)}
                            </li>
                          ))}
                        </ol>
                      );
                    }

                    return (
                      <p key={key} className="text-[var(--vg-ink)]">
                        {renderInlineMarkdown(block.text, key)}
                      </p>
                    );
                  })}
                </article>
              </div>

              {/* Footer Status Strip */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--vg-border)] bg-[var(--vg-surface)] px-4 py-2 font-mono-num text-[10px] text-[var(--vg-muted)] sm:px-5">
                <span>
                  {lang === 'en'
                    ? 'Background 3D WebGL paused (0% GPU) · Esc to close'
                    : 'Đã tạm dừng WebGL 3D nền (0% GPU) · Nhấn Esc để đóng'}
                </span>
                <span className="hidden sm:inline font-semibold text-[var(--vg-accent)]">
                  {`${activeIdx + 1} / ${PROJECT_DOCS.length}`}
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        type="button"
        data-testid="project-docs-launcher"
        onClick={() => setIsOpen(true)}
        className="inline-flex h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-[var(--vg-accent)]/60 bg-[var(--vg-surface)] px-2 font-mono-num text-[10px] font-bold tracking-wide text-[var(--vg-accent)] transition-colors hover:border-[var(--vg-accent)] hover:bg-[var(--vg-surface-alt)] cursor-pointer"
        aria-label={
          lang === 'en'
            ? 'Open project documentation and technical architecture'
            : 'Mở tài liệu và kiến trúc kỹ thuật dự án'
        }
      >
        <DocsBookIcon className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden xl:inline">
          {lang === 'en' ? 'Docs & Tech' : 'Tài Liệu'}
        </span>
        <span className="xl:hidden">Docs</span>
      </button>
      {drawerPortal}
    </>
  );
};

export default ProjectDocsDrawer;
