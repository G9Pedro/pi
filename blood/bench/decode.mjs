// Decodes a recorded Anthropic stream through the TypeScript packages, as `decode.blood` does.
import { readFileSync } from "node:fs";

// The checkout whose built packages to measure. This one, unless PI_TS names another.
const root = process.env.PI_TS ?? new URL("../..", import.meta.url).pathname;
const { stream } = await import(`${root}/packages/ai/dist/api/anthropic-messages.js`);

const CHUNK = 16384;
const [file, rounds] = process.argv.slice(2);
const body = readFileSync(file);
const model = {
	id: "claude-haiku-4-5",
	name: "Claude Haiku 4.5",
	api: "anthropic-messages",
	provider: "anthropic",
	baseUrl: "https://api.anthropic.com",
	reasoning: false,
	input: ["text"],
	cost: { input: 1, output: 5, cacheRead: 0.1, cacheWrite: 1.25 },
	contextWindow: 200000,
	maxTokens: 64000,
};

function response() {
	let at = 0;
	const chunks = new ReadableStream({
		pull(controller) {
			if (at >= body.length) return controller.close();
			controller.enqueue(body.subarray(at, at + CHUNK));
			at += CHUNK;
		},
	});
	return new Response(chunks, { status: 200, headers: { "content-type": "text/event-stream" } });
}

async function decode() {
	const client = { beta: { messages: { create: () => ({ asResponse: async () => response() }) } } };
	const context = { messages: [{ role: "user", content: "Hello", timestamp: 1 }] };
	const events = stream(model, context, { client });
	let count = 0;
	for await (const event of events) if (event.type !== "start" && event.type !== "done") count++;
	const message = await events.result();
	if (message.stopReason === "error") throw new Error(message.errorMessage);
	return [count, Buffer.byteLength(JSON.stringify(message.content))];
}

let best = Number.POSITIVE_INFINITY;
let sum;
for (let i = 0; i < Number(rounds); i++) {
	const start = process.hrtime.bigint();
	sum = await decode();
	best = Math.min(best, Number(process.hrtime.bigint() - start));
}
console.log(`${sum.join(" ")}\n${best}`);
