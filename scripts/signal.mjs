// Hook adapter: pass only a fixed state, never forward hook stdin.
const state = process.argv[2];
const source = process.argv[3];
if (!['idle','working','offline'].includes(state) || (source !== undefined && source !== 'copilot')) { console.error('Usage: node scripts/signal.mjs idle|working|offline [copilot]'); process.exitCode=1; } else {
 const headers = {'x-kindling-event':'1'};
 if (source) headers['x-kindling-source'] = source;
 try { const response=await fetch(`http://127.0.0.1:47831/${state}`,{method:'POST',headers,signal:AbortSignal.timeout(1000)}); if (!response.ok) throw new Error(`HTTP ${response.status}`); } catch(error) { console.error(`Kindling unavailable: ${error.message}`); process.exitCode=1; }
}
