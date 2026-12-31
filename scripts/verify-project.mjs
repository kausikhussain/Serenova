import fs from 'node:fs';
import path from 'node:path';

const errors = [];

// 1. Ensure no reference screenshots leaked into public/ or dist/
for (const dir of ['public', 'dist']) {
  if (!fs.existsSync(dir)) continue;
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(jpg|jpeg|webp)$/i.test(entry.name) && /(hero|golden|night|choose|floor-list|open-floor|living-room|kitchen|master-bedroom|penthouse|grand-salon|sky-spa|fountain|entrance|book-a-viewing|phone)/i.test(entry.name)) {
        errors.push(`Forbidden reference image found in ${dir}: ${full}`);
      }
    }
  };
  walk(dir);
}

// 2. Ensure zero TODO / FIXME / placeholder markers in src/
const walkSrc = (d) => {
  for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, entry.name);
    if (entry.isDirectory()) walkSrc(full);
    else if (/\.(ts|tsx)$/.test(entry.name)) {
      const content = fs.readFileSync(full, 'utf8');
      if (/\b(TODO|FIXME|XXX)\b/.test(content)) {
        errors.push(`Unresolved marker in ${full}`);
      }
      if (/AURELIA/i.test(content)) {
        errors.push(`Brand drift detected in ${full}`);
      }
    }
  }
};
walkSrc('src');

// 3. Ensure required documentation files exist (root + docs/)
const requiredDocs = [
  'README.md',
  'DECISIONS.md',
  'ARCHITECTURE.md',
  'ASSET_PIPELINE.md',
  'CREDITS.md',
  'PERFORMANCE_REPORT.md',
  'TESTING.md',
  'DEPLOYMENT.md',
  'KNOWN_LIMITATIONS.md',
  'docs/README.md',
  'docs/REFERENCE_ANALYSIS.md',
  'docs/ARCHITECTURE.md',
  'docs/ARCHITECTURE_ASSUMPTIONS.md',
  'docs/EXPERIENCE_STATE_MACHINE.md',
  'docs/DATA_MODEL.md',
  'docs/CAMERA_SYSTEM.md',
  'docs/RENDERING_PIPELINE.md',
  'docs/PANORAMA_PIPELINE.md',
  'docs/ASSET_MANIFEST.md',
  'docs/PERFORMANCE_REPORT.md',
  'docs/ACCESSIBILITY.md',
  'docs/SECURITY.md',
  'docs/TESTING.md',
  'docs/DEPLOYMENT.md',
  'docs/CREDITS.md',
  'docs/KNOWN_LIMITATIONS.md',
];
for (const doc of requiredDocs) {
  if (!fs.existsSync(doc)) {
    errors.push(`Missing required doc: ${doc}`);
  }
}

if (errors.length > 0) {
  console.error('Release verification failed:\n' + errors.map((e) => ` - ${e}`).join('\n'));
  process.exit(1);
}
console.log('Release verification passed: 0 leaked reference assets, 0 placeholders, 0 brand drift, all required docs present.');
