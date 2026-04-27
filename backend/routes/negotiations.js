const express = require('express');
const router = express.Router();
const Negotiation = require('../models/Negotiation');
const Product = require('../models/Product');
const { protect, authorize } = require('../middleware/auth');

// @POST /api/negotiations/start - buyer starts negotiation
router.post('/start', protect, authorize('buyer'), async (req, res) => {
  try {
    const { productId, offerPrice, message } = req.body;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    if (!['verified', 'negotiation'].includes(product.status)) {
      return res.status(400).json({ success: false, message: 'Product not available for negotiation' });
    }

    let negotiation = await Negotiation.findOne({ product: productId, buyer: req.user._id, status: 'active' });
    if (!negotiation) {
      negotiation = await Negotiation.create({
        product: productId, seller: product.seller, buyer: req.user._id,
        currentOffer: offerPrice,
        messages: [{
          sender: req.user._id, senderRole: 'buyer',
          offerPrice, message: message || `Offer: ₹${offerPrice}`,
          type: 'offer'
        }]
      });
      product.status = 'negotiation';
      await product.save();
    } else {
      negotiation.messages.push({
        sender: req.user._id, senderRole: 'buyer',
        offerPrice, message: message || `Offer: ₹${offerPrice}`,
        type: 'offer'
      });
      negotiation.currentOffer = offerPrice;
      await negotiation.save();
    }

    await negotiation.populate('seller buyer', 'name email');
    res.json({ success: true, negotiation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/negotiations/my - get all negotiations for current user
router.get('/my', protect, authorize('buyer', 'seller'), async (req, res) => {
  try {
    const filter = req.user.role === 'buyer' ? { buyer: req.user._id } : { seller: req.user._id };
    const negotiations = await Negotiation.find(filter)
      .populate('product', 'name category sampleImages expectedPrice status')
      .populate('seller', 'name email')
      .populate('buyer', 'name email')
      .populate('messages.sender', 'name role')
      .sort('-updatedAt');
    res.json({ success: true, negotiations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/negotiations/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const neg = await Negotiation.findById(req.params.id)
      .populate('product', 'name category sampleImages expectedPrice lifecycleDecision')
      .populate('seller', 'name email phone')
      .populate('buyer', 'name email')
      .populate('messages.sender', 'name role');
    if (!neg) return res.status(404).json({ success: false, message: 'Negotiation not found' });

    const isParty = neg.seller._id.equals(req.user._id) || neg.buyer._id.equals(req.user._id) || req.user.role === 'admin';
    if (!isParty) return res.status(403).json({ success: false, message: 'Not authorized' });

    res.json({ success: true, negotiation: neg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @POST /api/negotiations/:id/message - send message or counter offer
router.post('/:id/message', protect, authorize('buyer', 'seller'), async (req, res) => {
  try {
    const { message, offerPrice, type } = req.body;
    const neg = await Negotiation.findById(req.params.id);
    if (!neg) return res.status(404).json({ success: false, message: 'Negotiation not found' });
    if (neg.status !== 'active') return res.status(400).json({ success: false, message: 'Negotiation is closed' });

    const role = neg.seller.equals(req.user._id) ? 'seller' : 'buyer';

    neg.messages.push({
      sender: req.user._id, senderRole: role,
      offerPrice: offerPrice || null,
      message, type: type || (offerPrice ? 'counter_offer' : 'message')
    });
    if (offerPrice) neg.currentOffer = offerPrice;
    await neg.save();

    await neg.populate('messages.sender', 'name role');
    res.json({ success: true, negotiation: neg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/negotiations/:id/accept
router.put('/:id/accept', protect, authorize('seller'), async (req, res) => {
  try {
    const neg = await Negotiation.findById(req.params.id);
    if (!neg || !neg.seller.equals(req.user._id)) return res.status(404).json({ success: false, message: 'Not found' });

    neg.status = 'accepted';
    neg.finalPrice = neg.currentOffer;
    neg.messages.push({ sender: req.user._id, senderRole: 'seller', message: 'Offer Accepted!', type: 'accept' });
    await neg.save();

    const product = await Product.findById(neg.product);
    product.agreedPrice = neg.finalPrice;
    product.buyer = neg.buyer;
    await product.save();

    res.json({ success: true, message: 'Offer accepted!', negotiation: neg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @PUT /api/negotiations/:id/reject
router.put('/:id/reject', protect, authorize('seller'), async (req, res) => {
  try {
    const neg = await Negotiation.findById(req.params.id);
    if (!neg || !neg.seller.equals(req.user._id)) return res.status(404).json({ success: false, message: 'Not found' });

    neg.status = 'rejected';
    neg.messages.push({ sender: req.user._id, senderRole: 'seller', message: 'Offer Rejected.', type: 'reject' });
    await neg.save();
    res.json({ success: true, message: 'Offer rejected', negotiation: neg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
