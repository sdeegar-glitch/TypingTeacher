// ─── TELEGRAM AUTO-POST ───────────────────────────────────────────────────────
// Posts a message to the community group/channel whenever a new typing test is
// generated. Configured entirely via environment variables so it degrades to a
// no-op (never throws) when not set up:
//
//   TELEGRAM_BOT_TOKEN     token from @BotFather
//   TELEGRAM_CHAT_ID       the group/channel to post to. For a public group or
//                          channel use its @username (e.g. "@fasttypinglab").
//                          For a private supergroup use its numeric -100… id.
//   TELEGRAM_ADMIN_CHAT_ID optional — your personal Telegram numeric id. When
//                          set, every group post also gets DM'd to you as a
//                          plain-text, WhatsApp-ready copy (WhatsApp has no
//                          public API for posting to Channels, so this is the
//                          fast path: read the DM on your phone, tap the copy
//                          block, paste into your WhatsApp channel).
//                          To get it: DM your own bot once (so it's allowed to
//                          message you back), then DM @userinfobot — it replies
//                          with your numeric user id, which is also your chat id.
//
// Setup: create a bot with @BotFather, add it to the group, and make it an
// admin (bots can only post to groups/channels where they're an admin).

import { getTopReferrers } from './referrals.js';

const SITE = 'https://fasttypinglab.com';

const LANG_INTRO = {
  en: '🆕 New Typing Test Just Dropped!',
  hi: '🆕 नया टाइपिंग टेस्ट आ गया है!',
};

function escapeHtml(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Low-level sender. Returns { skipped } when unconfigured, { ok:true } on
 * success, or { ok:false, error } on failure — never throws.
 * @param {{ text:string, replyMarkup?:object, disablePreview?:boolean, chatId?:string }} opts
 *   chatId overrides the default group/channel target (used for the admin DM).
 */
async function sendMessage({ text, replyMarkup, disablePreview = false, chatId }) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const target = chatId || process.env.TELEGRAM_CHAT_ID;
  if (!token || !target) return { skipped: 'not-configured' };

  const body = {
    chat_id: target,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: disablePreview,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  };

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json().catch(() => ({}));
    if (!json.ok) {
      console.warn('[Telegram] post failed:', json.description || res.status);
      return { ok: false, error: json.description };
    }
    return { ok: true };
  } catch (err) {
    console.warn('[Telegram] post error:', err.message);
    return { ok: false, error: err.message };
  }
}

/** Plain warning DM to the admin. No-op without TELEGRAM_ADMIN_CHAT_ID. */
export async function postAdminAlert(text) {
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!chatId) return { skipped: 'not-configured' };
  return sendMessage({ text: escapeHtml(text), chatId, disablePreview: true });
}

function buildMessage(test) {
  const lang = test.language === 'hi' ? 'hi' : 'en';
  const intro = LANG_INTRO[lang];
  const title = escapeHtml(test.title || 'New Typing Test');
  const bits = [test.category, test.difficulty, test.wordCount ? `${test.wordCount} words` : null]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ');
  const layoutTag = test.layout === 'kruti_dev' ? ' #KrutiDev'
    : test.layout === 'mangal_inscript' ? ' #Mangal' : '';
  const cta = lang === 'hi'
    ? '⌨️ अभी प्रैक्टिस करें और अपनी स्पीड बढ़ाएँ:'
    : '⌨️ Practice now and beat your best WPM:';

  return `${intro}\n\n📝 <b>${title}</b>\n🏷️ ${bits}\n\n${cta}\n\n#TypingTest #FastTypingLab${layoutTag}`;
}

// Converts our Telegram HTML (<b>, <i>, escaped entities) into WhatsApp's
// plain-text markdown (*bold*, _italic_) and appends the link, since WhatsApp
// has no inline buttons — the URL just needs to sit in the text itself.
function toWhatsAppText(html, url, urlLabel) {
  const plain = html
    .replace(/<b>(.*?)<\/b>/gs, '*$1*')
    .replace(/<i>(.*?)<\/i>/gs, '_$1_')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return url ? `${plain}\n\n${urlLabel ? urlLabel + '\n' : ''}${url}` : plain;
}

