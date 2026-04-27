const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const User = require('../models/User');
const TechnicianReport = require('../models/TechnicianReport');
const ServiceRequest = require('../models/ServiceRequest');
const { protect, authorize, requireApproved } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Helper: auto-assign technician (round-robin among approved)
const autoAssignTechnician = async () => {
  const technicians = await User.find({ role: 'technician', isApproved: true, isBlocked: false });
  if (!technicians.length) return null;
  // Find technician with fewest active assignments
  const counts = await Promise.all(technicians.map(t =>
    Product.countDocuments({ assignedTechnician: t._id, status: 'verification_in_progress' })
  ));
  const minIdx = counts.indexOf(Math.min(...counts));
  return technicians[minIdx]._id;
};

// @GET /api/products - buyer sees verified products
router.get('/', protect, authorize('buyer', 'admin'), async (req, res) => {
  try {
    const { category, minPrice, maxPrice, lifecycleDecision } = req.query;
    const filter = { status: 'verified', lifecycleDecision: 'resale' };
    if (category) filter.category = category;
    if (minPrice || maxPrice) {
      filter.expectedPrice = {};
      if (minPrice) filter.expectedPrice.$gte = Number(minPrice);
      if (maxPrice) filter.expectedPrice.$lte = Number(maxPrice);
    }
    if (lifecycleDecision) filter.lifecycleDecision = lifecycleDecision;

    const products = await Product.find(filter)
      .populate('seller', 'name email phone')
      .populate('assignedTechnician', 'name trustScore')
      .sort('-createdAt');

    res.json({ success: true, count: products.length, products });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/products/my - seller's own products
router.get('/my', protect, authorize('seller'), async (req, res) => {
  try {
    const products = await Product.find({ seller: req.user._id })
      .populate('assignedTechnician', 'name email trustScore')
      .populate('buyer', 'name email')
      .sort('-createdAt');
    res.json({ success: true, products });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/products/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('seller', 'name email phone address upiId')
      .populate('assignedTechnician', 'name email trustScore specialization upiId')
      .populate('buyer', 'name email');
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const report = await TechnicianReport.findOne({ product: product._id, isSubmitted: true })
      .populate('technician', 'name trustScore');

    // For buyers: mask seller contact info unless deal is accepted
    let productObj = product.toObject();
    if (req.user.role === 'buyer') {
      const isBuyer = product.buyer && product.buyer._id.toString() === req.user._id.toString();
      const dealDone = product.dealAccepted && isBuyer;
      if (!dealDone && productObj.seller) {
        productObj.seller = {
          _id: productObj.seller._id,
          name: productObj.seller.name,
          // phone, address, upiId hidden until deal
        };
      }
    }

    res.json({ success: true, product: productObj, technicianReport: report });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @POST /api/products - seller adds product
router.post('/', protect, authorize('seller'), upload.array('sampleImages', 5), async (req, res) => {
  try {
    const { name, category, brand, model, manufacturingYear, usageDuration, condition, expectedPrice, description } = req.body;
    const images = req.files ? req.files.map(f => `/uploads/${f.filename}`) : [];

    const currentYear = new Date().getFullYear();
    const age = currentYear - Number(manufacturingYear);

    const product = await Product.create({
      seller: req.user._id,
      name, category, brand, model,
      manufacturingYear: Number(manufacturingYear),
      usageDuration: Number(usageDuration) || 0,
      condition, expectedPrice: Number(expectedPrice),
      description, sampleImages: images,
      isAgeRestricted: age > 7
    });

    res.status(201).json({ success: true, message: 'Product added. Request technician verification.', product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/products/:id/request-verification - seller requests technician
router.put('/:id/request-verification', protect, authorize('seller'), async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, seller: req.user._id });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    if (product.status !== 'pending_verification') {
      return res.status(400).json({ success: false, message: 'Verification already requested' });
    }

    const techId = await autoAssignTechnician();
    if (!techId) return res.status(400).json({ success: false, message: 'No approved technicians available' });

    product.assignedTechnician = techId;
    product.status = 'verification_in_progress';
    await product.save();

    const tech = await User.findById(techId);
    res.json({ success: true, message: `Technician auto-assigned: ${tech.name}`, product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/products/:id/mark-sold - seller marks deal complete
router.put('/:id/mark-sold', protect, authorize('seller'), async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, seller: req.user._id });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    product.status = 'sold';
    await product.save();
    res.json({ success: true, message: 'Deal marked as completed', product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/products/seller/upi - seller updates their UPI
router.put('/seller/upi', protect, authorize('seller'), async (req, res) => {
  try {
    const { upiId } = req.body;
    const user = await User.findById(req.user._id);
    user.upiId = upiId;
    await user.save();
    res.json({ success: true, message: 'UPI updated', upiId });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/products/:id/confirm-deal - buyer confirms deal
router.put('/:id/confirm-deal', protect, authorize('buyer'), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    if (product.status !== 'verified' && product.status !== 'negotiation') {
      return res.status(400).json({ success: false, message: 'Product not available for deal' });
    }
    product.buyer = req.user._id;
    product.status = 'negotiation';
    product.agreedPrice = req.body.agreedPrice || product.expectedPrice;
    product.dealAccepted = true;
    product.dealAcceptedAt = new Date();
    await product.save();
    await product.populate('seller', 'name email phone address upiId');
    res.json({ success: true, message: 'Deal confirmed! Seller details are now visible.', product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
