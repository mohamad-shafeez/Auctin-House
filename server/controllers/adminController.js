// server/controllers/adminController.js
import TokenDraw from '../models/TokenDraw.js';
import User from '../models/User.js';

export const declareWinner = async (req, res) => {
  const { drawId, winningTokenNumber, videoUrl } = req.body;

  try {
    const draw = await TokenDraw.findById(drawId);
    if (!draw) return res.status(404).json({ message: "Draw not found" });
    if (draw.status === 'completed') return res.status(400).json({ message: "Draw already completed!" });

    // Find the specific token to see who owns it
    const winningToken = draw.tokens.find(t => t.number === Number(winningTokenNumber));
    
    if (!winningToken) return res.status(400).json({ message: "Invalid token number." });
    if (winningToken.isAvailable) return res.status(400).json({ message: "Nobody bought this token! Pick another winner." });

    // Update the Draw status
    draw.status = 'completed';
    draw.winningToken = winningTokenNumber;
    draw.videoUrl = videoUrl;
    await draw.save();

    // Update the Winner's Profile History
    const winner = await User.findById(winningToken.ownerId);
    if (winner) {
      winner.wonChickens.push({
        drawId: draw._id,
        chickenImage: "https://www.svgrepo.com/show/401140/chicken.svg", // Default prize image
        winningToken: winningTokenNumber,
      });
      await winner.save();
    }

    // --- TRIGGER THE MASSIVE SURPRISE VIA SOCKET ---
    const io = req.app.get('io');
    if (io) {
      io.emit('winnerDeclared', {
        drawId: draw._id,
        winningTokenNumber: winningTokenNumber,
        winnerId: winningToken.ownerId, // We send the ID so the frontend knows WHO gets the popup
        winnerName: winningToken.ownerName,
        videoUrl: videoUrl
      });
    }

    res.status(200).json({ message: "Winner declared successfully!", draw });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};