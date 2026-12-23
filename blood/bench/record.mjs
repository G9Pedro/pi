// Writes the streams `decode` reads. Sizes follow long agent turns; the text is made up.
import { mkdirSync, writeFileSync } from "node:fs";

const WORDS = "the parser reads each block and keeps its place so a reader can resume later without losing any text".split(" ");
let seed = 7;
const next = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const piece = () => Array.from({ length: 1 + next(4) }, () => ` ${WORDS[next(WORDS.length)]}`).join("") + (next(12) === 0 ? ".\n" : "");
const frame = (data) => `event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`;

function reply(blocks, stop) {
	const usage = { input_tokens: 5000, output_tokens: 0, cache_read_input_tokens: 90000, cache_creation_input_tokens: 800 };
	const out = [frame({ type: "message_start", message: { id: "msg_bench", model: "claude-haiku-4-5", usage } })];
	blocks.forEach(({ block, deltas }, index) => {
		out.push(frame({ type: "content_block_start", index, content_block: block }));
		for (const delta of deltas) out.push(frame({ type: "content_block_delta", index, delta }));
		out.push(frame({ type: "content_block_stop", index }));
	});
	out.push(frame({ type: "message_delta", delta: { stop_reason: stop }, usage: { ...usage, output_tokens: 20000 } }));
	out.push(frame({ type: "message_stop" }));
	return out.join("");
}

const prose = (n, type, field) => Array.from({ length: n }, () => ({ type, [field]: piece() }));
const cut = (text) => {
	const out = [];
	for (let at = 0; at < text.length; ) {
		const size = 4 + next(24);
		out.push({ type: "input_json_delta", partial_json: text.slice(at, at + size) });
		at += size;
	}
	return out;
};
const write = (i, lines) => ({
	block: { type: "tool_use", id: `toolu_${i}`, name: "write", input: {} },
	deltas: cut(JSON.stringify({ path: `src/file_${i}.ts`, content: Array.from({ length: lines }, () => `\t${piece().trim()}`).join("\n") })),
});

mkdirSync(new URL("data/", import.meta.url), { recursive: true });
const save = (name, text) => writeFileSync(new URL(`data/${name}.sse`, import.meta.url), text);
save("prose", reply([
	{ block: { type: "thinking", thinking: "", signature: "" }, deltas: prose(4000, "thinking_delta", "thinking") },
	{ block: { type: "text", text: "" }, deltas: prose(12000, "text_delta", "text") },
], "end_turn"));
save("tools", reply([0, 1, 2, 3].map((i) => write(i, 600)), "tool_use"));
