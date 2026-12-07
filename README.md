# NVIDIA Chat — ChatGPT-Style AI Assistant

A production-ready ChatGPT-style web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Radix UI**, powered by the **NVIDIA NIM API** (`https://integrate.api.nvidia.com/v1`).

## Features

- **ChatGPT-inspired UI/UX**: Collapsible sidebar (drawer on mobile), grouped chat history (`Today`, `Yesterday`, `Previous 7 days`, `Older`), search, inline rename, delete, and Light / Dark / System themes.
- **Live SSE Streaming**: Real-time token streaming from NVIDIA NIM `POST /chat/completions`, partial chunk handling, `[DONE]` handling, thinking indicator, smart auto-scroll with "Scroll to bottom" button, and `AbortController` cancellation ("Stop generating").
- **Dynamic Model Picker**: Fetches live models from `GET /v1/models` with search, fallback models, and **automatic vision model switching** when images are attached.
- **Rich Markdown & Math**: GitHub Flavored Markdown (tables, lists, blockquotes), KaTeX LaTeX rendering, and syntax-highlighted code blocks with language labels and one-click copy.
- **File & Image Uploads**:
  - **Images** (`PNG`, `JPG`, `WEBP`) via file picker, drag-and-drop, or clipboard paste — sent as base64 `image_url` to a vision-capable model.
  - **Documents & Code** (`PDF`, `DOCX`, `TXT`, `MD`, `CSV`, and code files) — extracted server-side via `/api/upload` with progress, size/type validation, and automatic safe truncation notices for large files.
- **Message Actions**: Copy, Regenerate, Edit & Resubmit user messages, Thumbs Up/Down feedback, and inline error bubbles with a **Retry** button.
- **Settings & Persistence**: Model, Temperature, Top-P, Max Tokens, System Prompt, and Theme persisted locally; chat history persisted in **IndexedDB** (with `localStorage` fallback).
- **Export**: Export any conversation as **Markdown (`.md`)** or **JSON (`.json`)**.
- **Security**: `NVIDIA_API_KEY` is read exclusively in server-side Next.js API routes and never exposed to the browser.

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure your NVIDIA API key**:
   Get an API key from [build.nvidia.com](https://build.nvidia.com), then copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local` and set your key:
   ```env
   NVIDIA_API_KEY=nvapi-your-actual-key-here
   ```

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Deploying to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the project in the [Vercel Dashboard](https://vercel.com/new).
3. In **Project Settings → Environment Variables**, add:
   - **Name**: `NVIDIA_API_KEY`
   - **Value**: your `nvapi-...` key
4. Deploy. All API routes (`/api/chat`, `/api/models`, `/api/upload`) run server-side on Vercel, keeping your key private.

## Project Structure

- `src/app/api/models/route.ts` — Proxies `GET /v1/models` and classifies vision models.
- `src/app/api/chat/route.ts` — Proxies `POST /v1/chat/completions` with SSE streaming, 429 retry/backoff, context trimming, and auto-vision switching.
- `src/app/api/upload/route.ts` — Server-side text extraction for PDF (`unpdf`), DOCX (`mammoth`), and text/code files.
- `src/hooks/useChatApp.ts` — Conversation state, per-chat `AbortController` isolation, and SSE stream parsing.
- `src/lib/storage.ts` — IndexedDB persistence with `localStorage` fallback.
- `src/components/` — `ChatApp`, `Sidebar`, `ModelPicker`, `ChatMessageItem`, `MarkdownRenderer`, `Composer`, and `SettingsModal`.
