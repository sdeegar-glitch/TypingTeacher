// Ad pages framed by the website. They are served from the API's origin, not the
// website's: the ad code needs cookies to run, and on this origin it can have
// them without being able to read the website's sign-in tokens or touch its page.
const HOST = 'https://bauval.org';

const page = (body) =>
  `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex">` +
  `<body style="margin:0;overflow:hidden">${body}</body>`;

const banner = (key, width, height) => page(
  `<script>atOptions={key:'${key}',format:'iframe',height:${height},width:${width},params:{}};</script>` +
  `<script data-cfasync="false" src="${HOST}/22/${key}"></script>`,
);

const UNITS = new Map([
  ['banner', banner('a792117208f4576ad073b6312dc3b212', 320, 50)],
  ['rail', banner('fcde44d51218cd5aefb6069faa561772', 160, 600)],
]);

// Replaces the API's default security headers, which forbid framing and hide
// the referrer the ad network checks.
export const AD_FRAME_HEADERS = {
  'Content-Security-Policy': 'frame-ancestors https://fasttypinglab.com http://localhost:5173',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cache-Control': 'public, max-age=3600',
};

export function adFrame(unit) {
  return UNITS.get(unit) ?? null;
}
