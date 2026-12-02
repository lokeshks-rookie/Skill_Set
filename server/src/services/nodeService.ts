import mongoose from 'mongoose';
import NodeModel, { INode } from '../models/Node.js';
import { buildEmbeddingText, getEmbeddingService } from './embeddingService.js';
import { calculateChildPosition } from './positionService.js';
import { deleteImageByUrl } from './cloudinaryService.js';
import type { Position, SkillNode } from '@skillset/shared';

// ─── Serialize Mongoose Lean Document to Shared SkillNode ─────────────────────

export function serializeNode(doc: INode): SkillNode {
  return {
    _id: doc._id.toString(),
    label: doc.label,
    type: doc.type,
    parentId: doc.parentId ? doc.parentId.toString() : null,
    imageUrl: doc.imageUrl || '',
    notes: doc.notes || '',
    position: doc.position || { x: 0, y: 0 },
    collapsed: Boolean(doc.collapsed),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : String(doc.updatedAt),
  };
}

function assertValidId(id: string, label = 'node ID'): void {
  if (!mongoose.isValidObjectId(id)) {
    throw Object.assign(new Error(`Invalid ${label}`), { statusCode: 400 });
  }
}

// ─── Get All Nodes ────────────────────────────────────────────────────────────

export async function getAllNodes(): Promise<SkillNode[]> {
  const count = await NodeModel.countDocuments();
  if (count === 0) {
    await seedRootNode();
  }
  const docs = await NodeModel.find().select('-embedding').lean<INode[]>();
  return docs.map(serializeNode);
}

// ─── Seed Root Node ───────────────────────────────────────────────────────────

export async function seedRootNode(): Promise<SkillNode> {
  const existing = await NodeModel.findOne({ type: 'root' }).select('-embedding').lean<INode>();
  if (existing) return serializeNode(existing);

  const root = new NodeModel({
    label: "Loki's Skillset",
    type: 'root',
    parentId: null,
    imageUrl: '',
    notes: '',
    position: { x: 0, y: 0 },
    collapsed: false,
    labelLower: "loki's skillset",
  });

  try {
    const embeddingService = getEmbeddingService();
    root.embedding = await embeddingService.embed("Loki's Skillset");
  } catch {
    console.warn('[Seed] Could not generate embedding for root node');
  }

  await root.save();
  console.log('[Seed] Root node created');
  const saved = await NodeModel.findById(root._id).select('-embedding').lean<INode>();
  return serializeNode(saved!);
}

// ─── Create Node ──────────────────────────────────────────────────────────────

export async function createNode(data: {
  label: string;
  type: 'network' | 'skill';
  parentId: string;
  imageUrl?: string;
  notes?: string;
}): Promise<SkillNode> {
  assertValidId(data.parentId, 'parentId');

  const parent = await NodeModel.findById(data.parentId);
  if (!parent) {
    throw Object.assign(new Error('Parent node not found'), { statusCode: 404 });
  }

  // Skills can only have sub-skills; root and network can have both
  if (parent.type === 'skill' && data.type === 'network') {
    throw Object.assign(
      new Error('A skill node cannot contain a subnetwork'),
      { statusCode: 400 }
    );
  }

  // Check for duplicate sibling labels (case-insensitive)
  const duplicate = await NodeModel.findOne({
    parentId: data.parentId,
    labelLower: data.label.toLowerCase(),
  });
  if (duplicate) {
    throw Object.assign(
      new Error(`A sibling with the label "${data.label}" already exists under this parent`),
      { statusCode: 409 }
    );
  }

  // Calculate initial position using tree layout
  const position = await calculateChildPosition(data.parentId, parent.position);

  // Build embedding
  let embedding: number[] = [];
  try {
    const embeddingService = getEmbeddingService();
    const ancestorPath = await getAncestorPath(data.parentId);
    const embeddingText = buildEmbeddingText(ancestorPath, data.label, data.notes || '');
    embedding = await embeddingService.embed(embeddingText);
  } catch (err) {
    console.warn('[Node] Could not generate embedding:', err);
  }

  const node = new NodeModel({
    label: data.label,
    type: data.type,
    parentId: data.parentId,
    imageUrl: data.imageUrl || '',
    notes: data.notes || '',
    position,
    collapsed: false,
    labelLower: data.label.toLowerCase(),
    embedding,
  });

  await node.save();

  const result = await NodeModel.findById(node._id).select('-embedding').lean<INode>();
  return serializeNode(result!);
}

// ─── Update Node ──────────────────────────────────────────────────────────────

