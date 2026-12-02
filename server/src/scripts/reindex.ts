import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import NodeModel from '../models/Node.js';
import { getEmbeddingService, buildEmbeddingText } from '../services/embeddingService.js';
import { getAncestorPath } from '../services/nodeService.js';

async function reindex() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is required');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('[Reindex] Connected to MongoDB');

  const embeddingService = getEmbeddingService();
  const nodes = await NodeModel.find().lean();
  console.log(`[Reindex] Found ${nodes.length} nodes to reindex`);

  let success = 0;
  let failed = 0;

  for (const node of nodes) {
    try {
      const path = await getAncestorPath(node._id.toString());
      // Remove last element (the node itself) for ancestor path
      const ancestorPath = path.slice(0, -1);
      const embeddingText = buildEmbeddingText(ancestorPath, node.label, node.notes || '');
      const embedding = await embeddingService.embed(embeddingText);

      await NodeModel.findByIdAndUpdate(node._id, { embedding });
      success++;
      console.log(`[Reindex] ${success}/${nodes.length} - ${node.label}`);
    } catch (err) {
      failed++;
      console.error(`[Reindex] Failed for "${node.label}":`, err);
    }
  }

  console.log(`[Reindex] Complete: ${success} succeeded, ${failed} failed`);
  await mongoose.disconnect();
  process.exit(0);
}

reindex();
