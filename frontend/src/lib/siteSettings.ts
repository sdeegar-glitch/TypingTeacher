// Settings the admin panel can change on the live site without a rebuild.
import { useEffect, useState } from 'react';
import { API_URL } from './api';
import { CONTACT_EMAIL, X_URL } from './social';

export interface SiteSettings {
  maintenanceMode: boolean;
  contactEmail: string;
  xUrl: string;
}

// Used for prerendered pages, and whenever the API can't be reached: the site
// stays open and shows the built-in contact details.
const DEFAULTS: SiteSettings = { maintenanceMode: false, contactEmail: CONTACT_EMAIL, xUrl: X_URL };

let request: Promise<SiteSettings> | null = null;

function load(): Promise<SiteSettings> {
  request ??= fetch(`${API_URL}/api/settings/public`)
    .then(res => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .then(json => ({
      maintenanceMode: json.maintenanceMode === true,
      contactEmail: json.contactEmail || DEFAULTS.contactEmail,
      xUrl: json.xUrl || DEFAULTS.xUrl,
    }))
    .catch(() => DEFAULTS);
  return request;
}

export function useSiteSettings(): SiteSettings {
  const [settings, setSettings] = useState(DEFAULTS);
  useEffect(() => {
    let live = true;
    void load().then(s => { if (live) setSettings(s); });
    return () => { live = false; };
  }, []);
  return settings;
}
