// Copies the built site (dist/) to the repository root so GitHub Pages can serve it.
// Run from the source folder:  npm run publish:root
// Only touches the built files; the source folder, README, .git and any resume/photo you added stay put.
import { cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
const here = resolve(import.meta.dirname, '..');
const root = resolve(here, '..');
const dist = join(here, 'dist');
if (!existsSync(join(dist, 'index.html'))) throw new Error('Run the build first (dist/index.html is missing).');
for (const f of ['index.html', 'assets', 'favicon.svg']) rmSync(join(root, f), { recursive: true, force: true });
for (const f of readdirSync(dist)) cpSync(join(dist, f), join(root, f), { recursive: true });
console.log('Published', readdirSync(dist).join(', '), '->', root);
