// ─── Node Types ───────────────────────────────────────────────────────────────

export type NodeType = 'root' | 'network' | 'skill';

export interface Position {
  x: number;
  y: number;
}

export interface SkillNode {
  _id: string;
  label: string;
  type: NodeType;
  parentId: string | null;
  imageUrl: string;
  notes: string;
  position: Position;
  collapsed: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── API Request Types ────────────────────────────────────────────────────────

export interface CreateNodeRequest {
  label: string;
  type: 'network' | 'skill';
  parentId: string;
  imageUrl?: string;
  notes?: string;
}

export interface UpdateNodeRequest {
  label?: string;
  imageUrl?: string;
  notes?: string;
  collapsed?: boolean;
  position?: Position;
}

export interface BatchPositionUpdate {
  positions: Array<{
    id: string;
    position: Position;
  }>;
}

// ─── API Response Types ───────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface SuggestApiResponse extends ApiResponse<SearchResult[]> {
  semanticError?: string;
}

export interface ApiError {
  success: false;
  error: string;
  details?: string;
}

// ─── Search Types ─────────────────────────────────────────────────────────────

export interface SearchResult {
  node: SkillNode;
  path: string[];
  score: number;
  matchType: 'prefix' | 'fuzzy' | 'semantic' | 'ai';
  matchedVia?: string;
}

export interface AiSearchRequest {
  query: string;
}

export interface SuggestRequest {
  q: string;
}

// ─── Upload Response ──────────────────────────────────────────────────────────

export interface UploadResponse {
  url: string;
}

// ─── Delete Info ──────────────────────────────────────────────────────────────

export interface DeleteInfo {
  nodeId: string;
  label: string;
  descendantCount: number;
}
