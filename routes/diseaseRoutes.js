/**
 * CropMind Disease Detection API Routes
 * Proxies requests to the Python AI inference service (Flask on port 5001)
 */

const express = require('express');
const router = express.Router();
const http = require('http');
const FormData = require('form-data');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const LATEST_SCAN_FILE = path.join(__dirname, '..', 'ai_service', 'latest_scan.json');

// In-memory storage for uploaded images (no disk I/O for temp files)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|bmp|webp/i;
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.test(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, BMP and WebP images are supported.'));
    }
  }
});

const AI_HOST = '127.0.0.1';
const AI_PORT = 5001;
const AI_TIMEOUT_MS = 30000;

let latestDiseaseScan = null;

/** Forward a Buffer to the Python Flask service via multipart/form-data */
function callAiService(endpoint, imageBuffer, originalname, mimetype) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('image', imageBuffer, { filename: originalname, contentType: mimetype });

    const headers = form.getHeaders();
    headers['Content-Length'] = form.getLengthSync();

    const req = http.request({
      hostname: AI_HOST,
      port: AI_PORT,
      path: endpoint,
      method: 'POST',
      headers,
      timeout: AI_TIMEOUT_MS
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(body) });
        } catch {
          reject(new Error('Invalid JSON from AI service'));
        }
      });
    });

    req.on('timeout', () => { req.destroy(); reject(new Error('AI service timeout')); });
    req.on('error', reject);
    form.pipe(req);
  });
}

/** GET /api/disease/health  – check if the AI service is reachable */
router.get('/disease/health', (req, res) => {
  http.get(`http://${AI_HOST}:${AI_PORT}/health`, (aiRes) => {
    let body = '';
    aiRes.on('data', c => body += c);
    aiRes.on('end', () => {
      try { res.json(JSON.parse(body)); }
      catch { res.status(502).json({ status: 'error', message: 'Bad response from AI service' }); }
    });
  }).on('error', (err) => {
    res.status(503).json({ status: 'offline', message: `AI service unreachable: ${err.message}` });
  });
});

/** GET /api/disease/classes  – list all supported disease classes */
router.get('/disease/classes', (req, res) => {
  http.get(`http://${AI_HOST}:${AI_PORT}/classes`, (aiRes) => {
    let body = '';
    aiRes.on('data', c => body += c);
    aiRes.on('end', () => {
      try { res.json(JSON.parse(body)); }
      catch { res.status(502).json({ success: false }); }
    });
  }).on('error', (err) => {
    res.status(503).json({ success: false, error: err.message });
  });
});

/** GET /api/disease/metrics  – model metadata and accuracy note */
router.get('/disease/metrics', (req, res) => {
  http.get(`http://${AI_HOST}:${AI_PORT}/metrics`, (aiRes) => {
    let body = '';
    aiRes.on('data', c => body += c);
    aiRes.on('end', () => {
      try { res.json(JSON.parse(body)); }
      catch { res.status(502).json({ success: false }); }
    });
  }).on('error', (err) => {
    res.status(503).json({ success: false, error: err.message });
  });
});

/** POST /api/disease/predict  – classify a plant leaf image */
router.post('/disease/predict', upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No image uploaded. Send a file in field "image".' });
  }

  try {
    const { status, body } = await callAiService(
      '/predict',
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype
    );
    if (status === 200 && body && body.success) {
      latestDiseaseScan = {
        ...body,
        filename: req.file.originalname,
        scanned_at: new Date().toISOString()
      };
      try {
        fs.writeFileSync(LATEST_SCAN_FILE, JSON.stringify(latestDiseaseScan, null, 2), 'utf8');
      } catch {}
    }
    res.status(status).json(body);
  } catch (err) {
    if (err.message.includes('ECONNREFUSED') || err.message.includes('unreachable')) {
      return res.status(503).json({
        success: false,
        error: 'AI service is not running. Start the Python inference service with: python ai_service/inference.py'
      });
    }
    res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/disease/detect  – alias for /predict (YOLO note included in response) */
router.post('/disease/detect', upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No image file provided.' });
  }
  try {
    const { status, body } = await callAiService(
      '/predict',
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype
    );
    // Add YOLO status note to the response
    if (body.success) {
      body.yolo_status = 'unavailable';
      body.yolo_note = 'YOLO bounding-box detection requires bounding-box annotated training data which is not present in the current dataset. Only image-level classification is available.';
    }
    res.status(status).json(body);
  } catch (err) {
    res.status(503).json({ success: false, error: err.message });
  }
});

/** GET /api/disease/latest  – returns the most recent leaf disease classification */
router.get('/disease/latest', (req, res) => {
  let scan = latestDiseaseScan;
  if (!scan && fs.existsSync(LATEST_SCAN_FILE)) {
    try {
      scan = JSON.parse(fs.readFileSync(LATEST_SCAN_FILE, 'utf8'));
    } catch {}
  }
  if (!scan) {
    return res.json({
      success: true,
      has_scan: false,
      message: 'No plant leaf image has been scanned on the website yet.'
    });
  }
  res.json({
    success: true,
    has_scan: true,
    ...scan
  });
});

module.exports = router;
