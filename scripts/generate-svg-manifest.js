import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const svgDir = path.join(__dirname, '..', 'public', 'svg');
const outputFile = path.join(svgDir, 'manifest.json');

function generateManifest() {
  const manifest = {};

  try {
    if (!fs.existsSync(svgDir)) {
      console.error(`SVG directory not found: ${svgDir}`);
      process.exit(1);
    }

    const folders = fs.readdirSync(svgDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);

    folders.forEach(folder => {
      const folderPath = path.join(svgDir, folder);
      const files = fs.readdirSync(folderPath)
        .filter(f => f.endsWith('.svg'))
        .map(f => f.replace('.svg', ''));

      if (files.length > 0) {
        manifest[folder] = files;
      }
    });

    fs.writeFileSync(outputFile, JSON.stringify(manifest, null, 2), 'utf-8');

    const totalFiles = Object.values(manifest).reduce((sum, files) => sum + files.length, 0);
    console.log(`✅ SVG manifest generated successfully!`);
    console.log(`   - Folders: ${Object.keys(manifest).length}`);
    console.log(`   - Total files: ${totalFiles}`);
    console.log(`   - Output: ${outputFile}`);
  } catch (error) {
    console.error('Error generating SVG manifest:', error);
    process.exit(1);
  }
}

generateManifest();
