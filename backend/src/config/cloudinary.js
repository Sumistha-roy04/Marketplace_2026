import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import dotenv from 'dotenv';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB per photo

// Keep files in memory, then stream them to Cloudinary ourselves.
const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) return cb(null, true);
    const error = new Error('Only JPG, PNG and WEBP images are allowed');
    error.status = 400;
    cb(error);
  },
});

const uploadToCloudinary = (file) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'marketplace_products',
        transformation: [{ width: 1000, height: 1000, crop: 'limit' }],
      },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    stream.end(file.buffer);
  });

// Drop-in replacement for multer's `upload.array(field, max)`.
// After it runs, every req.files[i].path holds the Cloudinary URL.
const upload = {
  array: (field, maxCount) => [
    memoryUpload.array(field, maxCount),
    async (req, res, next) => {
      try {
        if (!req.files?.length) return next();
        const results = await Promise.all(req.files.map(uploadToCloudinary));
        req.files.forEach((file, i) => {
          file.path = results[i].secure_url;
          delete file.buffer;
        });
        next();
      } catch (err) {
        next(err);
      }
    },
  ],
};

export { cloudinary, upload };
