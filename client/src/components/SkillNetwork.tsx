'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  MiniMap,
  applyNodeChanges,
  useReactFlow,
  type Edge,
  type NodeChange,
  type NodeMouseHandler,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CircleAlert, LoaderCircle } from 'lucide-react';
import type { SkillNode } from '@skillset/shared';
import { useStore } from '@/store/useStore';
import { SkillNodeComponent, type SkillFlowNode } from './nodes/SkillNodeComponent';
import { TopBar } from './TopBar';
import { CanvasControls } from './CanvasControls';
import { ContextMenu } from './ContextMenu';
import { SidePanel } from './SidePanel';
import { AddEditModal } from './AddEditModal';
import { DeleteDialog } from './DeleteDialog';
import { ToastContainer } from './ToastContainer';

const nodeTypes = {
  skillNode: SkillNodeComponent,
};

function computeHiddenIds(nodes: SkillNode[]): Set<string> {
  const childrenMap = new Map<string, SkillNode[]>();
  for (const node of nodes) {
    if (node.parentId) {
      const list = childrenMap.get(node.parentId) ?? [];
      list.push(node);
      childrenMap.set(node.parentId, list);
    }
  }

  const hidden = new Set<string>();
  const hideSubtree = (parentId: string) => {
    const kids = childrenMap.get(parentId) ?? [];
    for (const kid of kids) {
      hidden.add(kid._id);
      hideSubtree(kid._id);
    }
  };

  for (const node of nodes) {
    if (node.collapsed) {
      hideSubtree(node._id);
    }
  }

  return hidden;
}

