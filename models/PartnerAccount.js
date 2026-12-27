const mongoose = require('mongoose');

const partnerAccountSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, 'Unique User ID is required'],
      unique: true,
      trim: true,
      lowercase: true
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [4, 'Password must be at least 4 characters']
    },
    fullName: {
      type: String,
      trim: true,
      default: 'Partner Technician'
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    city: {
      type: String,
      trim: true,
      default: ''
    },
    serviceCategory: {
      type: String,
      default: 'AC Services'
    },
    status: {
      type: String,
      enum: ['Active', 'Suspended'],
      default: 'Active'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('PartnerAccount', partnerAccountSchema);