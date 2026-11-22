import User from '../models/User.js';
import { signAccessToken, verifyFirebaseIdToken } from '../utils/auth.js';

function adminEmails() {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Exchange a verified Firebase ID token for a short-lived backend access token.
 * The body is intentionally ignored for identity fields: uid, role, and email
 * come from the verified token, never from the caller.
 */
export const syncUser = async (req, res) => {
  const header = req.headers.authorization || '';
  const idToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!idToken) {
    return res.status(401).json({ message: 'A Firebase ID token is required' });
  }

  try {
    const claims = await verifyFirebaseIdToken(idToken);
    let user = await User.findOne({ uid: claims.uid });

    if (!user) {
      user = await User.create({
        uid: claims.uid,
        name: claims.name || 'Auction House user',
        email: claims.email || '',
        phoneNumber: claims.phoneNumber || '',
        avatar: claims.avatar || undefined,
      });
    } else {
      if (claims.name) user.name = claims.name;
      if (claims.email) user.email = claims.email;
      if (claims.phoneNumber) user.phoneNumber = claims.phoneNumber;
      if (claims.avatar) user.avatar = claims.avatar;
      user.lastActive = Date.now();
      await user.save();
    }

    if (claims.email && adminEmails().includes(claims.email.toLowerCase()) && user.role !== 'admin') {
      user.role = 'admin';
      await user.save();
    }

    return res.status(200).json({
      user,
      accessToken: signAccessToken(user),
      expiresIn: 7200,
    });
  } catch (error) {
    console.error('[auth] sync failed:', error.message);
    return res.status(401).json({ message: 'Could not verify the Firebase ID token' });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const updates = {};
    for (const field of ['name', 'phoneNumber', 'address']) {
      if (typeof req.body[field] === 'string') updates[field] = req.body[field].trim();
    }
    if (req.file) updates.avatar = req.file.path;

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.status(200).json(user);
  } catch (error) {
    console.error('[auth] profile update failed:', error.message);
    return res.status(500).json({ message: 'Failed to update profile' });
  }
};
