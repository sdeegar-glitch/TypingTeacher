import { useEffect, useRef, useState } from 'react';
import { API_URL } from '../lib/api';

// Ad network units, served by the API (backend/services/adFrames.js). Being on
// another origin, the ad code cannot read this site's sign-in tokens or touch the
// page, while keeping the cookies it needs to load (allow-same-origin refers to
// the API's origin here). Never serve these frames from the website's own origin.
const FRAME_ORIGIN = new URL(API_URL).origin;
const SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox';

function Frame({ unit, width, height }: { unit: 'banner' | 'rail' | 'native'; width: number | string; height: number }) {
  return (
    <iframe title="Advertisement" src={`${API_URL}/ad-frame/${unit}`} sandbox={SANDBOX} width={width} height={height}
      scrolling="no" className="block border-0 max-w-full" />
  );
}

export function TopBannerAd() {
  return (
    <div className="flex justify-center py-2">
      <Frame unit="banner" width={320} height={50} />
    </div>
  );
}

// Wide screens only, where the rail sits beside the content instead of over it.
// Not mounted otherwise, so no ad is ever loaded hidden.
const RAIL_QUERY = '(min-width: 1640px)';

export function SideRailAd() {
  const [wide, setWide] = useState(() => !!window.matchMedia?.(RAIL_QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia?.(RAIL_QUERY);
    if (!media) return;
    const onChange = () => setWide(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  if (!wide) return null;
  return (
    <div className="fixed right-2 top-20 z-10">
      <Frame unit="rail" width={160} height={600} />
    </div>
  );
}

export function NativeAd() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(1);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== FRAME_ORIGIN || e.source !== ref.current?.querySelector('iframe')?.contentWindow) return;
      const next = Number(e.data?.adHeight);
      if (next > 0) setHeight(Math.min(next, 1200));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div ref={ref} className="w-full max-w-5xl mx-auto px-4 py-4">
      <Frame unit="native" width="100%" height={height} />
    </div>
  );
}
