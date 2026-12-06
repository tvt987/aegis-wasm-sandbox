import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../docs/04-engineering-skills.md?raw';
import type { Locale } from '../engine/types';
import '../styles/projectDocs.css';

export interface ProjectDocEntry {
  readonly id: string;
  readonly step: string;
  readonly filePath: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly content: string;
}

export const PROJECT_DOCS: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    step: '01',
    filePath: 'docs/01-project-overview.md',
    labelVi: '01 Tổng Quan',
    labelEn: '01 Overview',
    content: overviewDoc.replace(/^\uFEFF/, ''),
  },
  {
    id: 'user-guide',
    step: '02',
    filePath: 'docs/02-user-guide.md',
    labelVi: '02 Hướng Dẫn',
    labelEn: '02 User Guide',
    content: userGuideDoc.replace(/^\uFEFF/, ''),
  },
  {
    id: 'tech-architecture',
    step: '03',
    filePath: 'docs/03-tech-architecture.md',
    labelVi: '03 Công Nghệ',
    labelEn: '03 Tech Stack',
    content: techArchDoc.replace(/^\uFEFF/, ''),
  },
  {
    id: 'engineering-skills',
    step: '04',
    filePath: 'docs/04-engineering-skills.md',
    labelVi: '04 Kỹ Năng',
    labelEn: '04 Skills',
    content: skillsDoc.replace(/^\uFEFF/, ''),
  },
] as const;

type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string; slug: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' };

