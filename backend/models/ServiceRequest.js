const mongoose = require('mongoose');

const serviceRequestSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  servicePartner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  type: { type: String, enum: ['refurbish', 'recycle'], required: true },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'in_progress', 'completed', 'rejected'],
    default: 'pending'
  },
  notes: { type: String },
  // For refurbish
  repairedDetails: { type: String },
  repairedImages: [{ type: String }],
  refurbishedPrice: { type: Number },
  // For recycle
  recycleConfirmationDoc: { type: String },
  recycleWeight: { type: Number },
  recycleMethod: { type: String },
  completedAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

serviceRequestSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('ServiceRequest', serviceRequestSchema);
