const express = require('express');
const router = express.Router();
const ServiceRequest = require('../models/ServiceRequest');
const Product = require('../models/Product');
const User = require('../models/User');
const { protect, authorize, requireApproved } = require('../middleware/auth');
const upload = require('../middleware/upload');

// @GET /api/service/available - service partner sees open requests matching their type
router.get('/available', protect, authorize('service_partner'), requireApproved, async (req, res) => {
  try {
    const partner = await User.findById(req.user._id);
    const typeFilter = partner.serviceType === 'both'
      ? { $in: ['refurbish', 'recycle'] }
      : partner.serviceType;

    const requests = await ServiceRequest.find({ status: 'pending', type: typeFilter, servicePartner: null })
      .populate('product', 'name category brand model manufacturingYear condition expectedPrice sampleImages');
    res.json({ success: true, requests });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/service/my - service partner's accepted requests
router.get('/my', protect, authorize('service_partner'), requireApproved, async (req, res) => {
  try {
    const requests = await ServiceRequest.find({ servicePartner: req.user._id })
      .populate('product', 'name category brand model manufacturingYear condition expectedPrice sampleImages seller')
      .sort('-updatedAt');
    res.json({ success: true, requests });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/service/:id/accept
router.put('/:id/accept', protect, authorize('service_partner'), requireApproved, async (req, res) => {
  try {
    const request = await ServiceRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (request.status !== 'pending') return res.status(400).json({ success: false, message: 'Already assigned' });

    const partner = await User.findById(req.user._id);
    if (partner.serviceType !== 'both' && partner.serviceType !== request.type) {
      return res.status(403).json({ success: false, message: `You only handle ${partner.serviceType} requests` });
    }

    request.servicePartner = req.user._id;
    request.status = 'accepted';
    await request.save();
    res.json({ success: true, message: 'Request accepted', request });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/service/:id/update-refurbish - update repaired product details
router.put('/:id/update-refurbish', protect, authorize('service_partner'), requireApproved,
  upload.array('repairedImages', 5), async (req, res) => {
  try {
    const request = await ServiceRequest.findOne({ _id: req.params.id, servicePartner: req.user._id });
    if (!request) return res.status(404).json({ success: false, message: 'Not found' });
    if (request.type !== 'refurbish') return res.status(400).json({ success: false, message: 'Not a refurbish request' });

    const images = req.files ? req.files.map(f => `/uploads/${f.filename}`) : [];
    request.repairedDetails = req.body.repairedDetails;
    request.refurbishedPrice = Number(req.body.refurbishedPrice);
    if (images.length) request.repairedImages = images;
    request.notes = req.body.notes;
    request.status = 'in_progress';
    await request.save();

    res.json({ success: true, message: 'Refurbish details updated', request });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/service/:id/complete-refurbish
router.put('/:id/complete-refurbish', protect, authorize('service_partner'), requireApproved, async (req, res) => {
  try {
    const request = await ServiceRequest.findOne({ _id: req.params.id, servicePartner: req.user._id });
    if (!request) return res.status(404).json({ success: false, message: 'Not found' });

    request.status = 'completed';
    request.completedAt = new Date();
    await request.save();

    // Re-list product as verified for resale after refurbish
    await Product.findByIdAndUpdate(request.product, {
      status: 'verified',
      lifecycleDecision: 'resale',
      expectedPrice: request.refurbishedPrice || undefined
    });

    res.json({ success: true, message: 'Refurbish completed. Product re-listed.', request });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/service/:id/upload-recycle - upload recycle confirmation
router.put('/:id/upload-recycle', protect, authorize('service_partner'), requireApproved,
  upload.single('recycleConfirmationDoc'), async (req, res) => {
  try {
    const request = await ServiceRequest.findOne({ _id: req.params.id, servicePartner: req.user._id });
    if (!request) return res.status(404).json({ success: false, message: 'Not found' });
    if (request.type !== 'recycle') return res.status(400).json({ success: false, message: 'Not a recycle request' });

    request.recycleConfirmationDoc = req.file ? `/uploads/${req.file.filename}` : null;
    request.recycleWeight = Number(req.body.recycleWeight) || null;
    request.recycleMethod = req.body.recycleMethod;
    request.notes = req.body.notes;
    request.status = 'completed';
    request.completedAt = new Date();
    await request.save();

    await Product.findByIdAndUpdate(request.product, { status: 'recycle' });
    res.json({ success: true, message: 'Recycle confirmed', request });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
