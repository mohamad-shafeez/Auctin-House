import express from 'express';
import { getActiveBids, placeBid } from '../controllers/bidController.js';
import { requireAuth } from '../utils/auth.js';

const router = express.Router();

router.get('/active', getActiveBids);
router.post('/place', requireAuth, placeBid);

export default router;