/**
 * DMs a copy-ready WhatsApp version of a post to the admin's personal Telegram
 * chat. No-op when TELEGRAM_ADMIN_CHAT_ID isn't set. Wrapped in <pre> so a
 * single tap on the message copies the whole block on Telegram mobile.
 */
async function sendWhatsAppCopyToAdmin(whatsappText, label) {
  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!adminChatId) return;
  const text = `📋 <b>Copy for WhatsApp — ${escapeHtml(label)}</b>\n<i>Tap the block below to copy, then paste into your WhatsApp channel.</i>\n\n<pre>${escapeHtml(whatsappText)}</pre>`;
  await sendMessage({ text, chatId: adminChatId, disablePreview: true });
}

/**
 * Post a newly generated test to the Telegram community.
 * Safe to call unconditionally — returns quietly when unconfigured or on error.
 * @param {{ slug?:string, title?:string, category?:string, difficulty?:string,
 *           wordCount?:number, language?:string, layout?:string }} test
 */
export async function postTestToTelegram(test) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return { skipped: 'not-configured' };
  if (!test || !test.slug) return { skipped: 'no-slug' };

  const url = `${SITE}/tests/config/${test.slug}`;
  const messageHtml = buildMessage(test);
  const result = await sendMessage({
    text: messageHtml,
    replyMarkup: {
      inline_keyboard: [[
        { text: test.language === 'hi' ? '🚀 टेस्ट दें' : '🚀 Take the Test', url },
      ]],
    },
  });
  if (result.ok) {
    console.log(`[Telegram] Posted new test → ${test.slug}`);
    await sendWhatsAppCopyToAdmin(toWhatsAppText(messageHtml, url), 'New Test');
  }
  return result;
}

const MEDALS = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

/**
 * Post the weekly WPM leaderboard to the community. Keeps the group active with
 * real, competitive content (not just new-test spam) and nudges people back to
 * the site to climb the ranks.
 * @param {Array<{rank:number,user:string,net_wpm:number,accuracy:number}>} rows
 */
export async function postLeaderboardToTelegram(rows) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return { skipped: 'not-configured' };
  if (!Array.isArray(rows) || rows.length === 0) return { skipped: 'no-data' };

  const lines = rows.slice(0, 5).map((r, i) =>
    `${MEDALS[i] || `${i + 1}.`} <b>${escapeHtml(r.user || 'Anonymous')}</b> — ${r.net_wpm} WPM · ${r.accuracy}% acc`
  );

  const text =
    `🏆 <b>Daily WPM Leaderboard</b>\n` +
    `<i>Top typists on FastTypingLab yesterday</i>\n\n` +
    lines.join('\n') +
    `\n\n💪 Think you can beat them? Take a test and climb the ranks!\n#TypingChallenge #FastTypingLab`;

  const leaderboardUrl = `${SITE}/tests`;
  const result = await sendMessage({
    text,
    replyMarkup: { inline_keyboard: [[{ text: '⌨️ Beat the leaderboard', url: leaderboardUrl }]] },
  });
  if (result.ok) {
    console.log('[Telegram] Posted daily leaderboard.');
    await sendWhatsAppCopyToAdmin(toWhatsAppText(text, leaderboardUrl), 'Daily Leaderboard');
  }
  return result;
}

