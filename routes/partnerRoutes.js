const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const PartnerAccount = require('../models/PartnerAccount');
const PartnerProduct = require('../models/PartnerProduct');

const JWT_SECRET = process.env.JWT_SECRET || 'chintu_partner_secret_key_2026_secure';

// ==========================================
// 🔒 MIDDLEWARE: Verify Partner JWT Token
// ==========================================
const verifyPartnerToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Please sign in again.'
    });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.partner = decoded; // { id, userId, role }
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Session expired. Please sign in again.'
    });
  }
};

// ==========================================
// 1. PARTNER SIGN UP (POST /api/partner/signup)
// ==========================================
router.post('/signup', async (req, res) => {
  try {
    const { userId, password, fullName, phone, city, serviceCategory } = req.body;

    if (!userId || !password) {
      return res.status(400).json({
        success: false,
        message: 'Unique User ID and Password are required.'
      });
    }

    const cleanUserId = userId.trim().toLowerCase();
    const existing = await PartnerAccount.findOne({ userId: cleanUserId });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'This User ID is already taken. Please choose another unique ID.'
      });
    }

    const newPartner = new PartnerAccount({
      userId: cleanUserId,
      password: password.trim(),
      fullName: (fullName || '').trim(),
      phone: (phone || '').trim(),
      city: (city || '').trim(),
      serviceCategory: serviceCategory || 'AC Services'
    });

    await newPartner.save();

    return res.status(201).json({
      success: true,
      message: 'Account created successfully! Please sign in now.',
      data: { userId: newPartner.userId, fullName: newPartner.fullName }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 2. PARTNER SIGN IN (POST /api/partner/login)
// ==========================================
router.post('/login', async (req, res) => {
  try {
    const { userId, password } = req.body;

    if (!userId || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please enter both User ID and Password.'
      });
    }

    const partner = await PartnerAccount.findOne({
      userId: userId.trim().toLowerCase()
    });

    if (!partner || partner.password !== password.trim()) {
      return res.status(401).json({
        success: false,
        message: 'Invalid User ID or Password.'
      });
    }

    if (partner.status === 'Suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended by the Admin.'
      });
    }

    const token = jwt.sign(
      { id: partner._id, userId: partner.userId, role: 'partner' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful!',
      token,
      partner: {
        id: partner._id,
        userId: partner.userId,
        fullName: partner.fullName,
        phone: partner.phone,
        city: partner.city,
        serviceCategory: partner.serviceCategory,
        status: partner.status
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 3. UPDATE PARTNER SETTINGS (PUT /api/partner/settings)
// ==========================================
router.put('/settings', verifyPartnerToken, async (req, res) => {
  try {
    const { fullName, phone, city, serviceCategory } = req.body;

    const updatedPartner = await PartnerAccount.findByIdAndUpdate(
      req.partner.id,
      {
        $set: {
          fullName: (fullName || '').trim(),
          phone: (phone || '').trim(),
          city: (city || '').trim(),
          serviceCategory: (serviceCategory || 'AC Services').trim()
        }
      },
      { new: true }
    );

    if (!updatedPartner) {
      return res.status(404).json({ success: false, message: 'Partner account not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Settings saved successfully!',
      partner: {
        id: updatedPartner._id,
        userId: updatedPartner.userId,
        fullName: updatedPartner.fullName,
        phone: updatedPartner.phone,
        city: updatedPartner.city,
        serviceCategory: updatedPartner.serviceCategory,
        status: updatedPartner.status
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 4. PUBLIC: GET ALL PARTNER PRODUCTS FOR HOME PAGE
// GET /api/partner/products/public
// ==========================================
router.get('/products/public', async (req, res) => {
  try {
    const products = await PartnerProduct.find()
      .populate('partner', 'fullName city phone')
      .sort({ createdAt: -1 })
      .limit(12);

    return res.status(200).json({
      success: true,
      count: products.length,
      data: products
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 5. PARTNER PRODUCTS CRUD
// ==========================================

// GET /api/partner/products - Get logged-in partner's products
router.get('/products', verifyPartnerToken, async (req, res) => {
  try {
    const products = await PartnerProduct.find({ partner: req.partner.id }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, count: products.length, data: products });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/partner/products - Add new product (with imageUrl support)
router.post('/products', verifyPartnerToken, async (req, res) => {
  try {
    const { name, category, price, description, imageUrl } = req.body;

    if (!name || price === undefined || price === '') {
      return res.status(400).json({
        success: false,
        message: 'Product name and price are required.'
      });
    }

    const newProduct = new PartnerProduct({
      partner: req.partner.id,
      partnerUserId: req.partner.userId,
      name: name.trim(),
      category: category || 'AC Spare Parts',
      price: Number(price),
      description: (description || '').trim(),
      imageUrl: imageUrl || ''
    });

    await newProduct.save();

    return res.status(201).json({
      success: true,
      message: 'Product added successfully!',
      data: newProduct
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/partner/products/:id - Delete own product
router.delete('/products/:id', verifyPartnerToken, async (req, res) => {
  try {
    const deleted = await PartnerProduct.findOneAndDelete({
      _id: req.params.id,
      partner: req.partner.id
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Product deleted successfully!'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;