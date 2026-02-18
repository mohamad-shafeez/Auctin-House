// server/models/BidItem.js
import mongoose from 'mongoose';

const bidItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true }, // e.g., "Golden Phoenix Rooster"
    image: { type: String, required: true }, // URL from Cloudinary
    startingBid: { type: Number, default: 100 },
    currentBid: { type: Number, default: 100 },
    
    // Track the person currently winning the auction
    highestBidderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    highestBidderName: { type: String, default: 'No bids yet' },
    highestBidderAvatar: { type: String, default: null },
    
    // Is the auction still live?
    status: { type: String, enum: ['active', 'sold'], default: 'active' },
  },
  { timestamps: true }
);

const BidItem = mongoose.model('BidItem', bidItemSchema);
export default BidItem;