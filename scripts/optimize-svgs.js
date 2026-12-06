import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const svgDir = path.join(__dirname, '..', 'public', 'svg');

const GEOMETRY_TAGS = [
  'path',
  'rect',
  'circle',
  'ellipse',
  'polygon',
  'polyline',
  'line',
  'text',
  'use',
];

const UNIT_FACTORS = {
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
  pt: 96 / 72,
  pc: 16,
  px: 1,
  '': 1,
};

function walkSvgFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSvgFiles(fullPath));
    } else if (/\.svg$/i.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results.sort((a, b) => a.localeCompare(b, 'ja'));
}

function countGeometryTags(svgContent) {
  const counts = {};
  for (const tag of GEOMETRY_TAGS) {
    const matches = svgContent.match(new RegExp(`<${tag}\\b`, 'g'));
    counts[tag] = matches ? matches.length : 0;
  }
  return counts;
}

function parseDimensionToPx(rawValue) {
  if (!rawValue) return null;
  const match = rawValue.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(mm|cm|in|pt|pc|px)?$/i);
  if (!match) return null;
  const num = parseFloat(match[1]);
  const unit = (match[2] || '').toLowerCase();
  const factor = UNIT_FACTORS[unit];
  if (!Number.isFinite(num) || factor === undefined) return null;
  return Number((num * factor).toFixed(4));
}

function normalizeOpeningTagWhitespace(tag) {
  // Collapse whitespace outside double/single quoted attribute values
  let out = '';
  let quote = null;
  let pendingSpace = false;

  for (let i = 0; i < tag.length; i++) {
    const ch = tag[i];
    if (quote) {
      out += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      if (pendingSpace && out.length > 0 && !out.endsWith('<')) {
        out += ' ';
      }
      pendingSpace = false;
      quote = ch;
      out += ch;
    } else if (/\s/.test(ch)) {
      pendingSpace = true;
    } else {
      if (pendingSpace && out.length > 0 && ch !== '>' && ch !== '/') {
        out += ' ';
      } else if (pendingSpace && ch === '/' && tag[i + 1] !== '>') {
        out += ' ';
      }
      pendingSpace = false;
      out += ch;
    }
  }

  return out;
}

