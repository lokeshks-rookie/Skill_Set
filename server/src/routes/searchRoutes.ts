import { Router, type Request, type Response, type NextFunction } from 'express';
import { suggestSearch, aiSearch } from '../services/searchService.js';

const router: Router = Router();

// ─── GET /api/search/suggest?q= ───────────────────────────────────────────────

router.get('/suggest', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const { results, semanticError } = await suggestSearch(query);
    res.json({ success: true, data: results, semanticError });
  } catch (error) {
    next(error);
  }
});

// ─── POST /api/search/ai ─────────────────────────────────────────────────────

router.post('/ai', async (req: Request, res: Response) => {
  try {
    const { query } = req.body as { query?: string };
    if (!query || query.trim().length === 0) {
      res.status(400).json({ success: false, error: 'Query is required' });
      return;
    }

    const results = await aiSearch(query);
    res.json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'AI search is temporarily unavailable',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
