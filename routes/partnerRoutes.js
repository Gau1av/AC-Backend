const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const PartnerAccount = require('../models/PartnerAccount');

const JWT_SECRET = process.env.JWT_SECRET || 'chintu_partner_secret_key_2026_secure';

// ==========================================
// 1. PARTNER SIGN UP (Unique User ID + Password)
// POST /api/partner/signup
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

    // Check if User ID already exists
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
      data: {
        userId: newPartner.userId,
        fullName: newPartner.fullName
      }
    });
  } catch (err) {
    console.error('Partner Signup Error:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Signup karne me problem aayi.'
    });
  }
});

// ==========================================
// 2. PARTNER SIGN IN
// POST /api/partner/login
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

module.exports = router;