function SkillNetworkCanvas() {
  const nodes = useStore((s) => s.nodes);
  const selectedNodeId = useStore((s) => s.selectedNodeId);
  const hoveredNodeId = useStore((s) => s.hoveredNodeId);
  const highlightedNodeId = useStore((s) => s.highlightedNodeId);
  const minimapVisible = useStore((s) => s.minimapVisible);
  const loading = useStore((s) => s.loading);
  const error = useStore((s) => s.error);

  const fetchNodes = useStore((s) => s.fetchNodes);
  const updatePositions = useStore((s) => s.updatePositions);
  const setSelectedNode = useStore((s) => s.setSelectedNode);
  const openContextMenu = useStore((s) => s.openContextMenu);
  const closeContextMenu = useStore((s) => s.closeContextMenu);
  const openSidePanel = useStore((s) => s.openSidePanel);
  const closeSidePanel = useStore((s) => s.closeSidePanel);
  const getAncestorPath = useStore((s) => s.getAncestorPath);

  const { fitView } = useReactFlow();
  const initialFitDone = useRef(false);

  // Fetch on mount
  useEffect(() => {
    fetchNodes();
  }, [fetchNodes]);

  // Visible nodes & child counts
  const { visibleNodes, childCountMap } = useMemo(() => {
    const hidden = computeHiddenIds(nodes);
    const counts = new Map<string, number>();
    for (const n of nodes) {
      if (n.parentId) {
        counts.set(n.parentId, (counts.get(n.parentId) ?? 0) + 1);
      }
    }
    return {
      visibleNodes: nodes.filter((n) => !hidden.has(n._id)),
      childCountMap: counts,
    };
  }, [nodes]);

  const isLoneRoot = nodes.length === 1;

  // Local React Flow node state so dragging is 60fps & edges follow live
  const [flowNodes, setFlowNodes] = useState<SkillFlowNode[]>([]);

  useEffect(() => {
    setFlowNodes(
      visibleNodes.map((n) => ({
        id: n._id,
        type: 'skillNode',
        position: n.position,
        selected: n._id === selectedNodeId,
        data: {
          node: n,
          childCount: childCountMap.get(n._id) ?? 0,
          isLoneRoot,
          isHighlighted: n._id === highlightedNodeId,
        },
      })),
    );
  }, [visibleNodes, childCountMap, selectedNodeId, isLoneRoot, highlightedNodeId]);

  // Fit view once after initial nodes load
  useEffect(() => {
    if (!loading && flowNodes.length > 0 && !initialFitDone.current) {
      initialFitDone.current = true;
      requestAnimationFrame(() => {
        fitView({ duration: 300, padding: 0.3 });
      });
    }
  }, [loading, flowNodes.length, fitView]);

  // Active path edge IDs (root -> selectedNodeId)
  const activeEdgeIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNodeId) return set;
    const path = getAncestorPath(selectedNodeId);
    for (let i = 0; i < path.length - 1; i++) {
      set.add(`e-${path[i]._id}-${path[i + 1]._id}`);
    }
    return set;
  }, [selectedNodeId, getAncestorPath, nodes]);

  // Build bezier edges
  const edges = useMemo<Edge[]>(() => {
    const list: Edge[] = [];
    for (const n of visibleNodes) {
      if (!n.parentId) continue;
      const id = `e-${n.parentId}-${n._id}`;
      const isOnActivePath = activeEdgeIds.has(id);
      const isHoveredEdge =
        hoveredNodeId !== null &&
        (n.parentId === hoveredNodeId || n._id === hoveredNodeId);

      const stroke = isOnActivePath
        ? 'var(--color-accent)'
        : isHoveredEdge
          ? 'var(--color-mute)'
          : 'var(--color-line-strong)';

      list.push({
        id,
        source: n.parentId,
        target: n._id,
        type: 'default',
        animated: false,
        style: {
          stroke,
          strokeWidth: 1.5,
        },
      });
    }
    return list;
  }, [visibleNodes, activeEdgeIds, hoveredNodeId]);

  const handleNodesChange = useCallback((changes: NodeChange<SkillFlowNode>[]) => {
    setFlowNodes((nds) => applyNodeChanges(changes, nds));
  }, []);

  const handleNodeDragStop: OnNodeDrag<SkillFlowNode> = useCallback(
    (_event, _node, draggedNodes) => {
      const updates = (draggedNodes.length > 0 ? draggedNodes : [_node]).map((n) => ({
        id: n.id,
        position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      }));
      updatePositions(updates);
    },
    [updatePositions],
  );

  const handleNodeClick: NodeMouseHandler<SkillFlowNode> = useCallback(
    (_event, node) => {
      closeContextMenu();
      setSelectedNode(node.id);
      openSidePanel(node.id);
    },
    [closeContextMenu, setSelectedNode, openSidePanel],
  );

  const handleNodeContextMenu: NodeMouseHandler<SkillFlowNode> = useCallback(
    (event, node) => {
      event.preventDefault();
      event.stopPropagation();
      const targetEl =
        (event.currentTarget as HTMLElement | null) ??
        document.querySelector<HTMLElement>(`[data-id="${node.id}"]`);
      if (!targetEl) return;
      const rect = targetEl.getBoundingClientRect();
      openContextMenu(node.id, {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      });
    },
    [openContextMenu],
  );

  const handlePaneClick = useCallback(() => {
    closeContextMenu();
    setSelectedNode(null);
    closeSidePanel();
  }, [closeContextMenu, setSelectedNode, closeSidePanel]);

  const handlePaneContextMenu = useCallback(
    (event: MouseEvent | React.MouseEvent) => {
      event.preventDefault();
      closeContextMenu();
    },
    [closeContextMenu],
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas">
      {/* Main Canvas Area (shrinks when side panel opens) */}
      <div className="relative h-full min-w-0 flex-1">
        <TopBar />

        {loading && nodes.length === 0 ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <LoaderCircle
              size={24}
              strokeWidth={1.5}
              absoluteStrokeWidth
              className="animate-spin text-text-2"
            />
            <p className="text-[19px] font-medium text-text-2">Loading skillset…</p>
          </div>
        ) : error && nodes.length === 0 ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4 px-6 text-left">
            <div className="max-w-md rounded-[var(--radius-shell)] border border-line bg-surface-1 p-8">
              <div className="mb-3 flex items-center gap-3 text-danger">
                <CircleAlert size={24} strokeWidth={1.5} absoluteStrokeWidth />
                <h2 className="text-[28px] leading-[32px] font-semibold text-text-1">
                  Could not load network
                </h2>
              </div>
              <p className="mb-6 text-[19px] leading-[26px] font-medium text-text-2">
                {error}
              </p>
              <button
                type="button"
                onClick={() => fetchNodes()}
                className="h-12 rounded-[var(--radius-pill)] bg-text-1 px-6 text-[18px] font-semibold text-canvas transition-colors hover:bg-text-3"
              >
                Retry
              </button>
            </div>
          </div>
        ) : (
          <ReactFlow
            nodes={flowNodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={handleNodesChange}
            onNodeDragStop={handleNodeDragStop}
            onNodeClick={handleNodeClick}
            onNodeContextMenu={handleNodeContextMenu}
            onPaneClick={handlePaneClick}
            onPaneContextMenu={handlePaneContextMenu}
            onMoveStart={closeContextMenu}
            onlyRenderVisibleElements
            minZoom={0.15}
            maxZoom={2.5}
            nodesConnectable={false}
            elementsSelectable
            panOnDrag
            zoomOnScroll
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1}
              color="var(--color-line)"
            />
            {minimapVisible && (
              <MiniMap
                position="bottom-right"
                pannable
                zoomable
                nodeColor="var(--color-mute)"
                maskColor="rgba(19, 19, 19, 0.72)"
                maskStrokeColor="var(--color-accent)"
                maskStrokeWidth={1}
              />
            )}
          </ReactFlow>
        )}

        <CanvasControls />
        <ContextMenu />
        <AddEditModal />
        <DeleteDialog />
        <ToastContainer />
      </div>

      {/* Right-docked Side Panel */}
      <SidePanel />
    </div>
  );
}

export function SkillNetwork() {
  return (
    <ReactFlowProvider>
      <SkillNetworkCanvas />
    </ReactFlowProvider>
  );
}
