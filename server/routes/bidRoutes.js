// server/routes/bidRoutes.js
import express from 'express';
import { getActiveBids, placeBid } from '../controllers/bidController.js';

const router = express.Router();

router.get('/active', getActiveBids);
router.post('/place', placeBid);

export default router;