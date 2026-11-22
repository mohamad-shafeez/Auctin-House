import express from 'express';
import { getActiveDraw, buyToken } from '../controllers/tokenController.js';
import { requireAuth } from '../utils/auth.js';

const router = express.Router();

router.get('/active', getActiveDraw);
router.post('/buy', requireAuth, buyToken);

export default router;
