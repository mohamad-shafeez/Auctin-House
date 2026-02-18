// server/models/User.js
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    // --- CORE IDENTITY ---
    uid: {
      type: String,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
    },
    phoneNumber: {
      type: String,
    },
    address: { 
      type: String, 
      default: "" 
    },
    avatar: {
      type: String,
      default: "https://www.svgrepo.com/show/382106/male-avatar-boy-face-man-user-9.svg", 
    },

    // --- 🚨 UPDATED: 3-TIER ROLE SYSTEM 🚨 ---
    role: {
      type: String,
      enum: ['user', 'seller', 'admin'], // Added 'seller' to the allowed roles
      default: 'user',
    },

    // --- 🚨 NEW: SELLER SUBSCRIPTION DATA 🚨 ---
    subscription: {
      isActive: { type: Boolean, default: false },
      expiresAt: { type: Date, default: null },
      planType: { type: String, default: 'none' } // e.g., 'monthly', 'yearly'
    },
    storeName: { 
      type: String, 
      default: '' 
    }, // e.g., "Tech Gadgets Pro"

    // --- PLAYER STATS ---
    balance: {
      type: Number,
      default: 0, 
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    lastActive: {
      type: Date,
      default: Date.now,
    },
    wins: { 
      type: Number, 
      default: 0 
    },

    // --- GAMEPLAY HISTORY ---
    activeTokens: [
      {
        type: Number,
      }
    ],
    wonChickens: [
      {
        drawId: { type: mongoose.Schema.Types.ObjectId, ref: 'TokenDraw' },
        dateWon: { type: Date, default: Date.now },
        chickenImage: String,
        winningToken: Number,
      }
    ]
  },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt
  }
);

const User = mongoose.model('User', userSchema);
export default User;