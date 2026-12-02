'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FolderPlus, FilePlus, Pencil, NotebookPen, Trash2 } from 'lucide-react';
import { useStore, type ContextMenuState } from '@/store/useStore';
import {
  CircleMenu,
  CIRCLE_MENU_CONSTANTS,
  type CircleMenuItem,
} from '@/components/ui/circle-menu';

export function ContextMenu() {
  const contextMenu = useStore((s) => s.contextMenu);
  const closeContextMenu = useStore((s) => s.closeContextMenu);
  const getNodeById = useStore((s) => s.getNodeById);
  const openModal = useStore((s) => s.openModal);
  const openSidePanel = useStore((s) => s.openSidePanel);
  const setSelectedNode = useStore((s) => s.setSelectedNode);
  const openDeleteDialog = useStore((s) => s.openDeleteDialog);

  // Retain last menu state briefly while closing so reverse stagger animation completes
  const [renderedMenu, setRenderedMenu] = useState<ContextMenuState | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const unmountTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (unmountTimer.current) {
      clearTimeout(unmountTimer.current);
      unmountTimer.current = null;
    }

    if (contextMenu) {
      setRenderedMenu(contextMenu);
      // Trigger opening spring cleanly on next frame
      requestAnimationFrame(() => setIsOpen(true));
    } else if (renderedMenu) {
      setIsOpen(false);
      const closeDurationMs =
        Math.round(CIRCLE_MENU_CONSTANTS.closeStagger * 1000 * 6) + 180;
      unmountTimer.current = setTimeout(() => {
        setRenderedMenu(null);
      }, closeDurationMs);
    }

    return () => {
      if (unmountTimer.current) clearTimeout(unmountTimer.current);
    };
  }, [contextMenu]); // eslint-disable-line react-hooks/exhaustive-deps

  const node = renderedMenu ? getNodeById(renderedMenu.nodeId) : null;

  const items = useMemo<CircleMenuItem[]>(() => {
    if (!renderedMenu || !node) return [];
    const result: CircleMenuItem[] = [];

    if (node.type === 'root' || node.type === 'network') {
      result.push({
        icon: <FolderPlus size={15} strokeWidth={1.5} absoluteStrokeWidth />,
        label: 'Add new subnetwork',
        onSelect: () => openModal('add-network', renderedMenu.nodeId),
      });
      result.push({
        icon: <FilePlus size={15} strokeWidth={1.5} absoluteStrokeWidth />,
        label: 'Add new skill',
        onSelect: () => openModal('add-skill', renderedMenu.nodeId),
      });
    }

    if (node.type === 'skill') {
      result.push({
        icon: <FilePlus size={15} strokeWidth={1.5} absoluteStrokeWidth />,
        label: 'Add new skill',
        onSelect: () => openModal('add-skill', renderedMenu.nodeId),
      });
    }

    result.push({
      icon: <Pencil size={15} strokeWidth={1.5} absoluteStrokeWidth />,
      label: 'Edit',
      onSelect: () =>
        openModal('edit', node.parentId ?? undefined, renderedMenu.nodeId),
    });

    if (node.type !== 'root') {
      result.push({
        icon: <NotebookPen size={15} strokeWidth={1.5} absoluteStrokeWidth />,
        label: 'Notes',
        onSelect: () => {
          closeContextMenu();
          setSelectedNode(renderedMenu.nodeId);
          openSidePanel(renderedMenu.nodeId, true);
        },
      });

      result.push({
        icon: <Trash2 size={15} strokeWidth={1.5} absoluteStrokeWidth />,
        label: node.type === 'network' ? 'Delete network' : 'Delete skill',
        onSelect: () => openDeleteDialog(renderedMenu.nodeId),
        danger: true,
      });
    }

    return result;
  }, [
    renderedMenu,
    node,
    openModal,
    closeContextMenu,
    setSelectedNode,
    openSidePanel,
    openDeleteDialog,
  ]);

  // Close when clicking/tapping anywhere outside the menu (except right-clicking another node, handled by React Flow)
  useEffect(() => {
    if (!contextMenu) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[role="menu"]')) return;
      // If right-clicking a node card, let handleNodeContextMenu handle toggle/switch
      if (e.button === 2 && target.closest('.react-flow__node')) return;
      closeContextMenu();
    };

    const timer = setTimeout(() => {
      document.addEventListener('pointerdown', handlePointerDown);
    }, 10);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [contextMenu, closeContextMenu]);

  if (!renderedMenu || !node) return null;

  return (
    <CircleMenu
      key={renderedMenu.nodeId}
      items={items}
      anchorRect={renderedMenu.anchorRect}
      isOpen={isOpen}
      onRequestClose={closeContextMenu}
    />
  );
}
