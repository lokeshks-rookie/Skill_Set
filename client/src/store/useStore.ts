'use client';

import { create } from 'zustand';
import type { SkillNode, Position } from '@skillset/shared';
import * as api from '@/lib/api';
import { debounce } from '@/lib/utils';

// ─── Toast ────────────────────────────────────────────────────────────────────

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

// ─── Modal ────────────────────────────────────────────────────────────────────

export interface ModalState {
  mode: 'add-network' | 'add-skill' | 'edit';
  parentId?: string;
  nodeId?: string;
}

// ─── Context Menu ─────────────────────────────────────────────────────────────

export interface AnchorRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ContextMenuState {
  nodeId: string;
  anchorRect: AnchorRect;
}

// ─── Delete Dialog ────────────────────────────────────────────────────────────

export interface DeleteDialogState {
  nodeId: string;
  label: string;
  descendantCount: number;
}

// ─── Store State ──────────────────────────────────────────────────────────────

interface StoreState {
  nodes: SkillNode[];
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  highlightedNodeId: string | null;
  contextMenu: ContextMenuState | null;
  sidePanel: { nodeId: string; focusNotes?: boolean } | null;
  modal: ModalState | null;
  deleteDialog: DeleteDialogState | null;
  searchOpen: boolean;
  minimapVisible: boolean;
  loading: boolean;
  error: string | null;
  toasts: Toast[];

  // Actions
  fetchNodes: () => Promise<void>;
  createNode: (data: {
    label: string;
    type: 'network' | 'skill';
    parentId: string;
    imageUrl?: string;
    notes?: string;
  }) => Promise<SkillNode>;
  updateNode: (
    id: string,
    data: {
      label?: string;
      imageUrl?: string;
      notes?: string;
      collapsed?: boolean;
      position?: Position;
    },
  ) => Promise<void>;
  updatePositions: (positions: Array<{ id: string; position: Position }>) => void;
  deleteNode: (id: string) => Promise<void>;
  setSelectedNode: (id: string | null) => void;
  setHoveredNode: (id: string | null) => void;
  highlightNode: (id: string) => void;
  openContextMenu: (nodeId: string, anchorRect: AnchorRect) => void;
  closeContextMenu: () => void;
  openSidePanel: (nodeId: string, focusNotes?: boolean) => void;
  closeSidePanel: () => void;
  openModal: (mode: ModalState['mode'], parentId?: string, nodeId?: string) => void;
  closeModal: () => void;
  openDeleteDialog: (nodeId: string) => void;
  closeDeleteDialog: () => void;
  toggleSearch: () => void;
  setSearchOpen: (open: boolean) => void;
  toggleMinimap: () => void;
  addToast: (message: string, type: Toast['type']) => void;
  removeToast: (id: string) => void;

  // Selectors
  getNodeById: (id: string) => SkillNode | undefined;
  getChildren: (parentId: string) => SkillNode[];
  getAncestorPath: (nodeId: string) => SkillNode[];
  expandToNode: (nodeId: string) => Promise<void>;
}

let toastCounter = 0;
let highlightTimer: ReturnType<typeof setTimeout> | null = null;

