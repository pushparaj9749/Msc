/**
 * capacitor-music-controls-plugin still points at jcenter(), which is retired.
 * Swap it for mavenCentral() after every install so the Android build is
 * reproducible. Runs from the "postinstall" script.
 */
const fs = require('fs');
const path = require('path');

const file = path.join(
  __dirname,
  '..',
  'node_modules',
  'capacitor-music-controls-plugin',
  'android',
  'build.gradle',
);

try {
  if (fs.existsSync(file)) {
    const before = fs.readFileSync(file, 'utf8');
    const after = before.replace(/jcenter\(\)/g, 'mavenCentral()');
    if (after !== before) {
      fs.writeFileSync(file, after);
      console.log('[patch] music-controls build.gradle: jcenter → mavenCentral');
    }
  }
} catch (e) {
  console.warn('[patch] skipped:', e.message);
}
