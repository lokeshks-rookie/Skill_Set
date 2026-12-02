'use client';

import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const CIRCLE_MENU_CONSTANTS = {
  itemSize: 34,
  triggerSize: 24,
  openStagger: 0.02,
  closeStagger: 0.07,
};

export interface CircleMenuItem {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
}

export interface CardAnchorRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Samples rendered React Flow edge paths in screen coordinates so that
 * floating menu icons never coincide or collide with graph edges.
 */
function sampleGraphEdgePoints(): Point[] {
  if (typeof document === 'undefined') return [];
  const edgePaths = document.querySelectorAll<SVGPathElement>('.react-flow__edge-path');
  const points: Point[] = [];

  edgePaths.forEach((pathEl) => {
    const totalLen = pathEl.getTotalLength();
    if (!Number.isFinite(totalLen) || totalLen <= 0) return;

    const ctm = pathEl.getScreenCTM();
    if (!ctm) return;

    const samples = 22;
    for (let i = 0; i <= samples; i++) {
      const pt = pathEl.getPointAtLength((totalLen * i) / samples);
      const screenX = pt.x * ctm.a + pt.y * ctm.c + ctm.e;
      const screenY = pt.x * ctm.b + pt.y * ctm.d + ctm.f;
      points.push({ x: screenX, y: screenY });
    }
  });

  return points;
}

function collidesWithEdges(
  centerX: number,
  centerY: number,
  edgePoints: Point[],
  minDist = 26,
): boolean {
  const minDistSq = minDist * minDist;
  for (let i = 0; i < edgePoints.length; i++) {
    const dx = centerX - edgePoints[i].x;
    const dy = centerY - edgePoints[i].y;
    if (dx * dx + dy * dy < minDistSq) {
      return true;
    }
  }
  return false;
}

function getOtherNodeRects(anchorRect: CardAnchorRect): CardAnchorRect[] {
  if (typeof document === 'undefined') return [];
  const rects: CardAnchorRect[] = [];
  document.querySelectorAll<HTMLElement>('.react-flow__node').forEach((el) => {
    const r = el.getBoundingClientRect();
    const isAnchor =
      Math.abs(r.left - anchorRect.left) < 2 &&
      Math.abs(r.top - anchorRect.top) < 2;
    if (!isAnchor && r.width > 0 && r.height > 0) {
      rects.push({
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      });
    }
  });
  return rects;
}

function collidesWithNodes(
  centerX: number,
  centerY: number,
  nodeRects: CardAnchorRect[],
  pad = 22,
): boolean {
  for (let i = 0; i < nodeRects.length; i++) {
    const r = nodeRects[i];
    if (
      centerX >= r.left - pad &&
      centerX <= r.right + pad &&
      centerY >= r.top - pad &&
      centerY <= r.bottom + pad
    ) {
      return true;
    }
  }
  return false;
}

