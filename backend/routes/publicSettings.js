import express from 'express';
import { supabase } from '../supabaseClient.js';

const router = express.Router();

// Settings that are safe to expose without admin auth — an explicit
// allow-list, since not every app_settings row is meant for the public.
const PUBLIC_KEYS = ['mistakeHandling', 'maintenanceMode', 'contactEmail', 'xUrl'];

// GET /api/settings/public — read-only, used by the website.
router.get('/public', async (req, res) => {
  const { data, error } = await supabase.from('app_settings').select('key, value').in('key', PUBLIC_KEYS);
  if (error) return res.status(500).json({ error: error.message });
  const settings = {};
  for (const row of data || []) settings[row.key] = row.value;
  res.json({
    mistakeHandling: settings.mistakeHandling === 'strict' ? 'strict' : 'lenient',
    maintenanceMode: settings.maintenanceMode === 'true',
    contactEmail: settings.contactEmail || '',
    xUrl: settings.xUrl || '',
  });
});

export default router;