export async function updateNode(
  id: string,
  data: {
    label?: string;
    imageUrl?: string;
    notes?: string;
    collapsed?: boolean;
    position?: Position;
  }
): Promise<SkillNode> {
  assertValidId(id);

  const node = await NodeModel.findById(id);
  if (!node) {
    throw Object.assign(new Error('Node not found'), { statusCode: 404 });
  }

  // Check duplicate sibling label if label is changing
  if (data.label !== undefined && data.label.toLowerCase() !== node.labelLower) {
    const duplicate = await NodeModel.findOne({
      parentId: node.parentId,
      labelLower: data.label.toLowerCase(),
      _id: { $ne: id },
    });
    if (duplicate) {
      throw Object.assign(
        new Error(`A sibling with the label "${data.label}" already exists under this parent`),
        { statusCode: 409 }
      );
    }
  }

  const update: Record<string, unknown> = {};
  if (data.label !== undefined) {
    update.label = data.label;
    update.labelLower = data.label.toLowerCase();
  }
  if (data.imageUrl !== undefined) update.imageUrl = data.imageUrl;
  if (data.notes !== undefined) update.notes = data.notes;
  if (data.collapsed !== undefined) update.collapsed = data.collapsed;
  if (data.position !== undefined) update.position = data.position;

  // Re-embed only when label or notes change
  if (data.label !== undefined || data.notes !== undefined) {
    try {
      const embeddingService = getEmbeddingService();
      const ancestorPath = node.parentId
        ? await getAncestorPath(node.parentId.toString())
        : [];
      const nextLabel = data.label ?? node.label;
      const nextNotes = data.notes ?? node.notes;
      const embeddingText = buildEmbeddingText(ancestorPath, nextLabel, nextNotes);
      update.embedding = await embeddingService.embed(embeddingText);
    } catch (err) {
      console.warn('[Node] Could not regenerate embedding:', err);
    }
  }

  const oldImageUrl = node.imageUrl;

  const updated = await NodeModel.findByIdAndUpdate(id, update, { new: true })
    .select('-embedding')
    .lean<INode>();

  if (!updated) {
    throw Object.assign(new Error('Node not found'), { statusCode: 404 });
  }

  // Clean up old uploaded image if imageUrl changed and nothing else references it
  if (data.imageUrl !== undefined && oldImageUrl && data.imageUrl !== oldImageUrl) {
    const stillReferenced = await NodeModel.findOne({ imageUrl: oldImageUrl });
    if (!stillReferenced) {
      deleteImageByUrl(oldImageUrl).catch((err) =>
        console.warn('[Cleanup] Failed to delete replaced image:', err)
      );
    }
  }

  return serializeNode(updated);
}

// ─── Batch Update Positions ───────────────────────────────────────────────────

export async function batchUpdatePositions(
  positions: Array<{ id: string; position: Position }>
): Promise<void> {
  const validOps = positions
    .filter((p) => mongoose.isValidObjectId(p.id))
    .map((p) => ({
      updateOne: {
        filter: { _id: p.id },
        update: { $set: { position: p.position } },
      },
    }));
  if (validOps.length > 0) {
    await NodeModel.bulkWrite(validOps);
  }
}

// ─── Delete Node (Cascade) ───────────────────────────────────────────────────

export async function deleteNode(id: string): Promise<{ deletedCount: number }> {
  assertValidId(id);

  const node = await NodeModel.findById(id);
  if (!node) {
    throw Object.assign(new Error('Node not found'), { statusCode: 404 });
  }

  if (node.type === 'root') {
    throw Object.assign(new Error('Cannot delete the root node'), { statusCode: 400 });
  }

  const descendantIds = await getDescendantIds(id);
  const allIds = [id, ...descendantIds];

  const nodesToDelete = await NodeModel.find({ _id: { $in: allIds } }).select('imageUrl');
  const imageUrls = Array.from(
    new Set(
      nodesToDelete
        .map((n) => n.imageUrl)
        .filter((url) => Boolean(url && url.includes('cloudinary')))
    )
  );

  const result = await NodeModel.deleteMany({ _id: { $in: allIds } });

  for (const url of imageUrls) {
    const stillReferenced = await NodeModel.findOne({ imageUrl: url });
    if (!stillReferenced) {
      deleteImageByUrl(url).catch((err) =>
        console.warn('[Cleanup] Failed to delete image:', err)
      );
    }
  }

  return { deletedCount: result.deletedCount };
}

// ─── Get Descendant Count ─────────────────────────────────────────────────────

export async function getDescendantCount(id: string): Promise<number> {
  assertValidId(id);
  const ids = await getDescendantIds(id);
  return ids.length;
}

// ─── Get Descendant IDs (recursive) ──────────────────────────────────────────

export async function getDescendantIds(id: string): Promise<string[]> {
  const children = await NodeModel.find({ parentId: id }).select('_id').lean();
  const childIds = children.map((c) => c._id.toString());

  const allDescendants: string[] = [...childIds];
  for (const childId of childIds) {
    const grandChildren = await getDescendantIds(childId);
    allDescendants.push(...grandChildren);
  }

  return allDescendants;
}

// ─── Get Ancestor Path ───────────────────────────────────────────────────────

export async function getAncestorPath(nodeId: string): Promise<string[]> {
  const path: string[] = [];
  const visited = new Set<string>();
  let currentId: string | null = nodeId;

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const node: Pick<INode, 'label' | 'parentId'> | null = await NodeModel.findById(currentId)
      .select('label parentId')
      .lean<Pick<INode, 'label' | 'parentId'>>();
    if (!node) break;
    path.unshift(node.label);
    currentId = node.parentId ? node.parentId.toString() : null;
  }

  return path;
}
