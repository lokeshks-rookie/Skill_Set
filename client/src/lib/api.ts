import type {
  SkillNode,
  CreateNodeRequest,
  UpdateNodeRequest,
  BatchPositionUpdate,
  ApiResponse,
  SuggestApiResponse,
  SearchResult,
  UploadResponse,
} from '@skillset/shared';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api';

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    let errorMessage = `Request failed: ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string; details?: string };
      if (body.error) errorMessage = body.error;
      if (body.details) errorMessage += `: ${body.details}`;
    } catch {
      // ignore parse error
    }
    throw new Error(errorMessage);
  }

  return res.json() as Promise<T>;
}

export async function fetchNodes(): Promise<SkillNode[]> {
  const response = await request<ApiResponse<SkillNode[]>>('/nodes');
  return response.data;
}

export async function createNode(data: CreateNodeRequest): Promise<SkillNode> {
  const response = await request<ApiResponse<SkillNode>>('/nodes', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return response.data;
}

export async function updateNode(
  id: string,
  data: UpdateNodeRequest,
): Promise<SkillNode> {
  const response = await request<ApiResponse<SkillNode>>(`/nodes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
  return response.data;
}

export async function batchUpdatePositions(
  data: BatchPositionUpdate,
): Promise<void> {
  await request<ApiResponse<null>>('/nodes/positions', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deleteNode(id: string): Promise<void> {
  await request<ApiResponse<{ deletedCount: number }>>(`/nodes/${id}`, {
    method: 'DELETE',
  });
}

export async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);

  const url = `${BASE_URL}/upload`;
  const res = await fetch(url, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    let errorMessage = 'Upload failed';
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) errorMessage = body.error;
    } catch {
      // ignore
    }
    throw new Error(errorMessage);
  }

  const response = (await res.json()) as ApiResponse<UploadResponse>;
  return response.data.url;
}

export async function searchSuggest(
  query: string,
): Promise<{ results: SearchResult[]; semanticError?: string }> {
  const response = await request<SuggestApiResponse>(
    `/search/suggest?q=${encodeURIComponent(query)}`,
  );
  return {
    results: response.data,
    semanticError: response.semanticError,
  };
}

export async function searchAi(query: string): Promise<SearchResult[]> {
  const response = await request<ApiResponse<SearchResult[]>>('/search/ai', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
  return response.data;
}
