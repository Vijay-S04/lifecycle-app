const mongoose = require('mongoose');

const RESALE_AGE_LIMIT = 7; // years - products older than this cannot be resold

const productSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true },
  category: {
    type: String,
    enum: ['smartphone', 'laptop', 'tablet', 'desktop', 'tv', 'camera', 'audio', 'gaming', 'wearable', 'other'],
    required: true
  },
  brand: { type: String },
  model: { type: String },
  manufacturingYear: { type: Number, required: true },
  usageDuration: { type: Number, comment: 'in months' },
  condition: { type: String, enum: ['excellent', 'good', 'fair', 'poor'], default: 'good' },
  expectedPrice: { type: Number, required: true },
  description: { type: String },
  sampleImages: [{ type: String }],

  // Lifecycle Status
  status: {
    type: String,
    enum: ['pending_verification', 'verification_in_progress', 'verified', 'negotiation', 'sold', 'refurbish', 'recycle', 'rejected'],
    default: 'pending_verification'
  },
  lifecycleDecision: {
    type: String,
    enum: ['resale', 'refurbish', 'recycle', null],
    default: null
  },
  isAgeRestricted: { type: Boolean, default: false },

  // Assigned technician
  assignedTechnician: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  // Final agreed price after negotiation
  agreedPrice: { type: Number },

  // Buyer who confirmed deal
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  // Inspection fee (set by admin, paid by seller)
  inspectionFee: { type: Number, default: 0 },
  inspectionFeeStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  inspectionFeePaidAt: { type: Date },

  // Deal completion - seller details revealed to buyer only after deal accepted
  dealAccepted: { type: Boolean, default: false },
  dealAcceptedAt: { type: Date },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Auto-set lifecycle decision and age restriction
productSchema.pre('save', function(next) {
  const currentYear = new Date().getFullYear();
  const age = currentYear - this.manufacturingYear;
  this.isAgeRestricted = age > RESALE_AGE_LIMIT;
  this.updatedAt = new Date();
  next();
});

// Static method for lifecycle decision logic
productSchema.statics.determineLifecycle = function(manufacturingYear, condition, techCondition) {
  const currentYear = new Date().getFullYear();
  const age = currentYear - manufacturingYear;
  const cond = techCondition || condition;

  if (age > RESALE_AGE_LIMIT) return 'recycle';
  if (cond === 'poor') return 'recycle';
  if (cond === 'fair' || age > 5) return 'refurbish';
  return 'resale';
};

module.exports = mongoose.model('Product', productSchema);
module.exports.RESALE_AGE_LIMIT = RESALE_AGE_LIMIT;
