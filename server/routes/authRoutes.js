// server/routes/authRoutes.js
import express from 'express';
import { upload } from '../config/cloudinary.js';
import { syncUser } from '../controllers/authController.js';
import User from '../models/User.js'; 

const router = express.Router();

// POST request to /api/auth/sync
router.post('/sync', syncUser);

// POST request to update profile with Cloudinary upload
router.post('/update-profile', upload.single('avatar'), async (req, res) => {
  try {
    const { uid, name, phoneNumber, address } = req.body; 

    // Failsafe 1: Stop immediately if no UID was sent
    if (!uid) {
      return res.status(400).json({ message: "User ID is missing from the request." });
    }

    // Base data to update
    let updateData = { 
      name: name, 
      phoneNumber: phoneNumber,
      address: address 
    };

    // If a new file was uploaded, attach the Cloudinary URL
    if (req.file) {
      updateData.avatar = req.file.path;
    }

    // Find user by Firebase UID and update Mongo document
    const updatedUser = await User.findOneAndUpdate(
      { uid: uid }, 
      updateData, 
      { new: true, runValidators: true } 
    );

    // Failsafe 2: Check if user exists
    if (!updatedUser) {
      return res.status(404).json({ message: "User not found in the database." });
    }

    // Success! Send updated user back
    console.log(`✅ Profile updated for: ${updatedUser.name}`);
    res.status(200).json(updatedUser);
    
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ message: "Failed to update profile", error: error.message });
  }
}); // <-- Function safely closes here now!

export default router;