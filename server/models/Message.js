// server/models/Message.js
import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  senderId: {
    type: String,
    required: true
  },
  text: {
    type: String,
    default: ''
  },
  imageUrl: {
    type: String,
    default: null
  },
  isAdmin: {
    type: Boolean,
    default: false
  },
  reaction: {
    type: String,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: '30d' // ⏰ MAGIC LINE: MongoDB will automatically delete this document after 30 days!
  },
  replyTo: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'Message',
  default: null
},
});

const Message = mongoose.model('Message', messageSchema);

export default Message;