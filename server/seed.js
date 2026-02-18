// server/seed.js
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import TokenDraw from './models/TokenDraw.js';

dotenv.config();

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to DB for seeding...");

    // 1. Clear any existing draws (Optional - use carefully!)
    await TokenDraw.deleteMany({});

    // 2. Create the first draw with 100 tokens
    const tokens = Array.from({ length: 100 }, (_, i) => ({
      number: i + 1,
      isAvailable: true,
    }));

    await TokenDraw.create({
      drawNumber: 1,
      tokens: tokens,
      status: 'active'
    });

    console.log("✅ Successfully created Draw #1 with 100 tokens!");
    process.exit();
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  }
};

seedDatabase();