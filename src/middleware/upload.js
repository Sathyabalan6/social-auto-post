const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const multer = require('multer');

// Setup uploads folder outside public web root
const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Allowed safe extensions mapped to their canonical MIME type.
// Both fields must agree: an attacker cannot upload an .html/.svg file claiming video/mp4,
// nor a .mp4 file containing HTML/JS bytes with a non-video MIME type.
const EXTENSION_MIME_MAP = new Map([
  ['.mp4', 'video/mp4'],
  ['.mov', 'video/quicktime'],
  ['.avi', 'video/x-msvideo'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.pdf', 'application/pdf']
]);

function isAllowedUpload(originalName, mimetype) {
  const ext = path.extname(String(originalName || '')).toLowerCase();
  const expectedMime = EXTENSION_MIME_MAP.get(ext);
  return Boolean(expectedMime && mimetype === expectedMime);
}

// Multer storage with cryptographically unguessable UUID filenames
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = crypto.randomUUID();
    cb(null, `${unique}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB max
  fileFilter: (_req, file, cb) => {
    if (isAllowedUpload(file.originalname, file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type is not allowed. Only video (MP4/MOV/AVI), image (JPG/PNG/WEBP/GIF), or PDF files with matching extensions are permitted.'));
    }
  }
});

const uploadFields = upload.fields([
  { name: 'media', maxCount: 1 },
  { name: 'media_youtube', maxCount: 1 },
  { name: 'media_x', maxCount: 1 },
  { name: 'media_linkedin', maxCount: 1 },
  { name: 'media_instagram', maxCount: 1 },
  { name: 'media_threads', maxCount: 1 },
  { name: 'media_facebook', maxCount: 1 },
  { name: 'youtube_custom_thumb', maxCount: 1 },
  { name: 'linkedin_doc', maxCount: 1 }
]);

module.exports = {
  uploadDir,
  upload,
  uploadFields,
  isAllowedUpload
};