export const useStore = create<StoreState>((set, get) => {
  const debouncedPositionUpdate = debounce(
    (positions: Array<{ id: string; position: Position }>) => {
      api.batchUpdatePositions({ positions }).catch((err) => {
        const message = err instanceof Error ? err.message : 'Failed to save positions';
        get().addToast(message, 'error');
      });
    },
    300,
  );

  return {
    nodes: [],
    selectedNodeId: null,
    hoveredNodeId: null,
    highlightedNodeId: null,
    contextMenu: null,
    sidePanel: null,
    modal: null,
    deleteDialog: null,
    searchOpen: false,
    minimapVisible: true,
    loading: false,
    error: null,
    toasts: [],

    // ─── Actions ────────────────────────────────────────────────────────────

    fetchNodes: async () => {
      set({ loading: true, error: null });
      try {
        const nodes = await api.fetchNodes();
        set({ nodes, loading: false });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load nodes';
        set({ error: message, loading: false });
        get().addToast(message, 'error');
      }
    },

    createNode: async (data) => {
      try {
        const newNode = await api.createNode(data);
        set((state) => ({
          nodes: [...state.nodes, newNode],
        }));
        // Ensure parent is expanded so the new node is immediately visible
        const parent = get().getNodeById(data.parentId);
        if (parent && parent.collapsed) {
          await get().updateNode(parent._id, { collapsed: false });
        }
        get().addToast(`Created "${newNode.label}"`, 'success');
        return newNode;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create node';
        get().addToast(message, 'error');
        throw err;
      }
    },

    updateNode: async (id, data) => {
      const prev = get().nodes;
      set((state) => ({
        nodes: state.nodes.map((n) => (n._id === id ? { ...n, ...data } : n)),
      }));
      try {
        const updated = await api.updateNode(id, data);
        set((state) => ({
          nodes: state.nodes.map((n) => (n._id === id ? updated : n)),
        }));
      } catch (err) {
        set({ nodes: prev });
        const message = err instanceof Error ? err.message : 'Failed to update node';
        get().addToast(message, 'error');
        throw err;
      }
    },

    updatePositions: (positions) => {
      if (positions.length === 0) return;
      set((state) => {
        const posMap = new Map(positions.map((p) => [p.id, p.position]));
        return {
          nodes: state.nodes.map((n) => {
            const newPos = posMap.get(n._id);
            return newPos ? { ...n, position: newPos } : n;
          }),
        };
      });
      debouncedPositionUpdate(positions);
    },

    deleteNode: async (id) => {
      const prev = get().nodes;
      const toRemove = new Set<string>();
      const findDescendants = (nodeId: string) => {
        toRemove.add(nodeId);
        get()
          .nodes.filter((n) => n.parentId === nodeId)
          .forEach((n) => findDescendants(n._id));
      };
      findDescendants(id);

      // Optimistic removal
      set((state) => ({
        nodes: state.nodes.filter((n) => !toRemove.has(n._id)),
        selectedNodeId:
          state.selectedNodeId && toRemove.has(state.selectedNodeId)
            ? null
            : state.selectedNodeId,
        sidePanel:
          state.sidePanel && toRemove.has(state.sidePanel.nodeId)
            ? null
            : state.sidePanel,
      }));

      try {
        await api.deleteNode(id);
        get().addToast('Deleted successfully', 'success');
      } catch (err) {
        set({ nodes: prev });
        const message = err instanceof Error ? err.message : 'Failed to delete';
        get().addToast(message, 'error');
        throw err;
      }
    },

    setSelectedNode: (id) => set({ selectedNodeId: id }),

    setHoveredNode: (id) => set({ hoveredNodeId: id }),

    highlightNode: (id) => {
      if (highlightTimer) clearTimeout(highlightTimer);
      set({ highlightedNodeId: id });
      highlightTimer = setTimeout(() => {
        set({ highlightedNodeId: null });
        highlightTimer = null;
      }, 1250);
    },

    openContextMenu: (nodeId, anchorRect) =>
      set((state) =>
        state.contextMenu?.nodeId === nodeId
          ? { contextMenu: null }
          : { contextMenu: { nodeId, anchorRect } },
      ),

    closeContextMenu: () => set({ contextMenu: null }),

    openSidePanel: (nodeId, focusNotes = false) =>
      set({ sidePanel: { nodeId, focusNotes } }),

    closeSidePanel: () => set({ sidePanel: null }),

    openModal: (mode, parentId, nodeId) =>
      set({ modal: { mode, parentId, nodeId }, contextMenu: null }),

    closeModal: () => set({ modal: null }),

    openDeleteDialog: (nodeId) => {
      const node = get().getNodeById(nodeId);
      if (!node || node.type === 'root') return;
      let count = 0;
      const countDescendants = (id: string) => {
        const children = get().nodes.filter((n) => n.parentId === id);
        count += children.length;
        children.forEach((c) => countDescendants(c._id));
      };
      countDescendants(nodeId);
      set({
        deleteDialog: { nodeId, label: node.label, descendantCount: count },
        contextMenu: null,
      });
    },

    closeDeleteDialog: () => set({ deleteDialog: null }),

    toggleSearch: () => set((state) => ({ searchOpen: !state.searchOpen })),

    setSearchOpen: (open) => set({ searchOpen: open }),

    toggleMinimap: () => set((state) => ({ minimapVisible: !state.minimapVisible })),

    addToast: (message, type) => {
      const id = `toast-${++toastCounter}`;
      set((state) => ({
        toasts: [...state.toasts, { id, message, type }],
      }));
      setTimeout(() => {
        get().removeToast(id);
      }, 4000);
    },

    removeToast: (id) =>
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      })),

    // ─── Selectors ──────────────────────────────────────────────────────────

    getNodeById: (id) => get().nodes.find((n) => n._id === id),

    getChildren: (parentId) => get().nodes.filter((n) => n.parentId === parentId),

    getAncestorPath: (nodeId) => {
      const path: SkillNode[] = [];
      const visited = new Set<string>();
      let current = get().getNodeById(nodeId);
      while (current && !visited.has(current._id)) {
        visited.add(current._id);
        path.unshift(current);
        current = current.parentId ? get().getNodeById(current.parentId) : undefined;
      }
      return path;
    },

    expandToNode: async (nodeId) => {
      const path = get().getAncestorPath(nodeId);
      // Exclude the target node itself so we only uncollapse its ancestors
      const ancestors = path.slice(0, -1);
      const updates: Promise<void>[] = [];
      for (const ancestor of ancestors) {
        if (ancestor.collapsed) {
          updates.push(get().updateNode(ancestor._id, { collapsed: false }));
        }
      }
      await Promise.all(updates);
    },
  };
});
