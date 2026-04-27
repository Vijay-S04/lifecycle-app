const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const User = require('../models/User');
const Product = require('../models/Product');
const { protect, authorize } = require('../middleware/auth');

// @POST /api/reviews
router.post('/', protect, authorize('buyer', 'seller'), async (req, res) => {
  try {
    const { productId, technicianId, rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) return res.status(400).json({ success: false, message: 'Rating must be 1-5' });

    const existing = await Review.findOne({ product: productId, reviewer: req.user._id });
    if (existing) return res.status(400).json({ success: false, message: 'Already reviewed' });

    const review = await Review.create({
      product: productId, technician: technicianId,
      reviewer: req.user._id, reviewerRole: req.user.role,
      rating, comment
    });

    // Recalculate trust score
    const allReviews = await Review.find({ technician: technicianId });
    const avg = allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length;
    await User.findByIdAndUpdate(technicianId, {
      trustScore: Math.round(avg * 10) / 10,
      totalRatings: allReviews.length
    });

    res.status(201).json({ success: true, review });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/reviews/technician/:id
router.get('/technician/:id', protect, async (req, res) => {
  try {
    const reviews = await Review.find({ technician: req.params.id })
      .populate('reviewer', 'name role')
      .populate('product', 'name')
      .sort('-createdAt');
    res.json({ success: true, reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
