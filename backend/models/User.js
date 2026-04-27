const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, minlength: 6 },
  role: {
    type: String,
    enum: ['seller', 'buyer', 'technician', 'service_partner', 'admin'],
    required: true
  },
  phone: { type: String },
  address: { type: String },
  // UPI for secure payments (technician & seller)
  upiId: { type: String, trim: true },
  // Technician / Service Partner specific
  isApproved: { type: Boolean, default: false },
  approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  specialization: { type: String }, // for technicians
  serviceType: { type: String, enum: ['refurbish', 'recycle', 'both'] }, // for service partners
  trustScore: { type: Number, default: 5, min: 0, max: 5 }, // for technicians
  totalRatings: { type: Number, default: 0 },
  isBlocked: { type: Boolean, default: false },
  profileImage: { type: String },
  createdAt: { type: Date, default: Date.now }
});

// Hash password before save
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.methods.toSafeObject = function() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
