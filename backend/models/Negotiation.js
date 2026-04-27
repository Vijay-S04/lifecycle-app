const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderRole: { type: String, enum: ['buyer', 'seller'] },
  offerPrice: { type: Number },
  message: { type: String },
  type: { type: String, enum: ['message', 'offer', 'counter_offer', 'accept', 'reject'], default: 'message' },
  createdAt: { type: Date, default: Date.now }
});

const negotiationSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  messages: [messageSchema],
  status: {
    type: String,
    enum: ['active', 'accepted', 'rejected', 'completed'],
    default: 'active'
  },
  currentOffer: { type: Number },
  finalPrice: { type: Number },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

negotiationSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Negotiation', negotiationSchema);