// A rotating pool of engagement polls. Telegram polls are the single biggest
// driver of group activity — one vote surfaces the group in every member's chat
// list and pulls lurkers in. Rotated by ISO-week so the same one doesn't repeat.
const POLLS = [
  { question: '⌨️ What is your target typing speed for govt exams?', options: ['25–30 WPM', '30–35 WPM (SSC/CPCT pass)', '35–40 WPM', '40+ WPM (topper zone)'] },
  { question: '🖥️ Which typing do you practice most?', options: ['English typing', 'Hindi Mangal (Inscript)', 'Hindi Kruti Dev', 'All of them'] },
  { question: '🎯 Which exam are you preparing for?', options: ['SSC CHSL / CGL', 'CPCT (MP)', 'Court / RO-ARO', 'Bank / RRB / Other'] },
  { question: '⏱️ How much do you practice typing daily?', options: ['Less than 15 min', '15–30 min', '30–60 min', 'More than 1 hour'] },
  { question: '😤 What slows your typing down the most?', options: ['Accuracy / mistakes', 'Number row', 'Special symbols', 'Speed under time pressure'] },
  { question: '📈 What is your current typing speed?', options: ['Below 25 WPM', '25–35 WPM', '35–45 WPM', '45+ WPM'] },
];

function isoWeek(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((date - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

/**
 * Post an engagement poll to the community. Rotates through POLLS by ISO week.
 * No-op when Telegram isn't configured. Uses the Bot API sendPoll method.
 */
/**
 * Announce the weekly Live Test. `phase` is 'soon' (sent an hour before) or
 * 'live' (sent as it opens). The page itself derives the schedule and passage
 * from the date, so this post only has to drive people there.
 */
export async function postLiveTestAnnouncement(phase = 'live') {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return { skipped: 'not-configured' };

  const url = `${SITE}/live-test/`;
  const text = phase === 'soon'
    ? `⏰ <b>Live Test starts in 1 hour!</b>\n\n` +
      `Everyone types the <b>same passage</b> at the same time — English, Hindi Mangal and Kruti Dev tracks.\n` +
      `Warm up now and be ready at <b>7:00 PM IST</b>.\n\n#LiveTest #FastTypingLab`
    : `🔴 <b>LIVE NOW — Weekly Typing Test</b>\n\n` +
      `One passage. One hour. Same text for everyone in your track.\n` +
      `Post your WPM in the group and see where you land 👇\n\n#LiveTest #FastTypingLab`;

  const result = await sendMessage({
    text,
    replyMarkup: { inline_keyboard: [[{ text: phase === 'soon' ? '⏰ See this week’s passage' : '🔴 Join the Live Test', url }]] },
  });
  if (result.ok) {
    console.log(`[Telegram] Posted Live Test announcement (${phase}).`);
    await sendWhatsAppCopyToAdmin(toWhatsAppText(text, url), `Live Test (${phase})`);
  }
  return result;
}

/**
 * Monthly shout-out for the people bringing others in. This is the Advocate-tier
 * perk, so it has to actually run — a promised reward that never appears is
 * worse than promising nothing.
 */
export async function postTopReferrersToTelegram() {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return { skipped: 'not-configured' };

  const top = await getTopReferrers(5);
  // Nothing to celebrate yet — stay quiet rather than post an empty leaderboard.
  if (!top.length) return { skipped: 'no-referrers' };

  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  const lines = top
    .map((r, i) => `${medals[i] || '•'} <b>${escapeHtml(r.name)}</b> — ${r.count} friend${r.count === 1 ? '' : 's'}`)
    .join('\n');

  const url = `${SITE}/refer/`;
  const text =
    `🎉 <b>This month's top inviters</b>\n\n${lines}\n\n` +
    `Thank you for growing this community 🙏\n` +
    `Want your name here next month? Grab your invite link below.\n\n#FastTypingLab`;

  const result = await sendMessage({
    text,
    replyMarkup: { inline_keyboard: [[{ text: '🎁 Get your invite link', url }]] },
  });
  if (result.ok) {
    console.log(`[Telegram] Posted top referrers (${top.length}).`);
    await sendWhatsAppCopyToAdmin(toWhatsAppText(text, url), 'Top referrers');
  }
  return result;
}

/**
 * DMs the weekly SEO/content audit report to the admin only — this is an
 * internal findings report, not community content, so it never touches the
 * public group/channel (uses chatId directly, not sendMessage's default
 * TELEGRAM_CHAT_ID target). No-op when TELEGRAM_ADMIN_CHAT_ID isn't set.
 * @param {{ranAt:string, mechanical:object, examClaims:object, blogQuality:object}} report
 */
export async function postSeoAuditToTelegram(report) {
  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!adminChatId) return { skipped: 'not-configured' };

  const { mechanical, examClaims, blogQuality } = report;
  const mechIssues = mechanical.findings || [];
  const claimIssues = examClaims.findings || [];
  const blogIssues = blogQuality.findings || [];
  const totalIssues = mechIssues.length + claimIssues.length + blogIssues.length;

  let text = `🔍 <b>Weekly SEO Audit</b>\n${new Date(report.ranAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}\n\n`;

  text += `<b>Mechanical</b> — ${mechanical.checked || 0} page(s) checked, ${mechIssues.length} issue(s)\n`;
  if (mechIssues.length) {
    text += mechIssues.slice(0, 10).map(f => `• ${escapeHtml(f.url.replace(SITE, ''))} — ${escapeHtml(f.issue)}`).join('\n') + '\n';
    if (mechIssues.length > 10) text += `…and ${mechIssues.length - 10} more\n`;
  }

  text += `\n<b>Exam claims</b> — ${examClaims.checked || 0}/${examClaims.total || 0} in rotation, ${claimIssues.length} flagged\n`;
  if (claimIssues.length) {
    text += claimIssues.map(f => `• <b>${escapeHtml(f.exam)}</b> (${f.verdict}): ${escapeHtml(f.detail)}`).join('\n') + '\n';
  }

  text += `\n<b>Content quality</b> — ${blogQuality.checked || 0}/${blogQuality.total || 0} in rotation, ${blogIssues.length} flagged\n`;
  if (blogIssues.length) {
    text += blogIssues.map(f => `• <b>${escapeHtml(f.post)}</b>: ${escapeHtml(f.detail)}`).join('\n') + '\n';
  }

  if (totalIssues === 0) text += `\nNothing flagged this run. ✅`;

  // Telegram caps messages at 4096 chars -- stay well under it rather than
  // risk the API rejecting the whole report over a long findings list.
  if (text.length > 3800) text = text.slice(0, 3800) + '\n…(truncated, see server logs for the rest)';

  const result = await sendMessage({ text, chatId: adminChatId, disablePreview: true });
  if (result.ok) console.log(`[Telegram] Posted SEO audit to admin (${totalIssues} issue(s)).`);
  return result;
}

export async function postPollToTelegram() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return { skipped: 'not-configured' };

  const poll = POLLS[isoWeek() % POLLS.length];
  const body = {
    chat_id: chatId,
    question: poll.question,
    options: JSON.stringify(poll.options),
    is_anonymous: true,
    allows_multiple_answers: false,
  };

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendPoll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json().catch(() => ({}));
    if (!json.ok) {
      console.warn('[Telegram] poll failed:', json.description || res.status);
      return { ok: false, error: json.description };
    }
    console.log('[Telegram] Posted poll:', poll.question);
    // WhatsApp Channels support native polls too, but there's no API to post one —
    // DM the admin the question + options as plain text to recreate manually.
    const whatsappPollText = `${poll.question}\n\n${poll.options.map((o, i) => `${i + 1}) ${o}`).join('\n')}\n\n(Recreate this as a WhatsApp poll, or post as a text question.)`;
    await sendWhatsAppCopyToAdmin(whatsappPollText, 'Weekly Poll');
    return { ok: true };
  } catch (err) {
    console.warn('[Telegram] poll error:', err.message);
    return { ok: false, error: err.message };
  }
}
