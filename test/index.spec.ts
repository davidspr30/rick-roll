import {
	env,
	createExecutionContext,
	waitOnExecutionContext,
	SELF,
} from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src";

describe("rickroll worker", () => {
	describe("GET /", () => {
		it("returns rickroll HTML (unit style)", async () => {
			const request = new Request<unknown, IncomingRequestCfProperties>(
				"http://example.com/"
			);
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			// Don't waitOnExecutionContext: logHit is fire-and-forget and tries
			// to reach an external Discord URL that won't resolve in tests.
			expect(response.status).toBe(200);
			const text = await response.text();
			expect(text).toContain("xvFZjo5PgG0");
			expect(text).toContain("autoplay=1");
		});

		it("returns rickroll HTML (integration style)", async () => {
			const response = await SELF.fetch("http://example.com/");
			expect(response.status).toBe(200);
			const text = await response.text();
			expect(text).toContain("xvFZjo5PgG0");
		});
	});

	describe("GET /stats", () => {
		it("returns 403 with no key", async () => {
			const request = new Request<unknown, IncomingRequestCfProperties>(
				"http://example.com/stats"
			);
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);
			expect(response.status).toBe(403);
		});

		it("returns 403 with wrong key", async () => {
			const request = new Request<unknown, IncomingRequestCfProperties>(
				"http://example.com/stats?key=wrong"
			);
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);
			expect(response.status).toBe(403);
		});

		it("returns stats HTML with correct key (unit style)", async () => {
			const request = new Request<unknown, IncomingRequestCfProperties>(
				"http://example.com/stats?key=test-key"
			);
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);
			expect(response.status).toBe(200);
			const text = await response.text();
			expect(text).toContain("Rickroll Tracker");
			expect(text).toContain("total victims");
		});

		it("returns stats HTML with correct key (integration style)", async () => {
			const response = await SELF.fetch("http://example.com/stats?key=test-key");
			expect(response.status).toBe(200);
			const text = await response.text();
			expect(text).toContain("Rickroll Tracker");
		});
	});

	describe("GET unknown route", () => {
		it("returns 404", async () => {
			const request = new Request<unknown, IncomingRequestCfProperties>(
				"http://example.com/unknown"
			);
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);
			expect(response.status).toBe(404);
		});
	});
});
