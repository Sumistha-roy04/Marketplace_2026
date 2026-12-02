import User from '../models/User.js';
import mongoose from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateToken } from '../utils/tokenUtils.js';

const throwError = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

// Register new user with duplicate email check
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (await User.findOne({ email })) {
    throwError('Email address is already registered', 400);
  }

  const user = new User({ name, email, password, phone });
  await user.save();

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    token: generateToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
    },
  });
});

// Authenticate user and return JWT token
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throwError('Email and password are required', 400);
  }

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    throwError('Invalid email or password', 401);
  }

  if (user.isActive === false) {
    throwError('This account has been suspended. Contact support for help.', 403);
  }

  res.status(200).json({
    success: true,
    message: 'Login successful',
    token: generateToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

// Fetch authenticated user's profile
const getUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throwError('User profile not found', 404);
  res.status(200).json({ success: true, user });
});

// Update user profile information
const updateUserProfile = asyncHandler(async (req, res) => {
  const { name, phone, address, avatar } = req.body;

  const user = await User.findByIdAndUpdate(
    req.userId,
    { name, phone, address, avatar, updatedAt: Date.now() },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    user,
  });
});

// Retrieve all users (admin operation)
const getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select('-password');
  res.status(200).json({ success: true, users });
});

// Add new address to user profile
const addAddress = asyncHandler(async (req, res) => {
  const { name, email, phone, street, city, state, zipCode, country, isDefault } = req.body;

  const user = await User.findById(req.userId);
  if (!user) throwError('User not found', 404);

  // If marking as default, unmark all others
  if (isDefault) {
    user.address.forEach(addr => addr.isDefault = false);
  }

  user.address.push({
    _id: new mongoose.Types.ObjectId(),
    name,
    email,
    phone,
    street,
    city,
    state,
    zipCode,
    country,
    isDefault: isDefault || user.address.length === 0,
  });

  await user.save();
  res.status(201).json({
    success: true,
    message: 'Address added successfully',
    addresses: user.address,
  });
});

// Get all user addresses
const getAddresses = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throwError('User not found', 404);
  res.status(200).json({ success: true, addresses: user.address });
});

// Update specific address
const updateAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;
  const { name, email, phone, street, city, state, zipCode, country, isDefault } = req.body;

  const user = await User.findById(req.userId);
  if (!user) throwError('User not found', 404);

  const address = user.address.id(addressId);
  if (!address) throwError('Address not found', 404);

  // If marking as default, unmark all others
  if (isDefault) {
    user.address.forEach(addr => addr.isDefault = false);
  }

  address.name = name || address.name;
  address.email = email || address.email;
  address.phone = phone || address.phone;
  address.street = street || address.street;
  address.city = city || address.city;
  address.state = state || address.state;
  address.zipCode = zipCode || address.zipCode;
  address.country = country || address.country;
  address.isDefault = isDefault !== undefined ? isDefault : address.isDefault;

  await user.save();
  res.status(200).json({
    success: true,
    message: 'Address updated successfully',
    addresses: user.address,
  });
});

// Delete specific address
const deleteAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;

  const user = await User.findById(req.userId);
  if (!user) throwError('User not found', 404);

  const address = user.address.id(addressId);
  if (!address) throwError('Address not found', 404);

  user.address.pull(addressId);

  // Set first address as default if none is default
  if (user.address.length > 0 && !user.address.some(a => a.isDefault)) {
    user.address[0].isDefault = true;
  }

  await user.save();
  res.status(200).json({
    success: true,
    message: 'Address deleted successfully',
    addresses: user.address,
  });
});

// Set address as default
const setDefaultAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;

  const user = await User.findById(req.userId);
  if (!user) throwError('User not found', 404);

  const address = user.address.id(addressId);
  if (!address) throwError('Address not found', 404);

  user.address.forEach(addr => addr.isDefault = false);
  address.isDefault = true;

  await user.save();
  res.status(200).json({
    success: true,
    message: 'Default address updated',
    addresses: user.address,
  });
});

export { registerUser, loginUser, getUserProfile, updateUserProfile, getAllUsers, addAddress, getAddresses, updateAddress, deleteAddress, setDefaultAddress };