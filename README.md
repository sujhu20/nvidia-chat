# NVIDIA Chat — AI Workspace

A production-ready, ChatGPT-surpassing AI workspace powered by **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Radix UI**, **Framer Motion**, and the **NVIDIA NIM API**.

## Features

### Smarter Answers
- **Web Search Mode**: Searches the web (`TAVILY_API_KEY`, `BRAVE_SEARCH_API_KEY`, `SERPAPI_API_KEY`, or zero-key DuckDuckGo/Wikipedia fallback) and renders numbered source citations with favicons.
- **Deep Research Mode**: Decomposes complex questions into sub-queries, reads source pages, streams a live progress timeline, and writes a cited multi-section report.
- **Reasoning Mode**: Uses reasoning-capable NVIDIA models (`Nemotron 3.5 Lightning`, `DeepSeek-R1`) with a collapsible **"Thinking..."** panel.
- **Chat with Documents (RAG)**: Chunks & embeds uploaded documents via NVIDIA embeddings (`/api/embed`), stores vectors in IndexedDB, and retrieves top-k excerpts with section citations.
- **Persistent Memory**: Save facts (`"remember ..."` or in Settings → Memory), toggle memory on/off, and edit/delete facts anytime.
- **Projects & Custom Personas**: Organize chats inside Project folders with custom instructions; switch between built-in personas (**Coder**, **Teacher**, **Researcher**, **Writer**, **Translator**) or create your own.

### Rich Inputs & Creation Tools
- **Multi-format Uploads (15 MB limit)**: Images (`PNG`/`JPG`/`WEBP`), Video (`MP4`/`WEBM`/`MOV` — extracts keyframes for Vision models), `PDF`, `DOCX`, `XLSX`/`XLS`, `PPTX`, `ZIP` (file tree + code), `TXT`/`MD`/`CSV`, and source code files.
- **URL & YouTube Summarizer**: Paste any webpage or YouTube link to fetch its text or caption transcript.
- **Voice Input & Read-Aloud**: Browser speech-to-text mic button and text-to-speech playback with adjustable speed (`0.75x–2.0x`).
- **Canvas / Artifacts**: Split-pane code & document editor with version history and live sandboxed `iframe` HTML/SVG/React preview.
- **Python Code Interpreter**: Lazy-loaded **Pyodide** Python sandbox in the browser with auto-mounted `/data/` chat files and Matplotlib PNG chart downloads.
- **Image Generation & Mermaid Diagrams**: Inline NVIDIA NIM image generation (`/api/image`) and DOMPurify-sanitized **Mermaid** diagrams.
- **Exports & Sharing**: Export to **PDF**, **Word (.docx)**, **Markdown (.md)**, **JSON (.json)**, or copy a **Shareable Read-Only Link**.

### Power-User & UI/UX
- **Compare Mode**: Send one prompt to 2–3 models side by side.
- **Branching**: Regenerate responses while keeping all versions (`< 1/2 >`).
- **Command Palette (`Cmd/Ctrl + K`)**, **Pinned Chats**, **Prompt Library**, and **Usage Dashboard** (per-message tokens & latency).
- **Multi-Key Fallback**: Configure `NVIDIA_API_KEYS` for automatic failover on `429` rate limits.
- **Themes & i18n**: Light, Dark, **AMOLED Black**, System, 3 accent colors (`NVIDIA`, `Ocean`, `Violet`), adjustable font size & chat width, and **English / हिन्दी / ਪੰਜਾਬੀ** UI.
- **PWA**: Installable on phone & desktop with offline access to chat history (`IndexedDB`).

## Setup Steps

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Set `NVIDIA_API_KEY` in `.env.local`.
3. **Run locally**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NVIDIA_API_KEY` | **Yes** | Primary NVIDIA NIM API key (`build.nvidia.com`) |
| `NVIDIA_API_KEYS` | No | Comma-separated backup NVIDIA keys for 429 fallback |
| `TAVILY_API_KEY` | No | Higher-quality Web Search & Deep Research (falls back to DuckDuckGo/Wikipedia if unset) |
| `BRAVE_SEARCH_API_KEY` | No | Alternative Web Search provider |
| `SERPAPI_API_KEY` | No | Alternative Web Search provider |

> **Note**: Image generation (`/api/image`) requires an NVIDIA key/tier with `flux.1-schnell` or `stable-diffusion-xl` enabled on `ai.api.nvidia.com`.

## Deploying to Vercel

1. Push to GitHub (`.env.local` is git-ignored).
2. Import into [Vercel](https://vercel.com/new) and add `NVIDIA_API_KEY` (and any optional keys) in **Project Settings → Environment Variables**.
3. Deploy — all API routes run server-side and never expose keys to the browser.
