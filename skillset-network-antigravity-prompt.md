# Project: "Loki's Skillset" — Interactive Skill Network

## 1. Objective

Build a single-user personal web application for recording skills I study and revisiting them for revision. The application is one large, interactive, pannable and zoomable network in which every skill or skill group is a card (node) connected to its parent by a curved line. The network starts with exactly one card, the root, labelled **"Loki's Skillset"**, and I grow it manually.

Scope exclusion: do NOT make or invent any visual design decisions (color theme, fonts, typography, iconography, branding, animation style). Use Tailwind only for structural layout and spacing so the app is functional. Keep all visual tokens centralized in one theme file so I can restyle later.

## 2. Tech Stack

- **Frontend:** Next.js (App Router) + React + TypeScript + Tailwind CSS
- **Graph engine:** React Flow (`@xyflow/react`) for the canvas, custom node components, and bezier edges
- **Layout helper:** `d3-hierarchy` (tree layout) for initial placement of new nodes
- **Backend:** Node.js + Express (TypeScript), REST API, in its own `/server` directory
- **Database:** MongoDB with Mongoose
- **Embeddings and LLM:** provider-agnostic service layer configured by environment variables (see Section 8)
- **Monorepo layout:** `/client` (Next.js) and `/server` (Express), each with its own `package.json`, plus a root README with run instructions

## 3. Data Model (MongoDB)

`Node` collection:

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `label` | string | required, trimmed, 1–80 chars |
| `type` | enum: `root` \| `network` \| `skill` | exactly one `root` document ever exists |
| `parentId` | ObjectId \| null | null only for root |
| `imageUrl` | string | path to uploaded image or external URL |
| `notes` | string | optional free text for revision |
| `position` | `{x: number, y: number}` | persisted canvas position |
| `collapsed` | boolean | default false; only meaningful for nodes with children |
| `embedding` | number[] | vector of label + path context + notes |
| `createdAt`, `updatedAt` | Date | timestamps |

Indexes: `parentId`; text/prefix index on `label` (lowercased copy `labelLower` with a regular index for prefix queries); vector index on `embedding` when running on MongoDB Atlas.

Seeding: on first server start (or first `GET /api/nodes` with an empty collection), automatically create the root node with label "Loki's Skillset", type `root`, and `position {x:0,y:0}`.

## 4. API (Express)

All routes under `/api`, JSON in/out, validated with `zod`, centralized error handler.

- `GET /api/nodes` — return all nodes (without `embedding`) in one response
- `POST /api/nodes` — body: `label`, `type` (`network` | `skill`), `parentId`, `imageUrl?`, `notes?`; computes initial position, generates the embedding, returns the new node
- `PATCH /api/nodes/:id` — update `label`, `imageUrl`, `notes`, `collapsed`, `position`; re-embed only when label or notes change
- `PATCH /api/nodes/positions` — batch update of positions (used after drag, debounced from the client)
- `DELETE /api/nodes/:id` — cascading delete of the node and its entire subtree; the root cannot be deleted (return 400)
- `POST /api/upload` — multipart image upload (multer), accept png/jpg/webp/svg up to 2 MB, store in `/server/uploads`, serve statically, return the URL
- `GET /api/search/suggest?q=` — typeahead (Section 8, Tier 1 and 2)
- `POST /api/search/ai` — body `{ query }`, AI related-skill search (Section 8, Tier 3)

## 5. Canvas Behavior

- Full-viewport React Flow canvas with pan, scroll-zoom, drag-to-move nodes, fit-view on load, and a minimap and zoom controls.
- Custom node component renders: the image and the label. Network-type nodes additionally show a collapse/expand toggle and a child count when they have children.
- **Edges:** plain dynamic bezier curves (`default` bezier edge type) from parent to child. Edges must follow nodes live while dragging. No arrows, no labels.
- **Initial state:** only the root card is visible, centered.
- **Placement of new nodes:** compute a sensible position relative to the parent using a tree layout so siblings do not overlap. Once I drag a node, my position is saved and never overwritten by the auto layout.
- **Collapse/expand:** collapsing a node hides its whole subtree and the edges to it; state persists.
- **Persistence:** every change is persisted through the API. Use optimistic updates in the client store (Zustand) and roll back on failure with an error toast.
- Handle large graphs well: enable React Flow `onlyRenderVisibleElements` and memoize the node component.

## 6. Right-Click Context Menu

Right-clicking any card opens a popup menu anchored at the card, suppressing the browser's native menu. It closes on outside click, Escape, pan, or zoom.

Options by node type:

- **Root:** Add a subnetwork, Add a sub skill, Edit
- **Network:** Add a subnetwork, Add a sub skill, Edit, Delete network
- **Skill:** Add a sub skill, Edit, Delete skill

Behavior:

- **Add a subnetwork** — opens a small modal with: label (required), image (upload or paste a URL), notes (optional). On submit, creates a `network` node as a child of the right-clicked card.
- **Add a sub skill** — same modal, creates a `skill` node as a child of the right-clicked card.
- **Edit** — same modal prefilled, allows changing label, image, and notes.
- **Delete** — confirmation dialog stating the node's name and the total number of nodes that will be removed (itself plus all descendants). Cascading delete on confirm. The root has no delete option.
- Right-clicking empty canvas opens no menu.
- The menu must be keyboard accessible (arrow keys, Enter, Escape).

Image handling: if no image is provided, store an empty `imageUrl` and render a neutral placeholder slot so card dimensions stay consistent.

## 7. Details for Revision

Clicking a card (left click) selects it and opens a side panel showing its label, image, full path (breadcrumb from the root), notes, and its direct children. Notes are editable inline in this panel and auto-save with debounce. This is the revision view; keep it minimal.

## 8. Search

A search icon in a fixed corner opens a search input with a dropdown of results. Selecting any result must: expand all collapsed ancestors, pan and zoom the canvas to the node, select it, and apply a temporary highlighted state (a CSS class only; styling to be defined later).

Implement the search as three tiers, because they solve different problems:

**Tier 1 — Typeahead (1–2 characters).** Prefix match on `labelLower` plus a lightweight fuzzy match. Debounce 120 ms. Results appear instantly.
Technical note, do not skip: embedding models produce meaningless vectors for one or two characters, so vector search must NOT be used for queries shorter than 3 characters. Short queries use Tier 1 only.

**Tier 2 — Vector search (3+ characters).** Embed the query, search the `embedding` field by cosine similarity, merge with Tier 1 matches, de-duplicate, and rank (exact/prefix matches first, then by similarity score). Return the top 8 with the node path shown for each result.

**Tier 3 — AI search.** Triggered by pressing Enter or an "AI search" toggle in the search panel. Flow:
1. Send the query to an LLM with a strict JSON-only prompt: return up to 8 related skill terms and synonyms for the query.
2. Embed each term, run vector search for each, merge and re-rank by best score, keep only results above a similarity threshold.
3. Return the list of matching nodes, each with a one-line reason produced from the LLM terms ("matched via: <term>").
4. If nothing in my network is relevant, return an empty list with a clear "no related skills found" state. Never fabricate nodes.

**Vector store abstraction:** define a `VectorStore` interface with two implementations: (a) MongoDB Atlas `$vectorSearch` when `ATLAS_VECTOR_INDEX` is configured; (b) in-process cosine similarity over all embeddings loaded from MongoDB (acceptable at personal scale) as the default for a local MongoDB. Switching is by environment variable only.

**Embedding text:** `"<ancestor path joined by ' > '> > <label>. <notes>"` so that a skill's meaning includes its category context.

**Provider layer (env-driven):** `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL`, `LLM_PROVIDER`, `LLM_MODEL`, `PROVIDER_API_KEY`. Implement one provider fully (choose Gemini or OpenAI) behind an interface so another can be added later. Handle provider failures gracefully: typeahead keeps working, and semantic and AI search show an inline error state.

Include a script `npm run reindex` in `/server` that regenerates embeddings for all nodes.

## 9. Environment and Config

`/server/.env.example`: `MONGODB_URI`, `PORT`, `CLIENT_ORIGIN`, provider variables above, `ATLAS_VECTOR_INDEX` (optional).
`/client/.env.example`: `NEXT_PUBLIC_API_URL`.
Configure CORS to the client origin. No authentication (single-user personal tool), but structure the Express app so an auth middleware can be added later.

## 10. Quality Requirements

- TypeScript strict mode, no `any` in API types; share node types between client and server through a small shared types file.
- Loading, empty, and error states for every network call.
- Guard against: empty labels, duplicate sibling labels (reject with a clear message), invalid parent IDs, deleting the root, oversized or invalid image uploads, and orphaned nodes.
- Deleting a subtree must also remove its uploaded image files if no other node references them.
- README with setup steps, env variables, how to run both apps, and how to create the Atlas vector index (index definition JSON included).

## 11. Build Order

1. Scaffold `/client` and `/server`, Mongoose model, seed root, `GET /api/nodes`
2. React Flow canvas with the root card, custom node, bezier edges
3. Context menu, add/edit modal, image upload, create and delete flows with cascade
4. Position persistence, collapse/expand, tree layout for new nodes
5. Side panel with notes and breadcrumb
6. Embedding service, Tier 1 and Tier 2 search, dropdown UI with jump-to-node
7. AI search (Tier 3), `reindex` script, error handling pass
8. README and final verification of the acceptance checklist

## 12. Acceptance Checklist

- A fresh database shows only the card "Loki's Skillset".
- Right-clicking any card shows the correct options for its type; the root has no delete.
- I can build a multi-level network of subnetworks and skills, each with a label and an image, joined by live-following curved lines.
- Dragging, collapsing, and reloading preserves exactly what I left.
- Deleting a network removes its whole subtree after confirmation.
- Typing one or two letters returns prefix matches instantly; typing three or more adds semantic matches; an AI search for a related word returns related skills from my network, and selecting any result navigates the canvas to it.
- No visual design choices were imposed beyond structural layout.
