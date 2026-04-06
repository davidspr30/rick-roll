import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig({
	test: {
		poolOptions: {
			workers: {
				wrangler: { configPath: './wrangler.jsonc' },
				miniflare: {
					bindings: {
						DISCORD_WEBHOOK_URL: 'https://discord.example.com/test-webhook',
						STATS_KEY: 'test-key',
					},
				},
			},
		},
	},
});
