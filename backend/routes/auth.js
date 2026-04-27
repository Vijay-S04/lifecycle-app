const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { generateToken } = require('../utils/generateToken');
const { protect } = require('../middleware/auth');

// @POST /api/auth/register
router.post('/register', [
  body('name').notEmpty().withMessage('Name required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 chars'),
  body('role').isIn(['seller', 'buyer', 'technician', 'service_partner']).withMessage('Invalid role')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const { name, email, password, role, phone, address, specialization, serviceType } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ success: false, message: 'Email already registered' });

    const needsApproval = ['technician', 'service_partner'].includes(role);
    const user = await User.create({
      name, email, password, role, phone, address, specialization, serviceType,
      isApproved: !needsApproval,
      approvalStatus: needsApproval ? 'pending' : 'approved'
    });

    res.status(201).json({
      success: true,
      message: needsApproval ? 'Registration successful. Awaiting admin approval.' : 'Registration successful.',
      token: generateToken(user._id),
      user: user.toSafeObject()
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @POST /api/auth/login
router.post('/login', [
  body('email').isEmail(),
  body('password').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (user.isBlocked) return res.status(403).json({ success: false, message: 'Account has been blocked' });

    res.json({
      success: true,
      token: generateToken(user._id),
      user: user.toSafeObject()
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ success: true, user: req.user.toSafeObject() });
});

// @PUT /api/auth/update-profile
router.put('/update-profile', protect, async (req, res) => {
  try {
    const { upiId, phone, address } = req.body;
    const user = await User.findById(req.user._id);
    if (upiId !== undefined) user.upiId = upiId;
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    await user.save();
    res.json({ success: true, message: 'Profile updated', user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Seed admin (run once)
router.post('/seed-admin', async (req, res) => {
  try {
    const exists = await User.findOne({ role: 'admin' });
    if (exists) return res.json({ success: false, message: 'Admin already exists' });
    const admin = await User.create({
      name: 'System Admin', email: 'admin@lifecycle.com',
      password: 'Admin@123', role: 'admin', isApproved: true, approvalStatus: 'approved'
    });
    res.json({ success: true, message: 'Admin created', email: admin.email });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
