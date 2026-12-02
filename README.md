# Loki's Skillset — Interactive Skill Network

A single-user personal web application for recording skills, organizing them into nested skill networks, and revisiting notes on a pannable, zoomable React Flow canvas with three-tier search (prefix/fuzzy typeahead, vector semantic search, and AI concept expansion).

## Monorepo Structure

```text
Skill_Set/
├── client/          # Next.js (App Router) + React Flow + Tailwind CSS v4 + Zustand
├── server/          # Express + TypeScript + Mongoose + d3-hierarchy + Cloudinary/Multer
├── shared/          # Shared TypeScript types (@skillset/shared)
├── package.json     # Workspace root scripts
└── pnpm-workspace.yaml
```

## Prerequisites

- **Node.js** `>= 18.0.0`
- **pnpm** (`corepack enable` or `npm install -g pnpm`)
- **MongoDB** (local MongoDB instance or MongoDB Atlas cluster)
- **Cloudinary** account (optional — falls back to `/server/uploads` if omitted)
- **Gemini** or **OpenAI** API key for embeddings and AI search (optional for basic graph editing; required for Tier 2 semantic search and Tier 3 AI search)

## Setup

1. **Install dependencies** from the repository root:

```bash
pnpm install
```

2. **Configure environment variables**:

Fill in `server/.env` (created from `server/.env.example`):

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB connection string (e.g. `mongodb+srv://...` or `mongodb://localhost:27017/skillset`) |
| `PORT` | No | Express port (defaults to `5000`) |
| `CLIENT_ORIGIN` | No | Allowed CORS origin (defaults to `http://localhost:3000`) |
| `EMBEDDING_PROVIDER` | No | `gemini` (default) or `openai` |
| `EMBEDDING_MODEL` | No | e.g. `text-embedding-004` (Gemini) or `text-embedding-3-small` (OpenAI) |
| `LLM_PROVIDER` | No | `gemini` (default) or `openai` |
| `LLM_MODEL` | No | e.g. `gemini-2.0-flash` (Gemini) or `gpt-4o-mini` (OpenAI) |
| `PROVIDER_API_KEY` | For AI/Semantic | API key for the configured embedding and LLM provider |
| `ATLAS_VECTOR_INDEX` | No | Name of your MongoDB Atlas Vector Search index; leave blank for local in-process cosine similarity |
| `CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary cloud name for image uploads |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret |

`client/.env.local` (created from `client/.env.example`):

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | Backend API base URL (defaults to `http://localhost:5000/api`) |

## Running the App

Start both the Express API and Next.js client in parallel from the root:

```bash
pnpm dev
```

Or run them individually:

```bash
pnpm dev:server
pnpm dev:client
```

- **Frontend:** `http://localhost:3000`
- **Backend API:** `http://localhost:5000/api`
- **Health Check:** `http://localhost:5000/api/health`

### Production Build

```bash
pnpm build
```

### Reindexing Embeddings

If you switch embedding models or configure `PROVIDER_API_KEY` after creating nodes, regenerate all node embeddings with:

```bash
pnpm --filter server reindex
```

## MongoDB Atlas Vector Search Index (Optional)

When `ATLAS_VECTOR_INDEX` is unset, the server computes cosine similarity in-process over stored embeddings. To switch to MongoDB Atlas `$vectorSearch`, create a Vector Search index on the `nodes` collection in Atlas with the name matching `ATLAS_VECTOR_INDEX` (e.g., `skill_vector_index`):

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    }
  ]
}
```

> Note: Set `numDimensions` to match your embedding model (`768` for Gemini `text-embedding-004`, `1536` for OpenAI `text-embedding-3-small`).
