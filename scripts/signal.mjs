// Hook adapter: pass only a fixed state, never forward hook stdin.
const state = process.argv[2];
if (!['idle','working','offline'].includes(state)) { console.error('Usage: node scripts/signal.mjs idle|working|offline'); process.exitCode=1; } else {
 try { const response=await fetch(`http://127.0.0.1:47831/${state}`,{method:'POST',headers:{'x-kindling-event':'1'},signal:AbortSignal.timeout(1000)}); if (!response.ok) throw new Error(`HTTP ${response.status}`); } catch(error) { console.error(`Kindling unavailable: ${error.message}`); }
}