function optimizeSvg(raw) {
  let content = raw.replace(/^\uFEFF/, '');

  // Strip XML declaration and comments
  content = content.replace(/<\?xml[\s\S]*?\?>/gi, '');
  content = content.replace(/<!--[\s\S]*?-->/g, '');

  // Strip editor-only elements
  content = content.replace(/<sodipodi:namedview\b[\s\S]*?(?:\/>|<\/sodipodi:namedview>)/gi, '');
  content = content.replace(/<metadata\b[\s\S]*?<\/metadata>/gi, '');

  // Strip empty EMFhbasepattern and empty <defs>
  content = content.replace(/<pattern\b[^>]*id=["']EMFhbasepattern["'][^>]*\/>/gi, '');
  content = content.replace(/<defs\b[^>]*>\s*<\/defs>/gi, '');
  content = content.replace(/<defs\b[^>]*\/>/gi, '');

  // Strip inkscape/sodipodi attributes
  content = content.replace(/\s+inkscape:[A-Za-z0-9_-]+="[^"]*"/g, '');
  content = content.replace(/\s+sodipodi:[A-Za-z0-9_-]+="[^"]*"/g, '');

  // Strip unused editor/RDF namespace declarations
  for (const prefix of ['inkscape', 'sodipodi', 'rdf', 'cc', 'dc']) {
    const nsUsageRegex = new RegExp(`\\b${prefix}:`, 'i');
    // Check usage outside xmlns:<prefix> declarations
    const withoutXmlns = content.replace(new RegExp(`\\s+xmlns:${prefix}=["'][^"']*["']`, 'gi'), '');
    if (!nsUsageRegex.test(withoutXmlns)) {
      content = withoutXmlns;
    }
  }

  // Collapse whitespace between tags and trim
  content = content.replace(/>\s+</g, '><').trim();

  // Normalize <svg ...> opening tag whitespace and inject viewBox if missing
  let fixedViewBox = false;
  const svgOpenMatch = content.match(/^<svg\b[^>]*>/i);
  if (svgOpenMatch) {
    let openTag = normalizeOpeningTagWhitespace(svgOpenMatch[0]);
    if (!/\bviewBox\s*=/i.test(openTag)) {
      const widthMatch = openTag.match(/\bwidth\s*=\s*["']([^"']+)["']/i);
      const heightMatch = openTag.match(/\bheight\s*=\s*["']([^"']+)["']/i);
      const w = parseDimensionToPx(widthMatch?.[1]);
      const h = parseDimensionToPx(heightMatch?.[1]);
      if (w === null || h === null) {
        throw new Error(`Missing viewBox and could not parse width/height (${widthMatch?.[1]}, ${heightMatch?.[1]})`);
      }
      openTag = openTag.replace(/>$/, ` viewBox="0 0 ${w} ${h}">`);
      fixedViewBox = true;
    }
    content = openTag + content.slice(svgOpenMatch[0].length);
  }

  return { content, fixedViewBox };
}

function main() {
  if (!fs.existsSync(svgDir)) {
    console.error(`SVG directory not found: ${svgDir}`);
    process.exit(1);
  }

  const files = walkSvgFiles(svgDir);
  if (files.length === 0) {
    console.error('No SVG files found.');
    process.exit(1);
  }

  let beforeTotalBytes = 0;
  let afterTotalBytes = 0;
  let beforeMissingViewBox = 0;
  let fixedViewBoxCount = 0;
  const plannedWrites = [];

  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const beforeBytes = Buffer.byteLength(raw, 'utf-8');
    beforeTotalBytes += beforeBytes;

    const svgTagBefore = raw.match(/<svg\b[^>]*>/i)?.[0] || '';
    if (!/\bviewBox\s*=/i.test(svgTagBefore)) {
      beforeMissingViewBox++;
    }

    const beforeCounts = countGeometryTags(raw);

    let result;
    try {
      result = optimizeSvg(raw);
    } catch (err) {
      console.error(`❌ Optimization failed for ${path.relative(svgDir, filePath)}: ${err.message}`);
      process.exit(1);
    }

    const { content: optimized, fixedViewBox } = result;
    const afterCounts = countGeometryTags(optimized);

    for (const tag of GEOMETRY_TAGS) {
      if (beforeCounts[tag] !== afterCounts[tag]) {
        console.error(
          `❌ Geometry mismatch in ${path.relative(svgDir, filePath)} for <${tag}>: before=${beforeCounts[tag]}, after=${afterCounts[tag]}`
        );
        process.exit(1);
      }
    }

    if (!optimized.startsWith('<svg') || !optimized.endsWith('</svg>')) {
      console.error(`❌ Invalid SVG wrapper in ${path.relative(svgDir, filePath)}`);
      process.exit(1);
    }

    const svgTagAfter = optimized.match(/^<svg\b[^>]*>/i)?.[0] || '';
    if (!/\bviewBox\s*=/i.test(svgTagAfter)) {
      console.error(`❌ Output missing viewBox in ${path.relative(svgDir, filePath)}`);
      process.exit(1);
    }

    if (fixedViewBox) {
      fixedViewBoxCount++;
    }

    const afterBytes = Buffer.byteLength(optimized, 'utf-8');
    afterTotalBytes += afterBytes;

    if (optimized !== raw) {
      plannedWrites.push({ filePath, optimized });
    }
  }

  // All files verified — commit writes
  for (const { filePath, optimized } of plannedWrites) {
    fs.writeFileSync(filePath, optimized, 'utf-8');
  }

  const savedBytes = beforeTotalBytes - afterTotalBytes;
  const pctSaved = beforeTotalBytes > 0 ? ((savedBytes / beforeTotalBytes) * 100).toFixed(2) : '0.00';

  console.log(`✅ SVG optimization verified & completed!`);
  console.log(`   - Files processed: ${files.length}/${files.length} passed`);
  console.log(`   - Files updated: ${plannedWrites.length}`);
  console.log(`   - Before bytes: ${beforeTotalBytes.toLocaleString()}`);
  console.log(`   - After bytes: ${afterTotalBytes.toLocaleString()}`);
  console.log(`   - Saved: ${savedBytes.toLocaleString()} bytes (${pctSaved}%)`);
  console.log(`   - Missing viewBox before: ${beforeMissingViewBox}, fixed: ${fixedViewBoxCount}`);
}

main();
