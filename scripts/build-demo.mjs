import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const output = 'demo-dist';
await mkdir(join(output, 'assets'), { recursive: true });

for (const file of ['index.html', 'demo.css', 'demo.js']) {
  await copyFile(join('demo', file), join(output, file));
}
await copyFile('dist/visibility.js', join(output, 'visibility.js'));
for (const file of ['startup.gif', 'idle.gif', 'typing.gif', 'working.gif', 'complete.gif', 'idle.png']) {
  await copyFile(join('assets/llama', file), join(output, 'assets', file));
}
console.log(`Demo built in ${output}/`);
