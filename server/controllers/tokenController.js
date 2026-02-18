// server/controllers/tokenController.js
import TokenDraw from '../models/TokenDraw.js';
import User from '../models/User.js';

// 1. GET THE ACTIVE DRAW
export const getActiveDraw = async (req, res) => {
  try {
    let draw = await TokenDraw.findOne({ status: 'active' });

    // Auto-create the first draw with 100 tokens if none exists
    if (!draw) {
      const initialTokens = Array.from({ length: 100 }, (_, i) => ({
        number: i + 1,
        isAvailable: true,
      }));

      const lastDraw = await TokenDraw.findOne().sort({ drawNumber: -1 });
      const nextDrawNumber = lastDraw ? lastDraw.drawNumber + 1 : 1;

      draw = await TokenDraw.create({
        drawNumber: nextDrawNumber,
        tokens: initialTokens,
      });
      console.log(`🎰 Created new Token Draw #${nextDrawNumber}`);
    }

    res.status(200).json(draw);
  } catch (error) {
    res.status(500).json({ message: "Error fetching draw", error: error.message });
  }
};

// 2. BUY A TOKEN (With Real-Time Socket Broadcast)
export const buyToken = async (req, res) => {
  const { drawId, tokenNumber, userId } = req.body;

  try {
    const draw = await TokenDraw.findById(drawId);
    if (!draw) return res.status(404).json({ message: "Draw not found" });
    if (draw.status !== 'active') return res.status(400).json({ message: "This draw is already closed!" });

    const tokenIndex = draw.tokens.findIndex(t => t.number === tokenNumber);

    if (tokenIndex === -1) return res.status(400).json({ message: "Invalid token number" });
    if (!draw.tokens[tokenIndex].isAvailable) return res.status(400).json({ message: "Sorry, this token is already taken!" });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    // Update the token in the database
    draw.tokens[tokenIndex].isAvailable = false;
    draw.tokens[tokenIndex].ownerId = user._id;
    draw.tokens[tokenIndex].ownerName = user.name;
    draw.tokens[tokenIndex].ownerAvatar = user.avatar;

    await draw.save();

    // Add token to user's profile
    user.activeTokens.push(tokenNumber);
    await user.save();

    // --- REAL-TIME SOCKET BROADCAST ---
    // Grab the Socket.io instance we set up in server.js
    const io = req.app.get('io');
    
    // Broadcast to everyone that this token is gone!
    if (io) {
      io.emit('tokenPurchased', {
        tokenNumber: tokenNumber,
        ownerAvatar: user.avatar,
        ownerName: user.name
      });
    }

    res.status(200).json({ message: `Token ${tokenNumber} successfully purchased!`, draw });
  } catch (error) {
    res.status(500).json({ message: "Error buying token", error: error.message });
  }
};