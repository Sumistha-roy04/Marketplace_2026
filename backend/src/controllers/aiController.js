// AI endpoints. Inputs are validated here; the model call lives in services/aiService.js.
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  aiEnabled,
  draftListingFromImage,
  toAIError,
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
} from '../services/aiService.js';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

const DATA_URL = /^data:(image\/[a-z+]+);base64,([A-Za-z0-9+/=]+)$/;

// Accepts "data:image/jpeg;base64,...." and returns the parts the API needs
export const parseImageDataUrl = (value) => {
  if (typeof value !== 'string') fail('An image is required');
  const match = DATA_URL.exec(value.trim());
  if (!match) fail('Image must be a base64 data URL');
  const [, mediaType, data] = match;
  if (!ALLOWED_IMAGE_TYPES.includes(mediaType)) fail('Use a JPG, PNG, WEBP or GIF image');
  const bytes = Math.floor((data.length * 3) / 4);
  if (bytes > MAX_IMAGE_BYTES) fail('Image is too large (max 4 MB)', 413);
  return { mediaType, imageBase64: data };
};

export const getAIStatus = (req, res) => {
  res.json({ success: true, enabled: aiEnabled() });
};

export const draftListing = asyncHandler(async (req, res) => {
  const { image, note } = req.body || {};
  const { mediaType, imageBase64 } = parseImageDataUrl(image);
  const cleanNote = typeof note === 'string' ? note.trim().slice(0, 500) : '';

  try {
    const draft = await draftListingFromImage({ imageBase64, mediaType, note: cleanNote });
    res.json({ success: true, draft });
  } catch (err) {
    throw toAIError(err);
  }
});
