const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Product = require('../models/Product');
const AdminLog = require('../models/AdminLog');
const ServiceRequest = require('../models/ServiceRequest');
const Settings = require('../models/Settings');
const { protect, authorize } = require('../middleware/auth');

const log = (admin, action, targetUser, targetProduct, details) =>
  AdminLog.create({ admin, action, targetUser, targetProduct, details });

// @GET /api/admin/pending-approvals
router.get('/pending-approvals', protect, authorize('admin'), async (req, res) => {
  try {
    const users = await User.find({ approvalStatus: 'pending', role: { $in: ['technician', 'service_partner'] } })
      .select('-password').sort('-createdAt');
    res.json({ success: true, users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/admin/approve/:userId
router.put('/approve/:userId', protect, authorize('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.isApproved = true;
    user.approvalStatus = 'approved';
    await user.save();
    await log(req.user._id, 'approve_user', user._id, null, `Approved ${user.role}: ${user.name}`);
    res.json({ success: true, message: `${user.name} approved`, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/admin/reject/:userId
router.put('/reject/:userId', protect, authorize('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.approvalStatus = 'rejected';
    user.isApproved = false;
    await user.save();
    await log(req.user._id, 'reject_user', user._id, null, `Rejected ${user.role}: ${user.name}`);
    res.json({ success: true, message: `${user.name} rejected` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/admin/block/:userId
router.put('/block/:userId', protect, authorize('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.isBlocked = !user.isBlocked;
    await user.save();
    const action = user.isBlocked ? 'block_user' : 'unblock_user';
    await log(req.user._id, action, user._id, null, `${action}: ${user.name}`);
    res.json({ success: true, message: `User ${user.isBlocked ? 'blocked' : 'unblocked'}`, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/admin/users
router.get('/users', protect, authorize('admin'), async (req, res) => {
  try {
    const { role, search } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (search) filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
    const users = await User.find(filter).select('-password').sort('-createdAt');
    res.json({ success: true, count: users.length, users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/admin/products
router.get('/products', protect, authorize('admin'), async (req, res) => {
  try {
    const products = await Product.find()
      .populate('seller', 'name email')
      .populate('assignedTechnician', 'name email')
      .populate('buyer', 'name email')
      .sort('-createdAt');
    res.json({ success: true, count: products.length, products });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/admin/service-requests
router.get('/service-requests', protect, authorize('admin'), async (req, res) => {
  try {
    const requests = await ServiceRequest.find()
      .populate('product', 'name category')
      .populate('servicePartner', 'name email')
      .sort('-createdAt');
    res.json({ success: true, requests });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/admin/logs
router.get('/logs', protect, authorize('admin'), async (req, res) => {
  try {
    const logs = await AdminLog.find()
      .populate('admin', 'name')
      .populate('targetUser', 'name email role')
      .sort('-createdAt').limit(100);
    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/admin/stats
router.get('/stats', protect, authorize('admin'), async (req, res) => {
  try {
    const [totalUsers, totalProducts, pendingApprovals, serviceRequests] = await Promise.all([
      User.countDocuments(),
      Product.countDocuments(),
      User.countDocuments({ approvalStatus: 'pending' }),
      ServiceRequest.countDocuments({ status: 'pending' })
    ]);
    const productsByStatus = await Product.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    const usersByRole = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } }
    ]);
    res.json({ success: true, stats: { totalUsers, totalProducts, pendingApprovals, serviceRequests, productsByStatus, usersByRole } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/admin/settings/inspection-fee
router.get('/settings/inspection-fee', protect, authorize('admin'), async (req, res) => {
  try {
    const setting = await Settings.findOne({ key: 'inspectionFee' });
    res.json({ success: true, inspectionFee: setting ? setting.value : 0 });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/admin/settings/inspection-fee
router.put('/settings/inspection-fee', protect, authorize('admin'), async (req, res) => {
  try {
    const { fee } = req.body;
    if (fee === undefined || isNaN(Number(fee)) || Number(fee) < 0) {
      return res.status(400).json({ success: false, message: 'Invalid fee amount' });
    }
    await Settings.findOneAndUpdate(
      { key: 'inspectionFee' },
      { key: 'inspectionFee', value: Number(fee), updatedBy: req.user._id, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    await log(req.user._id, 'update_settings', null, null, `Set inspection fee to ₹${fee}`);
    res.json({ success: true, message: `Inspection fee set to ₹${fee}`, inspectionFee: Number(fee) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/admin/settings - public endpoint for fetching settings (used by seller)
router.get('/settings', protect, async (req, res) => {
  try {
    const setting = await Settings.findOne({ key: 'inspectionFee' });
    res.json({ success: true, inspectionFee: setting ? setting.value : 0 });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
