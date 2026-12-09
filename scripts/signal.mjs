// Hook adapter: pass only a fixed state, never forward hook stdin.
import http from 'node:http';

const state = process.argv[2];
const source = process.argv[3];
if (!['idle','working','offline'].includes(state) || (source !== undefined && source !== 'copilot')) { console.error('Usage: node scripts/signal.mjs idle|working|offline [copilot]'); process.exitCode=1; } else {
 const headers = {'x-kindling-event':'1'};
 if (source) headers['x-kindling-source'] = source;
 try {
  await new Promise((resolve, reject) => {
   const request = http.request(`http://127.0.0.1:47831/${state}`, { method: 'POST', headers }, response => {
    response.resume();
    if (response.statusCode < 200 || response.statusCode >= 300) reject(new Error(`HTTP ${response.statusCode}`));
    else resolve();
   });
   request.setTimeout(1000, () => request.destroy(new Error('request timed out')));
   request.on('error', reject);
   request.end();
  });
 } catch(error) { console.error(`Kindling unavailable: ${error.message}`); process.exitCode=1; }
}
