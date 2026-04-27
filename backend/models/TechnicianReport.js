const mongoose = require('mongoose');

const technicianReportSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  technician: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  realImages: [{ type: String }],
  realVideos: [{ type: String }],
  condition: { type: String, enum: ['excellent', 'good', 'fair', 'poor'], required: true },
  estimatedPrice: { type: Number, required: true },
  notes: { type: String },
  defects: [{ type: String }],
  recommendation: {
    type: String,
    enum: ['resale', 'refurbish', 'recycle'],
    required: true
  },
  // Manual override by technician
  lifecycleDecision: {
    type: String,
    enum: ['resale', 'refurbish', 'recycle'],
    required: true
  },
  isSubmitted: { type: Boolean, default: false },
  submittedAt: { type: Date },
  // Inspection fee payment tracking
  inspectionFeeStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  inspectionFeePaidAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('TechnicianReport', technicianReportSchema);