function slugifyHeading(text: string, index: number): string {
  const base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `doc-sec-${index}-${base || 'section'}`;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function isBlockStarter(line: string, nextLine?: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^#{1,4}\s+/.test(trimmed)) return true;
  if (/^```/.test(trimmed)) return true;
  if (/^---+$/.test(trimmed)) return true;
  if (/^>\s?/.test(trimmed)) return true;
  if (/^[-*]\s+/.test(trimmed)) return true;
  if (/^\d+\.\s+/.test(trimmed)) return true;
  if (trimmed.includes('|') && nextLine !== undefined && isTableSeparator(nextLine)) return true;
  return false;
}

export function parseMarkdownBlocks(raw: string): MarkdownBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  let headingCounter = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'text';
      i += 1;
      const codeLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      blocks.push({
        type: 'heading',
        level,
        text,
        slug: slugifyHeading(text, headingCounter++),
      });
      i += 1;
      continue;
    }

    // Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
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

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        let itemText = lines[i].trim().replace(/^[-*]\s+/, '');
        i += 1;
        while (
          i < lines.length &&
          lines[i].trim().length > 0 &&
          /^\s{2,}\S/.test(lines[i]) &&
          !/^\s*[-*]\s+/.test(lines[i]) &&
          !/^\s*\d+\.\s+/.test(lines[i])
        ) {
          itemText += ` ${lines[i].trim()}`;
          i += 1;
        }
        items.push(itemText);
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        let itemText = lines[i].trim().replace(/^\d+\.\s+/, '');
        i += 1;
        while (
          i < lines.length &&
          lines[i].trim().length > 0 &&
          /^\s{2,}\S/.test(lines[i]) &&
          !/^\s*\d+\.\s+/.test(lines[i]) &&
          !/^\s*[-*]\s+/.test(lines[i])
        ) {
          itemText += ` ${lines[i].trim()}`;
          i += 1;
        }
        items.push(itemText);
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (coalesce contiguous non-block lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length && !isBlockStarter(lines[i], lines[i + 1])) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

function isSafeExternalUrl(url: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(url.trim());
}

/**
 * Pure React JSX inline Markdown tokenizer:
 * supports `inline code`, **bold**, *italic*, and [label](https://...) links.
 * Renders exclusively via safe React elements with no raw HTML injection.
 */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const tokenPattern = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\*[^*\s][^*]*\*)/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokIdx = 0;

  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${tokIdx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key} className="docs-inline-code">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key}>{renderInline(token.slice(2, -2), `${key}-b`)}</strong>,
      );
    } else if (token.startsWith('[') && token.includes('](') && token.endsWith(')')) {
      const splitAt = token.indexOf('](');
      const label = token.slice(1, splitAt);
      const href = token.slice(splitAt + 2, -1);
      if (isSafeExternalUrl(href)) {
        nodes.push(
          <a
            key={key}
            className="docs-link"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(<span key={key}>{label}</span>);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export interface ProjectDocsDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly locale: Locale;
}

export default function ProjectDocsDrawer({
  open,
  onClose,
  locale,
}: ProjectDocsDrawerProps) {
  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const activeDoc = PROJECT_DOCS[activeTabIndex] ?? PROJECT_DOCS[0];

  const blocks = useMemo(() => parseMarkdownBlocks(activeDoc.content), [activeDoc.content]);

  const sections = useMemo(
    () =>
      blocks.filter(
        (b): b is Extract<MarkdownBlock, { type: 'heading' }> =>
          b.type === 'heading' && b.level === 2,
      ),
    [blocks],
  );

  // Pause background WebGL rendering (0% GPU) while reading docs, restore cleanly on close/unmount
  const wasOpenRef = useRef<boolean>(false);
  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      window.dispatchEvent(
        new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } }),
      );
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      window.dispatchEvent(
        new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }),
      );
    }
    return () => {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        window.dispatchEvent(
          new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }),
        );
      }
    };
  }, [open]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Reset scroll to top when switching between the 4 documents
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
    setCopied(false);
  }, [activeTabIndex]);

  if (!open) return null;

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(activeDoc.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleJumpSection = (slug: string) => {
    const el = document.getElementById(slug);
    if (el) {
      el.scrollIntoView({ block: 'start' });
    }
  };

  const isVi = locale === 'vi';

  return (
    <div
      className="docs-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="docs-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={isVi ? 'Tài Liệu Kỹ Thuật Dự Án AegisWasm' : 'AegisWasm Engineering Dossier'}
        data-testid="project-docs-drawer"
      >
        <header className="docs-header">
          <div className="docs-header-brand">
            <span className="docs-brand-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M8 7h8M8 11h8M8 15h5"
                  stroke="#34d399"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <div>
              <div className="docs-eyebrow">
                {isVi ? 'HỒ SƠ KỸ THUẬT · 4 TÀI LIỆU ĐỘC LẬP' : 'ENGINEERING DOSSIER · 4 STANDALONE DOCS'}
              </div>
              <h2 className="docs-heading-title">
                AegisWasm v3.0 — WASI 0.2 Hypervisor Sandbox
              </h2>
            </div>
          </div>

          <div className="docs-header-actions">
            <button
              type="button"
              className={`docs-action-btn ${copied ? 'copied' : ''}`}
              onClick={handleCopyMarkdown}
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="5" y="5" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M3 11H2.5A1.5 1.5 0 0 1 1 9.5v-7A1.5 1.5 0 0 1 2.5 1h7A1.5 1.5 0 0 1 11 2.5V3" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <span>
                {copied
                  ? isVi
                    ? 'Đã Chép MD'
                    : 'Copied MD'
                  : isVi
                    ? 'Chép Markdown'
                    : 'Copy Markdown'}
              </span>
            </button>

            <button
              type="button"
              className="docs-action-btn docs-close-btn"
              onClick={onClose}
              aria-label={isVi ? 'Đóng tài liệu' : 'Close documentation'}
            >
              <span>{isVi ? 'Đóng (ESC)' : 'Close (ESC)'}</span>
            </button>
          </div>
        </header>

        <nav
          className="docs-tabs-bar"
          role="tablist"
          aria-label={isVi ? 'Danh mục 4 tài liệu dự án' : 'Project documentation sections'}
        >
          {PROJECT_DOCS.map((doc, idx) => {
            const isActive = idx === activeTabIndex;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`project-docs-tab-${idx}`}
                className={`docs-tab-btn ${isActive ? 'active' : ''}`}
                onClick={() => setActiveTabIndex(idx)}
              >
                <span className="docs-tab-num">DOC {doc.step}</span>
                <span className="docs-tab-label">{isVi ? doc.labelVi : doc.labelEn}</span>
              </button>
            );
          })}
        </nav>

        {sections.length > 0 && (
          <div className="docs-toc-strip" aria-label={isVi ? 'Đi nhanh tới mục' : 'Quick section jump'}>
            <span className="docs-toc-label">{isVi ? 'MỤC LỤC:' : 'SECTIONS:'}</span>
            {sections.map((sec) => (
              <button
                key={sec.slug}
                type="button"
                className="docs-toc-pill"
                onClick={() => handleJumpSection(sec.slug)}
              >
                {sec.text.split('/')[0].trim()}
              </button>
            ))}
          </div>
        )}

        <article ref={bodyRef} className="docs-body">
          {blocks.map((block, idx) => {
            const key = `${activeDoc.id}-b-${idx}`;
            if (block.type === 'heading') {
              if (block.level === 1) {
                return (
                  <h1 key={key} id={block.slug} className="docs-h1">
                    {renderInline(block.text, key)}
                  </h1>
                );
              }
              if (block.level === 2) {
                return (
                  <h2 key={key} id={block.slug} className="docs-h2">
                    {renderInline(block.text, key)}
                  </h2>
                );
              }
              if (block.level === 3) {
                return (
                  <h3 key={key} id={block.slug} className="docs-h3">
                    {renderInline(block.text, key)}
                  </h3>
                );
              }
              return (
                <h4 key={key} id={block.slug} className="docs-h4">
                  {renderInline(block.text, key)}
                </h4>
              );
            }

            if (block.type === 'hr') {
              return <hr key={key} className="docs-hr" />;
            }

            if (block.type === 'code') {
              return (
                <div key={key} className="docs-code-wrap">
                  <div className="docs-code-lang">{block.lang}</div>
                  <pre className="docs-code-block">
                    <code>{block.code}</code>
                  </pre>
                </div>
              );
            }

            if (block.type === 'blockquote') {
              return (
                <blockquote key={key} className="docs-blockquote">
                  {block.lines.map((line, lIdx) => (
                    <p key={`${key}-q-${lIdx}`} className="docs-p">
                      {renderInline(line, `${key}-q-${lIdx}`)}
                    </p>
                  ))}
                </blockquote>
              );
            }

            if (block.type === 'ul') {
              return (
                <ul key={key} className="docs-ul">
                  {block.items.map((item, iIdx) => (
                    <li key={`${key}-u-${iIdx}`} className="docs-li">
                      {renderInline(item, `${key}-u-${iIdx}`)}
                    </li>
                  ))}
                </ul>
              );
            }

            if (block.type === 'ol') {
              return (
                <ol key={key} className="docs-ol">
                  {block.items.map((item, iIdx) => (
                    <li key={`${key}-o-${iIdx}`} className="docs-li">
                      {renderInline(item, `${key}-o-${iIdx}`)}
                    </li>
                  ))}
                </ol>
              );
            }

            if (block.type === 'table') {
              return (
                <div key={key} className="docs-table-wrap">
                  <table className="docs-table">
                    <thead>
                      <tr>
                        {block.headers.map((header, hIdx) => (
                          <th key={`${key}-th-${hIdx}`} className="docs-th">
                            {renderInline(header, `${key}-th-${hIdx}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.rows.map((row, rIdx) => (
                        <tr key={`${key}-tr-${rIdx}`}>
                          {block.headers.map((_, cIdx) => (
                            <td key={`${key}-td-${rIdx}-${cIdx}`} className="docs-td">
                              {renderInline(row[cIdx] ?? '', `${key}-td-${rIdx}-${cIdx}`)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }

            return (
              <Fragment key={key}>
                <p className="docs-p">{renderInline(block.text, key)}</p>
              </Fragment>
            );
          })}
        </article>

        <footer className="docs-footer">
          <span>
            {isVi ? 'Nguồn tệp:' : 'Source File:'}{' '}
            <span className="docs-footer-path">{activeDoc.filePath}</span>
          </span>
          <span>
            {isVi
              ? 'Song ngữ VI / EN · WebGL nền tạm dừng (0% GPU)'
              : 'Bilingual VI / EN · Background WebGL Paused (0% GPU)'}
          </span>
        </footer>
      </section>
    </div>
  );
}
