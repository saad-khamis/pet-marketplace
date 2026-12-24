const multer = require('multer');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..', '..', 'public', 'uploads');

// National ID photos live outside public/, so no URL can reach them directly.
// Only the admin route GET /admin/verifications/:id/photo/:side sends them.
const PRIVATE_ROOT = path.join(__dirname, '..', '..', 'private', 'uploads');
const ID_DIR = path.join(PRIVATE_ROOT, 'ids');

function ensure(dir, root = ROOT) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
  return full;
}

function makeStorage(folder, root) {
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, ensure(folder, root)),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      const safe = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
      cb(null, safe);
    }
  });
}

const ALLOWED = ['.jpg', '.jpeg', '.png', '.webp'];

function imageFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED.includes(ext)) {
    return cb(new Error('الصور لازم تكون بصيغة JPG أو PNG أو WEBP'));
  }
  if (!/^image\//.test(file.mimetype)) {
    return cb(new Error('الملف ده مش صورة'));
  }
  cb(null, true);
}

const listingUpload = multer({
  storage: makeStorage('animals'),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 }
});

const idUpload = multer({
  storage: makeStorage('ids', PRIVATE_ROOT),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 2 }
});

const accessoryUpload = multer({
  storage: makeStorage('accessories'),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }
});

module.exports = { listingUpload, idUpload, accessoryUpload, ID_DIR };
