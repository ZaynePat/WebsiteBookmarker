const express = require('express');
const router = express.Router();
const db = require('../db');

// Health check
router.get('/health', (_req, res) => {
  res.json({ ok: true });
});

// List monitored sites (local db)
router.get('/monitored', async (_req, res, next) => {
  try {
    const sites = await db.listMonitored();
    res.json(sites);
  } catch (err) {
    next(err);
  }
});

// Add a monitored site (url + optional note)
router.post('/monitored', async (req, res, next) => {
  try {
    const url = (req.body.url || '').trim();
    const note = (req.body.note || '').trim();
    if (!url) return res.status(400).json({ error: 'url is required' });
    const id = await db.addMonitored(url, note || null);
    res.status(201).json({ id, url, note: note || null });
  } catch (err) {
    // If UNIQUE constraint hit, treat as already exists
    if (err && err.code === 'SQLITE_CONSTRAINT') {
      return res.status(409).json({ error: 'url already monitored' });
    }
    next(err);
  }
});

// Delete a monitored site
router.delete('/monitored/:id', async (req, res, next) => {
  try {
    const existing = await db.findMonitored(req.params.id);
    if (!existing) return res.status(404).json({ error: 'not found' });
    await db.removeMonitored(req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// Query Urlhaus API for a URL
router.post('/urlhaus/query', async (req, res, next) => {
  try {
    const url = (req.body.url || '').trim();
    if (!url) return res.status(400).json({ error: 'url is required' });

    const apiKey = process.env.URLHAUS_AUTH_KEY || process.env.URLHAUS_API_KEY || process.env.URLHAUS_KEY;
    if (!apiKey) return res.status(500).json({ error: 'URLHaus auth key not configured' });

    const response = await fetch('https://urlhaus-api.abuse.ch/v1/url/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'API-KEY': apiKey,
      },
      body: JSON.stringify({ url }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: 'urlhaus error', detail: data });
    }

    res.json(data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
