# The Apricot Line

A phone call to June, a fictional keeper of two family keepsakes. Ask about the jam that wouldn't set. Interrupt to ask about her train ticket. Ask where the answer came from.

[Listen to the captioned audio preview](https://legrege.github.io/the-apricot-line/). Pick a story, switch to another and ask for its source. The preview plays the same clips as the phone line. Speech recognition and semantic matching run during phone calls only.

## Run the phone line

Use Node.js 22 or newer and a persistent host with HTTPS and WebSocket upgrade support. Install the project with `npm ci`. Set `PUBLIC_ORIGIN` to the external HTTPS base URL without a trailing slash and `TWILIO_AUTH_TOKEN` to the account's primary token in the hosting environment. If the base URL includes a path prefix, strip it in the reverse proxy for both HTTP and WebSocket traffic. Set `PORT` to the internal listening port (default 8080).

Run `npm start`. On first startup the application downloads the quantized **all-MiniLM-L6-v2** encoder and embeds the archive's example questions. Allow outbound HTTPS to Hugging Face and persist `MODEL_CACHE` (default `.cache`). The readiness endpoint is `GET /health`. Configure a dedicated voice-enabled Twilio number to send incoming calls by HTTP POST to `PUBLIC_ORIGIN/voice`. Enable ConversationRelay in that account and complete its onboarding. Route `/voice`, `/audio/*.wav` and WebSocket upgrades for `/relay` to the same service. Set `HOST=127.0.0.1` when the proxy runs on the same host.

The demo requests that Twilio end each session after five minutes. This limits the length of one conversation. Set account usage alerts separately to track total spending.

The competition performance uses the included fictional WAV files. June's lines were rendered with the neutral Chatterbox Multilingual voice. Each file corresponds to one passage key in `archive.mjs` and is served to Twilio from a public URL. Set `DEMO_SYNTHETIC_AUDIO_DIR=stock` to use Twilio's stock voice, or point the variable at another complete directory of cleared demonstration audio. [Chatterbox model card](https://huggingface.co/ResembleAI/chatterbox)

## What to try

1. Ask “How did your jam turn out?” Listen for the failed batch.
2. Switch keepsakes while June is speaking. Say “Open the blue ticket.”
3. Ask “What did you write on the ticket?” Then ask “Where did that story come from?”
4. Ask about June's wedding. The archive has no passage for it.
5. Press 1 for the jar, 2 for the ticket, 0 for the source, or # to end the call.

## How it works

Twilio transcribes a caller's speech and sends completed turns to a signed WebSocket. A local sentence encoder scores each turn against examples of story topics, follow-ups, source requests and other conversational intents. A minimum score and a margin over the runner-up allow the archive to decline ambiguous questions. Only a selected, authored passage is spoken. Each connection keeps its own last passage. Twilio can interrupt playback and the server discards stale inference results.

The application requests no call recording and does not persist caller numbers, transcripts or session history. Twilio and its providers process calls under the account's service settings. The downloadable encoder and npm packages have their own licenses. [Encoder model card](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) · [ConversationRelay](https://www.twilio.com/docs/voice/twiml/connect/conversationrelay)

Run `npm test` for the local transport and archive tests. Run `node test-model.mjs` to check the downloaded encoder with held-out questions. Both checks are local. A telephone acceptance test requires calling the configured number.
