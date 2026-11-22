import express from 'express';
import { upload } from '../config/cloudinary.js';
import { syncUser, updateProfile } from '../controllers/authController.js';
import { requireAuth } from '../utils/auth.js';

const router = express.Router();

router.post('/sync', syncUser);
router.post('/update-profile', requireAuth, upload.single('avatar'), updateProfile);

export default router;
