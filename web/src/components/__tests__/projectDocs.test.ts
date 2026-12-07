import { describe, expect, it } from 'vitest';
import overviewDoc from '../../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../../docs/02-user-guide.md?raw';
import techArchDoc from '../../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../../docs/04-engineering-skills.md?raw';
import { PROJECT_DOCS, parseMarkdownBlocks } from '../ProjectDocsDrawer';

const RAW_DOCS = [
  { name: '01-project-overview.md', content: overviewDoc },
  { name: '02-user-guide.md', content: userGuideDoc },
  { name: '03-tech-architecture.md', content: techArchDoc },
  { name: '04-engineering-skills.md', content: skillsDoc },
] as const;

const FORBIDDEN_EMOJI_OR_DINGBAT = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const FORBIDDEN_HTML_INJECTION =
  /<\s*(script|iframe|object|embed|style|img|svg|form)\b|on(error|load|click|mouseover)\s*=|javascript:/i;

describe('AegisWasm Wave 18 Standalone Documentation Dossier & Pure-React Reader', () => {
  it('loads all 4 standalone markdown docs non-empty and registers matching PROJECT_DOCS entries', () => {
    expect(PROJECT_DOCS).toHaveLength(4);
    RAW_DOCS.forEach((doc, idx) => {
      expect(doc.content.trim().length, `${doc.name} should be rich and non-empty`).toBeGreaterThan(3000);
      expect(PROJECT_DOCS[idx].filePath).toBe(`docs/${doc.name}`);
      expect(PROJECT_DOCS[idx].content).toBe(doc.content.replace(/^\uFEFF/, ''));
    });
  });

  it('verifies grounded factual sections across all 4 bilingual markdown documents', () => {
    // 01 Overview
    expect(overviewDoc).toContain('AegisWasm v3.0');
    expect(overviewDoc).toContain('WASI 0.2');
    expect(overviewDoc).toContain('PROT_NONE');
    expect(overviewDoc).toContain('Autonomous Magnetic Containment Interceptor Drone');
    expect(overviewDoc).toContain('WASI Capability-Gate Scanner Arm');
    expect(overviewDoc).not.toContain('Security Hypervisor Operator');

    // 02 User Guide
    expect(userGuideDoc).toContain('Autonomous Magnetic Containment Interceptor Drone');
    expect(userGuideDoc).toContain('WASI Capability-Gate Scanner Arm');
    expect(userGuideDoc).not.toContain('Security Hypervisor Operator');
    expect(userGuideDoc).toContain('Cold Start');
    expect(userGuideDoc).toContain('Rogue Intercept');
    expect(userGuideDoc).toContain('Fuel Throttle');
    expect(userGuideDoc).toContain('Zero-Escape');
    expect(userGuideDoc).toContain('WASI 0.2.0');
    expect(userGuideDoc).toContain('PROT_NONE');

    // 03 Tech Architecture
    expect(techArchDoc).toContain('.NET 10');
    expect(techArchDoc).toContain('three');
    expect(techArchDoc).toContain('0 PointLights');
    expect(techArchDoc).toContain('SwiftShader');
    expect(techArchDoc).toContain('AirlockGateShockwaveGLSL');
    expect(techArchDoc).toContain('tvt:pause-bg-webgl');
    expect(techArchDoc).toContain("script-src 'self'");

    // 04 Engineering Skills
    expect(skillsDoc).toContain('Solution Architect');
    expect(skillsDoc).toContain('golden_vectors.json');
    expect(skillsDoc).toContain('SHA-256');
    expect(skillsDoc).toContain('InstancedMesh');
    expect(skillsDoc).toContain('DisposableRegistry');
    expect(skillsDoc).toContain('OWASP');
  });

  it('contains zero UI emojis, zero dingbats, and zero raw HTML/XSS injection vectors across all 4 docs', () => {
    for (const doc of RAW_DOCS) {
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(doc.content), `${doc.name} must have zero emojis/dingbats`).toBe(false);
      expect(FORBIDDEN_HTML_INJECTION.test(doc.content), `${doc.name} must have zero raw HTML injection tags`).toBe(false);
    }
    for (const entry of PROJECT_DOCS) {
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(entry.labelVi)).toBe(false);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(entry.labelEn)).toBe(false);
    }
  });

  it('parses structured headings, tables, lists, and code blocks cleanly via pure-React parseMarkdownBlocks', () => {
    for (const doc of RAW_DOCS) {
      const blocks = parseMarkdownBlocks(doc.content);
      const h1Count = blocks.filter((b) => b.type === 'heading' && b.level === 1).length;
      const h2Count = blocks.filter((b) => b.type === 'heading' && b.level === 2).length;
      expect(h1Count, `${doc.name} should have an H1 title`).toBe(1);
      expect(h2Count, `${doc.name} should have multiple H2 sections`).toBeGreaterThanOrEqual(2);
    }

    const techBlocks = parseMarkdownBlocks(techArchDoc);
    expect(techBlocks.some((b) => b.type === 'table')).toBe(true);
    expect(techBlocks.some((b) => b.type === 'code')).toBe(true);
    expect(techBlocks.some((b) => b.type === 'ul' || b.type === 'ol')).toBe(true);
  });
});
