// server/controllers/authController.js
import User from '../models/User.js';

export const syncUser = async (req, res) => {
  const { uid, name, email, phoneNumber, avatar } = req.body;

  try {
    // 1. Check if the user already exists in our database using their Firebase UID
    let user = await User.findOne({ uid });

    // 2. If they don't exist, this is their first time logging in! Create their profile.
    if (!user) {
      user = await User.create({
        uid,
        name: name || 'Lucky Player', // Fallback name if they logged in via phone
        email: email || '',
        phoneNumber: phoneNumber || '',
        avatar: avatar || 'https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg',
      });
      console.log('🎉 New User Created:', user.name);
    } else {
      console.log('👋 User Logged In:', user.name);
      
      // --- NEW: Update the Last Active clock for the Admin God-Mode ---
      user.lastActive = Date.now();
      await user.save();
    }

    // 3. Send the user data back to the React frontend
    res.status(200).json(user);

  } catch (error) {
    console.error('Error syncing user:', error);
    res.status(500).json({ message: 'Server error syncing user', error: error.message });
  }
};