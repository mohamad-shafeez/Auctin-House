// server/models/TokenDraw.js
import mongoose from 'mongoose';

// Sub-schema for individual tokens (1-100)
const tokenSchema = new mongoose.Schema({
  number: { type: Number, required: true }, // The token number (1 to 100)
  isAvailable: { type: Boolean, default: true },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  ownerName: { type: String, default: null },
  ownerAvatar: { type: String, default: null } // Useful for showing who bought it on the frontend
});

const drawSchema = new mongoose.Schema(
  {
    drawNumber: { type: Number, required: true, unique: true }, // e.g., "Draw #1"
    status: { type: String, enum: ['active', 'completed'], default: 'active' },
    tokens: [tokenSchema], // This will hold our 100 tokens
    winningToken: { type: Number, default: null }, // Null until admin picks a winner
    videoUrl: { type: String, default: null }, // Where the admin posts the video of the draw
  },
  { timestamps: true }
);

const TokenDraw = mongoose.model('TokenDraw', drawSchema);
export default TokenDraw;