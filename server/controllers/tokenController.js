import TokenDraw from '../models/TokenDraw.js';
import User from '../models/User.js';

// 1. GET THE ACTIVE DRAW
export const getActiveDraw = async (req, res) => {
  try {
    let draw = await TokenDraw.findOne({ status: 'active' });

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
    }

    return res.status(200).json(draw);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching draw' });
  }
};

// 2. BUY A TOKEN (legacy TokenDraw flow)
export const buyToken = async (req, res) => {
  const { drawId } = req.body;
  const tokenNumber = Number(req.body.tokenNumber);

  if (!drawId || !Number.isInteger(tokenNumber)) {
    return res.status(400).json({ message: 'A valid draw and token number are required.' });
  }

  try {
    const user = req.user;
    const draw = await TokenDraw.findOneAndUpdate(
      {
        _id: drawId,
        status: 'active',
        tokens: { $elemMatch: { number: tokenNumber, isAvailable: true } },
      },
      {
        $set: {
          'tokens.$.isAvailable': false,
          'tokens.$.ownerId': user._id,
          'tokens.$.ownerName': user.name,
          'tokens.$.ownerAvatar': user.avatar,
        },
      },
      { new: true }
    );

    if (!draw) {
      const exists = await TokenDraw.findById(drawId);
      if (!exists) return res.status(404).json({ message: 'Draw not found.' });
      if (exists.status !== 'active') return res.status(409).json({ message: 'Draw is closed.' });
      return res.status(409).json({ message: 'That token is already taken.' });
    }

    await User.updateOne(
      { _id: user._id },
      { $addToSet: { activeTokens: tokenNumber } }
    );

    const io = req.app.get('io');
    if (io) {
      io.emit('tokenPurchased', {
        drawId: draw._id,
        tokenNumber,
        ownerAvatar: user.avatar,
        ownerName: user.name,
      });
    }

    return res.status(200).json({ message: `Token ${tokenNumber} purchased!`, draw });
  } catch (error) {
    console.error('[tokens] legacy purchase failed:', error);
    return res.status(500).json({ message: 'Error buying token' });
  }
};
