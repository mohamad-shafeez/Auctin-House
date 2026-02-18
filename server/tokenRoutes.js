// server/routes/tokenRoutes.js
import express from 'express';
import { getActiveDraw, buyToken } from '../controllers/tokenController.js';

const router = express.Router();

router.get('/active', getActiveDraw);
router.post('/buy', buyToken);

export default router;