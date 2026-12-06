import { describe, expect, it } from 'vitest';
import { PROJECT_DOCS } from '../ProjectDocsDrawer';
import drawerSource from '../ProjectDocsDrawer.tsx?raw';

const FORBIDDEN_EMOJI_OR_DINGBAT = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const FORBIDDEN_HTML_INJECTION =
  /<\s*(script|iframe|object|embed|style|svg|img)\b|\bon[a-z]+\s*=|javascript:/i;

describe('Vanguard Fitness Project Documentation Dossier', () => {
  it('loads all 4 standalone markdown docs non-empty with sequential tab indices', () => {
    expect(PROJECT_DOCS).toHaveLength(4);

    const expectedFiles = [
      'docs/01-project-overview.md',
      'docs/02-user-guide.md',
      'docs/03-tech-architecture.md',
      'docs/04-engineering-skills.md',
    ];

    PROJECT_DOCS.forEach((doc, idx) => {
      expect(doc.index).toBe(idx);
      expect(doc.filename).toBe(expectedFiles[idx]);
      expect(doc.content.trim().length).toBeGreaterThan(1500);
      expect(doc.content).toMatch(/^#\s+/m);
      expect(doc.content).toMatch(/^##\s+/m);
    });
  });

  it('contains factual domain coverage across all 4 documents', () => {
    const [overview, guide, arch, skills] = PROJECT_DOCS.map((d) => d.content);

    expect(overview).toContain('VANGUARD v6.0');
    expect(overview).toContain('Sports Biomechanics Coach');
    expect(overview).toContain('EWMA ACWR');
    expect(overview).toContain('.NET 10');

    expect(guide).toContain('Sports Biomechanics Coach');
    expect(guide).toContain('Warmup Scan');
    expect(guide).toContain('Peak Sprint');
    expect(guide).toContain('Power Lift');
    expect(guide).toContain('Cool Recovery');
    expect(guide).toContain('Cryo Basin');
    expect(guide).toContain('ACWR 1.65 Spike');
    expect(guide).toContain('Autonomic Deload');

    expect(arch).toContain('19.0.0');
    expect(arch).toContain('0.187.0');
    expect(arch).toContain('SubsurfaceDermalTissueGLSL');
    expect(arch).toContain('ForcePlatePressureGLSL');
    expect(arch).toContain('PointLight');
    expect(arch).toContain('balanced-swiftshader');
    expect(arch).toContain('tvt:pause-bg-webgl');
    expect(arch).toContain('Content-Security-Policy');

    expect(skills).toContain('SemaphoreSlim');
    expect(skills).toContain('golden_vectors.json');
    expect(skills).toContain('MidpointRounding.AwayFromZero');
    expect(skills).toContain('DisposableRegistry');
    expect(skills).toContain('Zero-XSS');
  });

  it('contains zero UI emojis, zero dingbats, and zero raw HTML injection vectors in all 4 markdown docs', () => {
    for (const doc of PROJECT_DOCS) {
      expect(
        FORBIDDEN_EMOJI_OR_DINGBAT.test(doc.content),
        `Forbidden emoji/dingbat found in ${doc.filename}`,
      ).toBe(false);
      expect(
        FORBIDDEN_HTML_INJECTION.test(doc.content),
        `Forbidden raw HTML injection pattern found in ${doc.filename}`,
      ).toBe(false);
    }
  });

  it('keeps ProjectDocsDrawer.tsx pure React JSX (zero XSS sinks, zero emojis/dingbats, pauses WebGL)', () => {
    expect(drawerSource).not.toContain('dangerouslySetInnerHTML');
    expect(drawerSource).not.toContain('innerHTML');
    expect(drawerSource).not.toMatch(/\beval\s*\(/);
    expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(drawerSource)).toBe(false);

    expect(drawerSource).toContain('tvt:pause-bg-webgl');
    expect(drawerSource).toContain('data-testid="project-docs-launcher"');
    expect(drawerSource).toContain('data-testid="project-docs-drawer"');
    expect(drawerSource).toContain('data-testid={`project-docs-tab-${doc.index}`}');
  });
});
