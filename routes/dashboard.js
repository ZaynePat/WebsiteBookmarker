const express = require('express');
const router = express.Router();
const db = require('../db');

// Read (Dashboard View)
router.get('/', (req, res, next) => {
  console.log('[Route] GET /dashboard');
  db.listItems((err, items) => {
    if (err) {
      console.error('[Route] Error listing items:', err.message);
      return next(err);
    }
    // For each item, fetch its URLs
    let remaining = items.length;
    if (remaining === 0) {
      console.log('[Route] Rendering dashboard with 0 items');
      return res.render('dashboard', { items });
    }
    items.forEach((item) => {
      db.listItemUrls(item.id, (e2, urls) => {
        item.urls = urls || [];
        remaining -= 1;
        if (remaining === 0) {
          console.log('[Route] Rendering dashboard with', items.length, 'items');
          res.render('dashboard', { items });
        }
      });
    });
  });
});

// Create (Show Form)
router.get('/add', (_req, res) => {
  console.log('[Route] GET /dashboard/add');
  res.render('form', { item: {}, action: '/dashboard/add' });
});

// Create (Submit Form)
router.post('/add', (req, res, next) => {
  console.log('[Route] POST /dashboard/add received:', req.body);
  const { name, url, urls } = req.body;
  
  if (!name) {
    console.log('[Route] Missing name, redirecting');
    return res.redirect('/dashboard/add');
  }
  
  db.createItem(name, url, (err, item) => {
    if (err) {
      console.error('[Route] Error creating item:', err.message);
      return next(err);
    }
    // Support multiple URLs via textarea (newline or comma separated)
    let extraUrls = [];
    if (typeof urls === 'string' && urls.trim()) {
      extraUrls = urls
        .split(/\r?\n|,/)
        .map(s => s.trim())
        .filter(s => s.length > 0);
    }
    // If provided single url and no urls field, ensure we don't duplicate
    extraUrls = extraUrls.filter(u => u !== (url || '').trim());

    db.addItemUrls(item.id, extraUrls, (e3) => {
      if (e3) console.error('[Route] Error adding item urls:', e3.message);
      console.log('[Route] Item created successfully with', extraUrls.length, 'extra urls');
      res.redirect('/dashboard');
    });
  });
});

// Update (Show Form)
router.get('/edit/:id', (req, res, next) => {
  console.log('[Route] GET /dashboard/edit/:id', req.params.id);
  db.findItem(req.params.id, (err, item) => {
    if (err) {
      console.error('[Route] Error finding item:', err.message);
      return next(err);
    }
    if (!item) {
      console.log('[Route] Item not found, redirecting');
      return res.redirect('/dashboard');
    }
    db.listItemUrls(item.id, (_e2, urls) => {
      item.urls = urls || [];
      const urlsText = item.urls.map(u => u.url).join('\n');
      console.log('[Route] Rendering edit form for item with', item.urls.length, 'urls');
      res.render('form', { item: { ...item, urlsText }, action: '/dashboard/edit/' + item.id });
    });
  });
});

// Update (Submit Form)
router.post('/edit/:id', (req, res, next) => {
  console.log('[Route] POST /dashboard/edit/:id', req.params.id, 'with data:', req.body);
  const { name, url, urls } = req.body;
  
  if (!name) {
    console.log('[Route] Missing name, redirecting');
    return res.redirect('/dashboard');
  }
  
  db.updateItem(req.params.id, name, url, (err) => {
    if (err) {
      console.error('[Route] Error updating item:', err.message);
      return next(err);
    }
    let extraUrls = [];
    if (typeof urls === 'string' && urls.trim()) {
      extraUrls = urls
        .split(/\r?\n|,/)
        .map(s => s.trim())
        .filter(s => s.length > 0);
    }
    // Normalize: unique, and exclude primary url
    const primary = (url || '').trim();
    const uniqueUrls = Array.from(new Set(extraUrls)).filter(u => u !== primary);

    // Replace: delete all existing URLs for item, then add submitted set
    db.deleteAllItemUrls(req.params.id, (delErr) => {
      if (delErr) {
        console.error('[Route] Error deleting existing item urls:', delErr.message);
        // continue to add to avoid blocking user save
      }
      db.addItemUrls(req.params.id, uniqueUrls, (addErr) => {
        if (addErr) console.error('[Route] Error adding item urls:', addErr.message);
        console.log('[Route] Item updated; urls replaced with', uniqueUrls.length, 'entries');
        res.redirect('/dashboard');
      });
    });
  });
});

// Delete
router.post('/delete/:id', (req, res, next) => {
  console.log('[Route] POST /dashboard/delete/:id', req.params.id);
  // Explicitly delete additional URLs first to ensure cleanup even if FK/PRAGMA isn't enforced
  db.deleteAllItemUrls(req.params.id, (delErr) => {
    if (delErr) {
      console.error('[Route] Error deleting item URLs:', delErr.message);
      // Continue anyway to delete the item
    }
    db.deleteItem(req.params.id, (err) => {
      if (err) {
        console.error('[Route] Error deleting item:', err.message);
        return next(err);
      }
      console.log('[Route] Item and associated URLs deleted');
      res.redirect('/dashboard');
    });
  });
});

module.exports = router;
