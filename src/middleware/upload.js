const multer = require('multer');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..', '..', 'public', 'uploads');

function ensure(dir) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
  return full;
}

function makeStorage(folder) {
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, ensure(folder)),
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
  storage: makeStorage('ids'),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 2 }
});

const accessoryUpload = multer({
  storage: makeStorage('accessories'),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }
});

module.exports = { listingUpload, idUpload, accessoryUpload };