function computeRightSideOffsets(
  total: number,
  anchorRect: CardAnchorRect,
  anchorX: number,
  anchorY: number,
  flipLeft: boolean,
): Point[] {
  const { itemSize, triggerSize } = CIRCLE_MENU_CONSTANTS;
  const edgePoints = sampleGraphEdgePoints();
  const nodeRects = getOtherNodeRects(anchorRect);
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  const sideSign = flipLeft ? -1 : 1;
  const stepY = 46; // 34px circle + 12px guaranteed vertical gap
  const minPairDist = itemSize + 10; // 44px center-to-center minimum
  const minTriggerDist = itemSize / 2 + triggerSize / 2 + 10; // 39px clearance from trigger
  const baseRadiusX = 36;
  const arcDepth = 10;

  const minScreenX = flipLeft ? 180 : 28;
  const maxScreenX = flipLeft ? vw - 28 : vw - 180;
  const minScreenY = itemSize / 2 + 12;
  const maxScreenY = vh - itemSize / 2 - 12;

  // Keep the entire vertical fan inside viewport bounds before placing items so clamping never squashes items together
  const span = Math.max(0, (total - 1) * stepY);
  const minCenterY = minScreenY + span / 2;
  const maxCenterY = Math.max(minCenterY, maxScreenY - span / 2);
  const groupCenterY = Math.min(Math.max(anchorY, minCenterY), maxCenterY);

  const placedScreen: Point[] = [];

  for (let i = 0; i < total; i++) {
    const t = total <= 1 ? 0 : (i / (total - 1)) * 2 - 1;
    const curveX = Math.cos(t * (Math.PI / 2.6)) * arcDepth;
    const dx = sideSign * (baseRadiusX + curveX);
    const idealY = groupCenterY - span / 2 + i * stepY;

    let screenX = Math.min(Math.max(anchorX + dx, minScreenX), maxScreenX);
    let screenY = Math.min(Math.max(idealY, minScreenY), maxScreenY);

    // Ensure it stays cleanly outside the card's right (or flipped left) border
    if (!flipLeft && screenX < anchorRect.right + itemSize / 2 + 14) {
      screenX = Math.min(anchorRect.right + itemSize / 2 + 14, maxScreenX);
    } else if (flipLeft && screenX > anchorRect.left - itemSize / 2 - 14) {
      screenX = Math.max(anchorRect.left - itemSize / 2 - 14, minScreenX);
    }

    const isClear = (cx: number, cy: number, checkEdgesAndNodes: boolean): boolean => {
      const outsideCard = flipLeft
        ? cx <= anchorRect.left - itemSize / 2 - 8
        : cx >= anchorRect.right + itemSize / 2 + 8;
      if (!outsideCard) return false;

      if (Math.hypot(cx - anchorX, cy - anchorY) < minTriggerDist) return false;

      for (let j = 0; j < placedScreen.length; j++) {
        if (Math.hypot(cx - placedScreen[j].x, cy - placedScreen[j].y) < minPairDist) {
          return false;
        }
      }

      if (checkEdgesAndNodes) {
        if (collidesWithEdges(cx, cy, edgePoints)) return false;
        if (collidesWithNodes(cx, cy, nodeRects)) return false;
      }

      return true;
    };

    if (!isClear(screenX, screenY, true)) {
      const candidates: Point[] = [];
      // Prefer dodging outward horizontally first so vertical top-to-bottom order stays intact
      for (let dist = 16; dist <= 128; dist += 16) {
        candidates.push({ x: screenX + sideSign * dist, y: screenY });
      }
      for (let dist = 16; dist <= 180; dist += 16) {
        candidates.push({ x: screenX + sideSign * (dist * 0.6), y: screenY - dist });
        candidates.push({ x: screenX + sideSign * (dist * 0.6), y: screenY + dist });
        candidates.push({ x: screenX, y: screenY - dist });
        candidates.push({ x: screenX, y: screenY + dist });
      }

      let found = false;
      for (const cand of candidates) {
        const cx = Math.min(Math.max(cand.x, minScreenX), maxScreenX);
        const cy = Math.min(Math.max(cand.y, minScreenY), maxScreenY);
        if (isClear(cx, cy, true)) {
          screenX = cx;
          screenY = cy;
          found = true;
          break;
        }
      }

      // Fallback pass: guarantee non-overlap between menu items & card even in dense layouts
      if (!found) {
        for (const cand of candidates) {
          const cx = Math.min(Math.max(cand.x, minScreenX), maxScreenX);
          const cy = Math.min(Math.max(cand.y, minScreenY), maxScreenY);
          if (isClear(cx, cy, false)) {
            screenX = cx;
            screenY = cy;
            break;
          }
        }
      }
    }

    placedScreen.push({ x: screenX, y: screenY });
  }

  return placedScreen.map((p) => ({
    x: p.x - anchorX,
    y: p.y - anchorY,
  }));
}

interface MenuItemProps {
  item: CircleMenuItem;
  offset: Point;
  index: number;
  isOpen: boolean;
  flipLeft: boolean;
  isFocused: boolean;
  buttonRef: (el: HTMLButtonElement | null) => void;
}

