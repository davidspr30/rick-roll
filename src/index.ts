interface Env {
	HITS: KVNamespace;
	DISCORD_WEBHOOK_URL: string;
	STATS_KEY: string;
}

function parseDevice(ua: string): string {
	if (/iPhone/.test(ua)) return 'iPhone';
	if (/iPad/.test(ua)) return 'iPad';
	if (/Android/.test(ua)) return 'Android';
	if (/Macintosh|Mac OS X/.test(ua)) return 'Mac';
	if (/Windows/.test(ua)) return 'Windows';
	if (/Linux/.test(ua)) return 'Linux';
	return 'Unknown';
}

function formatTimestamp(ts: string): string {
	const d = new Date(ts);
	return d.toLocaleString('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		hour12: true,
		timeZone: 'UTC',
	});
}

function randomChars(n: number): string {
	const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
	let result = '';
	for (let i = 0; i < n; i++) {
		result += chars[Math.floor(Math.random() * chars.length)];
	}
	return result;
}

async function logHit(env: Env, device: string, timestamp: string): Promise<void> {
	const key = `hit:${timestamp}:${randomChars(4)}`;
	await env.HITS.put(key, JSON.stringify({ timestamp, device }));

	const raw = await env.HITS.get('meta:totalHits');
	const total = raw ? parseInt(raw, 10) + 1 : 1;
	await env.HITS.put('meta:totalHits', String(total));

	const humanTime = formatTimestamp(timestamp);
	await fetch(env.DISCORD_WEBHOOK_URL, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			content: `🎣 Someone got rickrolled!\n📱 Device: ${device}\n🕐 Time: ${humanTime}\n🏆 Total victims: ${total}`,
		}),
	});
}

function rickrollPage(): string {
	const videoId = 'xvFZjo5PgG0';
	return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Loading...</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #000; }
  iframe { position: fixed; top: 0; left: 0; width: 100%; height: 100%; border: none; }
</style>
</head>
<body>
<iframe
  id="player"
  src="https://www.youtube.com/embed/${videoId}?autoplay=1&controls=0&modestbranding=1&loop=1&playlist=${videoId}"
  allow="autoplay; fullscreen"
  allowfullscreen
></iframe>
<script>
  setTimeout(function() {
    var iframe = document.getElementById('player');
    try {
      if (!iframe.contentDocument || iframe.contentDocument.URL === 'about:blank') {
        window.location.href = 'https://www.youtube.com/watch?v=${videoId}';
      }
    } catch(e) {
      window.location.href = 'https://www.youtube.com/watch?v=${videoId}';
    }
  }, 3000);
</script>
</body>
</html>`;
}

async function statsPage(env: Env): Promise<string> {
	const totalRaw = await env.HITS.get('meta:totalHits');
	const total = totalRaw ? parseInt(totalRaw, 10) : 0;

	const listed = await env.HITS.list({ prefix: 'hit:', limit: 1000 });
	const keys = listed.keys
		.map((k) => k.name)
		.sort()
		.reverse()
		.slice(0, 50);

	const hits = await Promise.all(
		keys.map(async (k) => {
			const val = await env.HITS.get(k);
			return val ? (JSON.parse(val) as { timestamp: string; device: string }) : null;
		})
	);
	const validHits = hits.filter(Boolean) as { timestamp: string; device: string }[];

	const rows = validHits
		.map(
			(h) => `<tr><td>${formatTimestamp(h.timestamp)}</td><td>${escapeHtml(h.device)}</td></tr>`
		)
		.join('\n');

	return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rickroll Tracker</title>
<style>
  body { background: #1a1a2e; color: #e0e0e0; font-family: system-ui, sans-serif; padding: 20px; max-width: 700px; margin: 0 auto; }
  h1 { font-size: 1.8em; margin-bottom: 8px; }
  .total { font-size: 3em; font-weight: bold; color: #e94560; margin: 16px 0; }
  .label { color: #aaa; font-size: 0.9em; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; padding: 8px 12px; background: #16213e; color: #a0a0c0; font-size: 0.85em; text-transform: uppercase; letter-spacing: 0.05em; }
  td { padding: 10px 12px; border-bottom: 1px solid #2a2a4a; font-size: 0.95em; }
  tr:last-child td { border-bottom: none; }
  @media (max-width: 480px) { body { padding: 12px; } .total { font-size: 2.2em; } td, th { padding: 8px; } }
</style>
</head>
<body>
<h1>🎣 Rickroll Tracker</h1>
<div class="total">${total}</div>
<div class="label">total victims</div>
<table>
<thead><tr><th>Time (UTC)</th><th>Device</th></tr></thead>
<tbody>
${rows || '<tr><td colspan="2" style="color:#888">No hits yet</td></tr>'}
</tbody>
</table>
</body>
</html>`;
}

function escapeHtml(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === '/') {
			const ua = request.headers.get('User-Agent') || '';
			const device = parseDevice(ua);
			const timestamp = new Date().toISOString();

			ctx.waitUntil(logHit(env, device, timestamp).catch(() => {}));

			return new Response(rickrollPage(), {
				headers: { 'Content-Type': 'text/html;charset=UTF-8' },
			});
		}

		if (url.pathname === '/stats') {
			const key = url.searchParams.get('key');
			if (!key || key !== env.STATS_KEY) {
				return new Response('Nope.', { status: 403 });
			}
			const html = await statsPage(env);
			return new Response(html, {
				headers: { 'Content-Type': 'text/html;charset=UTF-8' },
			});
		}

		return new Response('Nothing here.', { status: 404 });
	},
} satisfies ExportedHandler<Env>;
