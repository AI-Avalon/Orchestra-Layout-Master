import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const svgDir = path.join(__dirname, '..', 'public', 'svg');
const outputFile = path.join(svgDir, 'manifest.json');

function parseLengthToMm(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().match(/^([0-9.]+)\s*(mm|cm|in|pt|pc|px)?$/i);
  if (!match) return null;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = (match[2] || 'px').toLowerCase();
  let mm = val;
  if (unit === 'cm') mm = val * 10;
  else if (unit === 'in') mm = val * 25.4;
  else if (unit === 'pt') mm = (val * 25.4) / 72;
  else if (unit === 'pc') mm = (val * 25.4) / 6;
  else if (unit === 'px') mm = (val * 25.4) / 96;
  return Math.round(mm * 100) / 100;
}

function readSvgDimensionsMm(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(1024);
    const bytesRead = fs.readSync(fd, buf, 0, 1024, 0);
    fs.closeSync(fd);
    const head = buf.toString('utf8', 0, bytesRead);
    const tagMatch = head.match(/<svg\b[^>]*>/i);
    if (!tagMatch) return null;
    const tag = tagMatch[0];
    const wMm = parseLengthToMm((tag.match(/\bwidth="([^"]+)"/i) || [])[1]);
    const hMm = parseLengthToMm((tag.match(/\bheight="([^"]+)"/i) || [])[1]);
    if (wMm && hMm) return [wMm, hMm];
  } catch {
    // Fallback below
  }
  return null;
}

function generateManifest() {
  const manifest = {};

  try {
    if (!fs.existsSync(svgDir)) {
      console.error(`SVG directory not found: ${svgDir}`);
      process.exit(1);
    }

    const folders = fs.readdirSync(svgDir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory())
      .map((dirent) => dirent.name)
      .sort((a, b) => a.localeCompare(b, 'ja'));

    folders.forEach((folder) => {
      const folderPath = path.join(svgDir, folder);
      const files = fs.readdirSync(folderPath)
        .filter((f) => /\.svg$/i.test(f))
        .sort((a, b) => a.localeCompare(b, 'ja'))
        .map((f) => {
          const name = f.replace(/\.svg$/i, '');
          const dims = readSvgDimensionsMm(path.join(folderPath, f));
          return dims ? [name, dims[0], dims[1]] : [name];
        });

      if (files.length > 0) {
        manifest[folder] = files;
      }
    });

    fs.writeFileSync(outputFile, JSON.stringify(manifest), 'utf-8');

    const totalFiles = Object.values(manifest).reduce((sum, files) => sum + files.length, 0);
    console.log('✅ SVG manifest generated successfully!');
    console.log(`   - Folders: ${Object.keys(manifest).length}`);
    console.log(`   - Total files: ${totalFiles}`);
    console.log(`   - Output: ${outputFile}`);
  } catch (error) {
    console.error('Error generating SVG manifest:', error);
    process.exit(1);
  }
}

generateManifest();
