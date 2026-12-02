import { hierarchy, tree } from 'd3-hierarchy';
import NodeModel from '../models/Node.js';
import type { Position } from '@skillset/shared';

const NODE_WIDTH = 260;
const NODE_HEIGHT = 280;
const COLLISION_X = 230;
const COLLISION_Y = 230;

interface TreeDatum {
  id: string;
  children: TreeDatum[];
}

/**
 * Computes an initial non-overlapping position for a new child node using
 * d3-hierarchy's tree layout anchored at the parent's persisted position,
 * then nudges horizontally if any existing node already occupies that region.
 */
export async function calculateChildPosition(
  parentId: string,
  parentPosition: Position
): Promise<Position> {
  const allNodes = await NodeModel.find().select('_id parentId position').lean();

  const siblings = allNodes.filter(
    (n) => n.parentId && n.parentId.toString() === parentId
  );

  // Build a local tree rooted at parentId including existing siblings + the virtual new child
  const virtualNewId = '__new__';
  const rootDatum: TreeDatum = {
    id: parentId,
    children: [
      ...siblings.map((s) => ({ id: s._id.toString(), children: [] })),
      { id: virtualNewId, children: [] },
    ],
  };

  const root = hierarchy(rootDatum);
  const layout = tree<TreeDatum>().nodeSize([NODE_WIDTH, NODE_HEIGHT]);
  const laidOut = layout(root);

  const newLeaf = laidOut.descendants().find((d) => d.data.id === virtualNewId);
  const candidate: Position = {
    x: parentPosition.x + (newLeaf?.x ?? 0),
    y: parentPosition.y + (newLeaf?.y ?? NODE_HEIGHT),
  };

  // Ensure the candidate does not collide with any existing node (including dragged siblings)
  const occupied = allNodes.map((n) => n.position);
  const collides = (pos: Position) =>
    occupied.some(
      (p) =>
        Math.abs(p.x - pos.x) < COLLISION_X &&
        Math.abs(p.y - pos.y) < COLLISION_Y
    );

  let step = 0;
  while (collides(candidate) && step < 50) {
    step++;
    // Alternate right/left outward so siblings fan out evenly without overlap
    const offset = Math.ceil(step / 2) * NODE_WIDTH * (step % 2 === 1 ? 1 : -1);
    const tryPos: Position = {
      x: parentPosition.x + (newLeaf?.x ?? 0) + offset,
      y: candidate.y,
    };
    if (!collides(tryPos)) {
      return tryPos;
    }
  }

  return candidate;
}
