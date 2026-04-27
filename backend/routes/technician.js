const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const TechnicianReport = require('../models/TechnicianReport');
const ServiceRequest = require('../models/ServiceRequest');
const User = require('../models/User');
const Settings = require('../models/Settings');
const { protect, authorize, requireApproved } = require('../middleware/auth');
const upload = require('../middleware/upload');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Combined upload middleware for reports
const reportStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', file.fieldname === 'realVideos' ? 'videos' : '');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    if (file.fieldname === 'realVideos') {
      cb(null, `video_${Date.now()}_${Math.random().toString(36).substr(2,9)}${ext}`);
    } else {
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    }
  }
});
const reportUpload = multer({
  storage: reportStorage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'realImages') {
      const allowed = /jpeg|jpg|png|gif|webp/i;
      if (allowed.test(file.mimetype)) cb(null, true);
      else cb(new Error('Only image files are allowed!'), false);
    } else if (file.fieldname === 'realVideos') {
      if (file.mimetype.startsWith('video/')) cb(null, true);
      else cb(new Error('Only video files allowed'), false);
    } else {
      cb(new Error('Unexpected field'), false);
    }
  }
});

// @GET /api/technician/assignments
router.get('/assignments', protect, authorize('technician'), requireApproved, async (req, res) => {
  try {
    const products = await Product.find({
      assignedTechnician: req.user._id,
      status: { $in: ['verification_in_progress', 'verified'] }
    }).populate('seller', 'name email phone address upiId');
    res.json({ success: true, products });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/technician/report/:productId
router.get('/report/:productId', protect, authorize('technician'), requireApproved, async (req, res) => {
  try {
    const report = await TechnicianReport.findOne({
      product: req.params.productId,
      technician: req.user._id
    });
    res.json({ success: true, report });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @POST /api/technician/report/:productId
router.post('/report/:productId', protect, authorize('technician'), requireApproved, (req, res, next) => {
  reportUpload.fields([{ name: 'realImages', maxCount: 10 }, { name: 'realVideos', maxCount: 3 }])(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, message: err.message });
    next();
  });
}, async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.productId, assignedTechnician: req.user._id });
    if (!product) return res.status(404).json({ success: false, message: 'Assignment not found' });

    const { condition, estimatedPrice, notes, defects, lifecycleDecision } = req.body;
    const imageFiles = (req.files && req.files['realImages']) || [];
    const videoFiles = (req.files && req.files['realVideos']) || [];
    const images = imageFiles.map(f => `/uploads/${f.filename}`);
    const videos = videoFiles.map(f => `/uploads/videos/${f.filename}`);

    const autoRec = Product.determineLifecycle(product.manufacturingYear, product.condition, condition);
    const finalDecision = lifecycleDecision || autoRec;

    let report = await TechnicianReport.findOne({ product: product._id, technician: req.user._id });
    if (report) {
      Object.assign(report, {
        realImages: images.length ? images : report.realImages,
        realVideos: videos.length ? videos : report.realVideos,
        condition, estimatedPrice: Number(estimatedPrice), notes,
        defects: defects ? JSON.parse(defects) : [],
        recommendation: autoRec, lifecycleDecision: finalDecision
      });
    } else {
      report = new TechnicianReport({
        product: product._id, technician: req.user._id,
        realImages: images, realVideos: videos, condition,
        estimatedPrice: Number(estimatedPrice), notes,
        defects: defects ? JSON.parse(defects) : [],
        recommendation: autoRec, lifecycleDecision: finalDecision
      });
    }
    await report.save();
    res.json({ success: true, message: 'Report saved', report });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/technician/report/:productId/submit
router.put('/report/:productId/submit', protect, authorize('technician'), requireApproved, async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.productId, assignedTechnician: req.user._id });
    if (!product) return res.status(404).json({ success: false, message: 'Assignment not found' });

    const report = await TechnicianReport.findOne({ product: product._id, technician: req.user._id });
    if (!report) return res.status(400).json({ success: false, message: 'Save a report first' });

    const feeSetting = await Settings.findOne({ key: 'inspectionFee' });
    const inspectionFee = feeSetting ? feeSetting.value : 0;

    report.isSubmitted = true;
    report.submittedAt = new Date();
    await report.save();

    const finalDecision = report.lifecycleDecision;
    product.lifecycleDecision = finalDecision;
    product.inspectionFee = inspectionFee;
    product.status = finalDecision === 'resale' ? 'verified' :
                     finalDecision === 'refurbish' ? 'refurbish' : 'recycle';
    await product.save();

    if (['refurbish', 'recycle'].includes(finalDecision)) {
      await ServiceRequest.create({ product: product._id, type: finalDecision, status: 'pending' });
    }

    res.json({ success: true, message: `Verification submitted. Decision: ${finalDecision}`, product, report, inspectionFee });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/technician/report/:productId/confirm-payment
router.put('/report/:productId/confirm-payment', protect, authorize('technician'), requireApproved, async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.productId, assignedTechnician: req.user._id });
    if (!product) return res.status(404).json({ success: false, message: 'Assignment not found' });

    const report = await TechnicianReport.findOne({ product: product._id, technician: req.user._id });
    if (!report) return res.status(400).json({ success: false, message: 'Report not found' });

    report.inspectionFeeStatus = 'paid';
    report.inspectionFeePaidAt = new Date();
    await report.save();
    product.inspectionFeeStatus = 'paid';
    product.inspectionFeePaidAt = new Date();
    await product.save();

    res.json({ success: true, message: 'Inspection fee payment confirmed', report });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/technician/profile
router.put('/profile', protect, authorize('technician'), async (req, res) => {
  try {
    const { upiId } = req.body;
    const user = await User.findById(req.user._id);
    if (upiId !== undefined) user.upiId = upiId;
    await user.save();
    res.json({ success: true, message: 'Profile updated', user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
