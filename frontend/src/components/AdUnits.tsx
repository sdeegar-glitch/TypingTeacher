import { useEffect, useRef, useState } from 'react';

// Ad network units. Each runs in a sandboxed iframe without allow-same-origin:
// the ad script cannot read this site's localStorage (sign-in tokens) or
// redirect the page, and two units cannot overwrite each other's `atOptions`.
const HOST = 'https://bauval.org';
const SANDBOX = 'allow-scripts allow-popups allow-popups-to-escape-sandbox';

const page = (body: string) => `<!doctype html><body style="margin:0;overflow:hidden">${body}</body>`;

const banner = (key: string, width: number, height: number) => page(
  `<script>atOptions={key:'${key}',format:'iframe',height:${height},width:${width},params:{}};</script>` +
  `<script data-cfasync="false" src="${HOST}/22/${key}"></script>`,
);

const NATIVE_KEY = '893bfccfd3ec7a8bea8b78e3f9553971';
const NATIVE = page(
  `<script async data-cfasync="false" src="${HOST}/21/${NATIVE_KEY}"></script>` +
  `<div id="container-${NATIVE_KEY}"></div>` +
  `<script>new ResizeObserver(function(){parent.postMessage({adHeight:document.body.scrollHeight},'*')}).observe(document.body)</script>`,
);

function Frame({ srcDoc, width, height }: { srcDoc: string; width: number | string; height: number }) {
  return (
    <iframe title="Advertisement" srcDoc={srcDoc} sandbox={SANDBOX} width={width} height={height}
      scrolling="no" className="block border-0 max-w-full" />
  );
}

export function TopBannerAd() {
  return (
    <div className="flex justify-center py-2">
      <Frame srcDoc={banner('a792117208f4576ad073b6312dc3b212', 320, 50)} width={320} height={50} />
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
      <Frame srcDoc={banner('fcde44d51218cd5aefb6069faa561772', 160, 600)} width={160} height={600} />
    </div>
  );
}

export function NativeAd() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(1);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== ref.current?.querySelector('iframe')?.contentWindow) return;
      const next = Number(e.data?.adHeight);
      if (next > 0) setHeight(Math.min(next, 1200));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div ref={ref} className="w-full max-w-5xl mx-auto px-4 py-4">
      <Frame srcDoc={NATIVE} width="100%" height={height} />
    </div>
  );
}
