import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import {
  getAllNodes,
  createNode,
  updateNode,
  batchUpdatePositions,
  deleteNode,
  getDescendantCount,
} from '../services/nodeService.js';

const router: Router = Router();

// ─── Schemas ──────────────────────────────────────────────────────────────────

const createNodeSchema = z.object({
  label: z.string().trim().min(1, 'Label is required').max(80, 'Label must be 80 characters or less'),
  type: z.enum(['network', 'skill']),
  parentId: z.string().min(1, 'Parent ID is required'),
  imageUrl: z.string().optional().default(''),
  notes: z.string().optional().default(''),
});

const updateNodeSchema = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  imageUrl: z.string().optional(),
  notes: z.string().optional(),
  collapsed: z.boolean().optional(),
  position: z
    .object({
      x: z.number(),
      y: z.number(),
    })
    .optional(),
});

const batchPositionSchema = z.object({
  positions: z.array(
    z.object({
      id: z.string(),
      position: z.object({
        x: z.number(),
        y: z.number(),
      }),
    })
  ),
});

// ─── GET /api/nodes ───────────────────────────────────────────────────────────

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const nodes = await getAllNodes();
    res.json({ success: true, data: nodes });
  } catch (error) {
    next(error);
  }
});

// ─── POST /api/nodes ──────────────────────────────────────────────────────────

router.post(
  '/',
  validate(createNodeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const node = await createNode(req.body);
      res.status(201).json({ success: true, data: node });
    } catch (error) {
      if (error instanceof Error && 'statusCode' in error) {
        const statusCode = (error as Error & { statusCode: number }).statusCode;
        res.status(statusCode).json({ success: false, error: error.message });
        return;
      }
      next(error);
    }
  }
);

// ─── PATCH /api/nodes/positions ───────────────────────────────────────────────

router.patch(
  '/positions',
  validate(batchPositionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await batchUpdatePositions(req.body.positions);
      res.json({ success: true, data: null });
    } catch (error) {
      next(error);
    }
  }
);

// ─── PATCH /api/nodes/:id ─────────────────────────────────────────────────────

router.patch(
  '/:id',
  validate(updateNodeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const node = await updateNode(req.params.id, req.body);
      res.json({ success: true, data: node });
    } catch (error) {
      if (error instanceof Error && 'statusCode' in error) {
        const statusCode = (error as Error & { statusCode: number }).statusCode;
        res.status(statusCode).json({ success: false, error: error.message });
        return;
      }
      next(error);
    }
  }
);

// ─── DELETE /api/nodes/:id ────────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await deleteNode(req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof Error && 'statusCode' in error) {
      const statusCode = (error as Error & { statusCode: number }).statusCode;
      res.status(statusCode).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
});

// ─── GET /api/nodes/:id/descendants/count ─────────────────────────────────────

router.get('/:id/descendants/count', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await getDescendantCount(req.params.id);
    res.json({ success: true, data: { count } });
  } catch (error) {
    next(error);
  }
});

export default router;
