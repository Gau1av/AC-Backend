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
        message: 'Unique User ID aur Password dono zaroori hain.'
      });
    }

    const cleanUserId = userId.trim().toLowerCase();
    const existing = await PartnerAccount.findOne({ userId: cleanUserId });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Yeh User ID pehle se li ja chuki hai. Kripya koi dusra unique ID chunein.'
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
      message: 'Account successfully ban gaya! Ab Sign In karein.',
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
        message: 'User ID aur Password enter karein.'
      });
    }

    const partner = await PartnerAccount.findOne({
      userId: userId.trim().toLowerCase()
    });

    if (!partner || partner.password !== password.trim()) {
      return res.status(401).json({
        success: false,
        message: 'Galat User ID ya Password.'
      });
    }

    if (partner.status === 'Suspended') {
      return res.status(403).json({
        success: false,
        message: 'Aapka account Admin dwara suspend kar diya gaya hai.'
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
      return res.status(404).json({ success: false, message: 'Partner account nahi mila.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Settings successfully save ho gayi!',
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
// 4. PARTNER PRODUCTS CRUD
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

// POST /api/partner/products - Add new product
router.post('/products', verifyPartnerToken, async (req, res) => {
  try {
    const { name, category, price, description } = req.body;

    if (!name || price === undefined || price === '') {
      return res.status(400).json({
        success: false,
        message: 'Product name aur price zaroori hain.'
      });
    }

    const newProduct = new PartnerProduct({
      partner: req.partner.id,
      partnerUserId: req.partner.userId,
      name: name.trim(),
      category: category || 'AC Spare Parts',
      price: Number(price),
      description: (description || '').trim()
    });

    await newProduct.save();

    return res.status(201).json({
      success: true,
      message: 'Product successfully add ho gaya!',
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
      return res.status(404).json({ success: false, message: 'Product nahi mila.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Product delete ho gaya!'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;