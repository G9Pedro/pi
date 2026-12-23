# Pi in Blood

A port of Pi from TypeScript to [Blood](https://blood-lang.org). It is unfinished: the TypeScript under
`packages/` stays the reference until each part here has caught up. Pi is MIT licensed, see `../LICENSE`.

Blood is pre-alpha, and its TLS and crypto are unaudited. Don't send keys you care about through this port.

| Package | Mirrors | State |
|---|---|---|
| `ai` | `packages/ai` | shared request layer and the Anthropic adapter |
| `bench` | | decoder benchmark against the TypeScript original |

## How it is built

- Decoders and request builders are pure. The network is the `http.Client` service, time is `Clock`, waiting
  between attempts is `pi.ai.Pause`. Only `main` and tests `provide` layers.
- An adapter is a sub-namespace such as `pi.ai.anthropic`, with `Options`, `stream` and `stream_simple`.
  `ai/anthropic/stream.blood` is the one to copy. `ai/stream.blood` picks the adapter from `model.api`.
- One `Draft` owns the reply being built. Events carry an index and their own delta. There is no error event:
  a failed or cancelled request returns the message with `stop_reason` and `error_message` set.
- Tool arguments stay text while they stream, and are parsed once when the call closes.
- `ai/testing` answers requests from a script, so no test touches the network.

## Working on it

    blood pkg lock          # after changing a manifest
    blood test ai/anthropic
    blood check && blood lint

Runs that share a `.blood` store cancel each other. Use one checkout per parallel run.

Left out on purpose: Claude subscription tokens (`sk-ant-oat`), which the original sends while naming itself
Claude Code. They fail with a message that asks for an API key.
