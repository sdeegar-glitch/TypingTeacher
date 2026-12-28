// One more pass over whatever did not come out of a generation batch, so a
// section still gets its easy, medium and hard test after a flaky source, a
// duplicate or a quality-gate rejection.
export async function retryMissing(results, run, pause = async () => {}) {
  const final = [];
  for (const result of results) {
    if (result.status === 'success') { final.push(result); continue; }
    await pause();
    try {
      final.push({ ...result, error: undefined, ...(await run(result.slot, result.difficulty)) });
    } catch (err) {
      final.push({ ...result, status: 'failed', error: err.message });
    }
  }
  return final;
}

export function shortfallMessage(results) {
  const missing = results.filter(r => r.status !== 'success');
  if (!missing.length) return null;
  const lines = missing.map(r => `• ${r.slot} (${r.difficulty}): ${r.error || r.status}`.slice(0, 200));
  return `⚠️ Test generation came up short: ${results.length - missing.length}/${results.length} published after a retry.\n${lines.join('\n')}`;
}
