// server/models/Poll.js
import mongoose from 'mongoose';

const pollSchema = new mongoose.Schema({
  // --- 🚨 NEW: THE OWNERSHIP KEY (3-Tier System) 🚨 ---
  // This tells the database WHICH seller owns this specific auction/poll.
  // It allows you to calculate their revenue and stops other sellers from editing it.
  sellerId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },

  // 'DRAW' = 1-100 Token Grid | 'BID' = Live Auction | 'SOCIAL' = Just a photo
  type: { 
    type: String, 
    enum: ['DRAW', 'BID', 'LIVE_BID', 'SOCIAL'], 
    required: true 
  }, 
  
  title: { type: String, required: true },
  imageURL: { type: String, required: true }, // The Chicken Photo from Cloudinary
  
  // --- For 'DRAW' (Token Grid) ---
  tokens: [{
    tokenNumber: Number,
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isPaid: { type: Boolean, default: false }
  }],
  pricePerToken: { type: Number, default: 0 },

  // --- For 'BID' (Live Auction) ---
  currentBid: { type: Number, default: 0 },
  highestBidder: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, 

  // --- For 'SOCIAL' (Instagram-style) ---
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  comments: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    text: String,
    createdAt: { type: Date, default: Date.now }
  }],

  createdAt: { type: Date, default: Date.now },
  
  // ⏰ MAGIC LINE: Automatically deletes the poll 2 days after the auction ends!
  endTime: { 
    type: Date,
    expires: '2d' 
  },
  
  isActive: { type: Boolean, default: true }, 
  
  // --- The Ledger for Bidding History ---
  bidHistory: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    amount: Number,
    timestamp: { type: Date, default: Date.now }
  }]
});

export default mongoose.model('Poll', pollSchema);