const MenuItem = ({
  item,
  offset,
  index,
  isOpen,
  flipLeft,
  isFocused,
  buttonRef,
}: MenuItemProps) => {
  const [hovering, setHovering] = useState(false);
  const showTag = hovering || isFocused;
  const size = CIRCLE_MENU_CONSTANTS.itemSize;

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      role="menuitem"
      aria-label={item.label}
      onClick={(e) => {
        e.stopPropagation();
        item.onSelect();
      }}
      initial={{ x: 0, y: 0, scale: 0.5, opacity: 0 }}
      animate={{
        x: isOpen ? offset.x : 0,
        y: isOpen ? offset.y : 0,
        scale: isOpen ? 1 : 0.5,
        opacity: isOpen ? 1 : 0,
      }}
      whileHover={{
        scale: 1.1,
        transition: { duration: 0.1, delay: 0 },
      }}
      transition={{
        delay: isOpen
          ? index * CIRCLE_MENU_CONSTANTS.openStagger
          : index * CIRCLE_MENU_CONSTANTS.closeStagger,
        type: 'spring',
        stiffness: 300,
        damping: 30,
      }}
      style={{
        height: size,
        width: size,
        marginLeft: -size / 2,
        marginTop: -size / 2,
      }}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setHovering(true)}
      onBlur={() => setHovering(false)}
      className={cn(
        'pointer-events-auto absolute top-0 left-0 flex cursor-pointer items-center justify-center rounded-full border transition-colors duration-150 focus:outline-none',
        item.danger
          ? 'border-line bg-surface-2 text-danger hover:border-danger hover:bg-surface-1 focus-visible:border-danger'
          : 'border-line bg-surface-2 text-text-1 hover:border-accent hover:bg-line focus-visible:border-accent',
      )}
    >
      {item.icon}
      <AnimatePresence>
        {showTag && isOpen && (
          <motion.span
            initial={{ opacity: 0, x: flipLeft ? 4 : -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: flipLeft ? 4 : -4 }}
            transition={{ duration: 0.12 }}
            className={cn(
              'pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[var(--radius-pill)] border border-line bg-canvas px-2.5 py-0.5 text-[14px] leading-[18px] font-semibold',
              item.danger ? 'text-danger' : 'text-text-1',
              flipLeft ? 'right-full mr-2.5' : 'left-full ml-2.5',
            )}
          >
            {item.label}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
};

interface MenuTriggerProps {
  isOpen: boolean;
  itemsLength: number;
  onToggleClose: () => void;
  openIcon?: React.ReactNode;
  closeIcon?: React.ReactNode;
}

const MenuTrigger = ({
  isOpen,
  itemsLength,
  onToggleClose,
  openIcon,
  closeIcon,
}: MenuTriggerProps) => {
  const animate = useAnimationControls();
  const shakeAnimation = useAnimationControls();
  const prevOpen = useRef(isOpen);
  const triggerSize = CIRCLE_MENU_CONSTANTS.triggerSize;

  useEffect(() => {
    if (prevOpen.current && !isOpen) {
      const scaleTransition = Array.from({ length: Math.max(1, itemsLength - 1) })
        .map((_, index) => index + 1)
        .reduce((acc, _, index) => {
          acc.push(1 + index * 0.12);
          return acc;
        }, [] as number[]);

      const runClose = async () => {
        shakeAnimation.start({
          translateX: [0, 2, -2, 0, 2, -2, 0],
          transition: {
            duration: CIRCLE_MENU_CONSTANTS.closeStagger,
            ease: 'linear',
            repeat: Infinity,
            repeatType: 'loop',
          },
        });

        for (let i = 0; i < scaleTransition.length; i++) {
          await animate.start({
            scale: Math.min(scaleTransition[i], 1.3),
            transition: {
              duration: CIRCLE_MENU_CONSTANTS.closeStagger / 2,
              ease: 'linear',
            },
          });
        }

        shakeAnimation.stop();
        shakeAnimation.start({
          translateX: 0,
          transition: { duration: 0 },
        });
        animate.start({
          scale: 0,
          opacity: 0,
          transition: { duration: 0.12, ease: 'backInOut' },
        });
      };

      runClose();
    } else if (isOpen) {
      animate.start({
        scale: 1,
        opacity: 1,
        transition: { duration: 0.16, ease: 'easeOut' },
      });
    }
    prevOpen.current = isOpen;
  }, [isOpen, itemsLength, animate, shakeAnimation]);

  return (
    <motion.div
      animate={shakeAnimation}
      style={{
        marginLeft: -triggerSize / 2,
        marginTop: -triggerSize / 2,
      }}
      className="pointer-events-auto relative z-50"
    >
      <motion.button
        type="button"
        aria-label="Close options"
        animate={animate}
        initial={{ scale: 0.6, opacity: 0 }}
        onClick={(e) => {
          e.stopPropagation();
          onToggleClose();
        }}
        style={{
          height: triggerSize,
          width: triggerSize,
        }}
        className="flex cursor-pointer items-center justify-center rounded-full border border-accent bg-text-1 text-canvas outline-none transition-opacity duration-100 hover:opacity-90"
      >
        <AnimatePresence mode="popLayout">
          {isOpen ? (
            <motion.span
              key="menu-close"
              initial={{ opacity: 0, filter: 'blur(10px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, filter: 'blur(10px)' }}
              transition={{ duration: 0.2 }}
            >
              {closeIcon}
            </motion.span>
          ) : (
            <motion.span
              key="menu-open"
              initial={{ opacity: 0, filter: 'blur(10px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, filter: 'blur(10px)' }}
              transition={{ duration: 0.2 }}
            >
              {openIcon}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </motion.div>
  );
};

export interface CircleMenuProps {
  items: CircleMenuItem[];
  anchorRect: CardAnchorRect;
  isOpen: boolean;
  onRequestClose: () => void;
  openIcon?: React.ReactNode;
  closeIcon?: React.ReactNode;
}

export function CircleMenu({
  items,
  anchorRect,
  isOpen,
  onRequestClose,
  openIcon = <Menu size={13} strokeWidth={1.5} absoluteStrokeWidth />,
  closeIcon = <X size={13} strokeWidth={1.5} absoluteStrokeWidth />,
}: CircleMenuProps) {
  const animate = useAnimationControls();
  const prevOpen = useRef(isOpen);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  // Open to the right of the card unless the card is right against the viewport edge
  const flipLeft = anchorRect.right + 220 > vw;
  const anchorX = flipLeft ? anchorRect.left : anchorRect.right;
  const anchorY = anchorRect.top + anchorRect.height / 2;

  const offsets = useMemo(
    () => computeRightSideOffsets(items.length, anchorRect, anchorX, anchorY, flipLeft),
    [items.length, anchorRect, anchorX, anchorY, flipLeft],
  );

  useEffect(() => {
    if (prevOpen.current && !isOpen) {
      const runCallback = async () => {
        await animate.start({
          scale: 0.92,
          filter: 'blur(1px)',
          transition: {
            duration: CIRCLE_MENU_CONSTANTS.closeStagger * (items.length + 1),
            ease: 'linear',
          },
        });
        await animate.start({
          scale: 1,
          filter: 'blur(0px)',
          transition: { duration: 0 },
        });
      };
      runCallback();
    }
    prevOpen.current = isOpen;
  }, [isOpen, items.length, animate]);

  // Keyboard navigation (ArrowUp / ArrowDown / Enter / Escape)
  useEffect(() => {
    if (!isOpen) {
      setFocusedIndex(-1);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onRequestClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = (prev + 1) % items.length;
          itemRefs.current[next]?.focus();
          return next;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = (prev - 1 + items.length) % items.length;
          itemRefs.current[next]?.focus();
          return next;
        });
      } else if (e.key === 'Enter' && focusedIndex >= 0) {
        e.preventDefault();
        items[focusedIndex]?.onSelect();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, items, focusedIndex, onRequestClose]);

  return (
    <div
      role="menu"
      aria-label="Card actions"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onRequestClose();
      }}
      style={{
        left: anchorX,
        top: anchorY,
      }}
      className="pointer-events-none fixed z-50"
    >
      <MenuTrigger
        isOpen={isOpen}
        itemsLength={items.length}
        onToggleClose={onRequestClose}
        openIcon={openIcon}
        closeIcon={closeIcon}
      />

      <motion.div animate={animate} className="pointer-events-none absolute inset-0 z-0">
        {items.map((item, index) => (
          <MenuItem
            key={`${item.label}-${index}`}
            item={item}
            offset={offsets[index] ?? { x: 48, y: 0 }}
            index={index}
            isOpen={isOpen}
            flipLeft={flipLeft}
            isFocused={focusedIndex === index}
            buttonRef={(el) => {
              itemRefs.current[index] = el;
            }}
          />
        ))}
      </motion.div>
    </div>
  );
}
