import { env } from '../config/env.js';
import { BRAND } from './brand.js';

/**
 * The one design every Nalvia email uses. Tables and inline styles, because that is what
 * Gmail, Outlook and phone mail apps draw reliably. All text is escaped here, so callers pass plain text.
 */
export type EmailTone = 'info' | 'success' | 'warning' | 'alert';

export interface EmailContent {
  /** Small label above the title, e.g. "Video visit" */
  label: string;
  title: string;
  /** Who it is for; leave out for mail to the team */
  name?: string;
  /** One entry per paragraph; line breaks inside a paragraph are kept */
  text: string[];
  tone?: EmailTone;
  code?: string;
  details?: [label: string, value: string][];
  /** Words written by a person: a reason, a message */
  quote?: { label: string; text: string };
  button?: { label: string; href: string };
  /** Small print under everything else */
  note?: string;
}

const COLOR = { ink: '#0c0f27', text: '#2b3047', muted: '#646a80', line: '#e3e6f1', page: '#eff2fb', blue: '#2438e4', glow: '#3350f5', aqua: '#17cdf2', spark: '#ff9457' };
const TONES: Record<EmailTone, { back: string; text: string }> = {
  info: { back: '#e4e9ff', text: '#1f2fae' },
  success: { back: '#d5f5e6', text: '#0b5c40' },
  warning: { back: '#fdeec2', text: '#7a4308' },
  alert: { back: '#ffe1e8', text: '#a11434' },
};
const FONT = "font-family:'Host Grotesk','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif";

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const lines = (text: string) => escape(text).replace(/\r?\n/g, '<br>');

const table = (content: string, style = '', attributes = 'width="100%"') =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${attributes} style="border-collapse:separate;${style}">${content}</table>`;
const row = (content: string, style: string, attributes = '') => `<tr><td ${attributes} style="${FONT};${style}">${content}</td></tr>`;

/** The three capsules of the logo, drawn with table cells: no image to block or download */
const capsule = (color: string) => `<td width="7" height="26" bgcolor="${color}" style="width:7px;height:26px;border-radius:4px;background:${color};font-size:0;line-height:0">&nbsp;</td><td width="4" style="width:4px;font-size:0">&nbsp;</td>`;
const LOGO = table(
  `<tr>${[COLOR.glow, COLOR.aqua, COLOR.spark].map(capsule).join('')}<td style="${FONT};padding-left:8px;font-size:25px;line-height:26px;font-weight:700;letter-spacing:-1.2px;color:#ffffff">${BRAND.toLowerCase()}</td></tr>`,
  '', '',
);

export function renderEmail(content: EmailContent): { html: string; text: string } {
  const { label, title, name, text, tone = 'info', code, details, quote, button, note } = content;
  const greeting = name && `Hello ${name},`;

  const blocks = [
    `<span style="display:inline-block;padding:5px 13px;border-radius:999px;background:${TONES[tone].back};color:${TONES[tone].text};font-size:13px;line-height:18px;font-weight:600">${escape(label)}</span>`,
    `<h1 style="margin:16px 0 0;font-size:27px;line-height:33px;font-weight:700;letter-spacing:-0.8px;color:${COLOR.ink}">${escape(title)}</h1>`,
    ...[greeting, ...text].filter(Boolean).map((line) => `<p style="margin:16px 0 0;font-size:16px;line-height:25px;color:${COLOR.text}">${lines(line!)}</p>`),
    code && table(row(code, `padding:22px 8px 22px 20px;border-radius:20px;background:${COLOR.page};text-align:center;font-size:38px;line-height:44px;font-weight:700;letter-spacing:12px;color:${COLOR.ink}`), 'margin-top:24px'),
    details && table(
      details.map(([key, value], i) => {
        const cell = `${FONT};padding:12px 0;font-size:15px;line-height:22px;${i ? `border-top:1px solid ${COLOR.line};` : ''}`;
        return `<tr><td width="34%" valign="top" style="${cell}color:${COLOR.muted}">${escape(key)}</td><td valign="top" style="${cell}font-weight:600;color:${COLOR.ink}">${escape(value)}</td></tr>`;
      }).join(''),
      `margin-top:24px;padding:6px 20px;border-radius:20px;border:1px solid ${COLOR.line}`,
    ),
    quote && table(row(`<strong style="display:block;margin-bottom:4px;color:${TONES[tone].text}">${escape(quote.label)}</strong>${lines(quote.text)}`, `padding:18px 20px;border-radius:20px;background:${TONES[tone].back};font-size:15px;line-height:23px;color:${COLOR.ink}`), 'margin-top:24px'),
    button && table(`<tr><td bgcolor="${COLOR.blue}" style="border-radius:999px;background:${COLOR.blue}"><a href="${escape(button.href)}" style="${FONT};display:inline-block;padding:14px 28px;font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none">${escape(button.label)}</a></td></tr>`, 'margin-top:28px', ''),
    note && `<p style="margin:26px 0 0;padding-top:18px;border-top:1px solid ${COLOR.line};font-size:14px;line-height:21px;color:${COLOR.muted}">${lines(note)}</p>`,
  ].filter(Boolean).join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escape(title)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOR.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(code ? `Your code is ${code}` : text[0] ?? title)}</div>
${table(`<tr><td align="center" style="padding:28px 12px">
${table(
    row(LOGO, `padding:24px 30px;border-radius:28px 28px 0 0;background:${COLOR.ink}`, `bgcolor="${COLOR.ink}"`)
    + row(blocks, 'padding:30px 30px 34px;border-radius:0 0 28px 28px;background:#ffffff', 'bgcolor="#ffffff"')
    + row(`You received this email because of your ${BRAND} account or a visit booked on ${BRAND}.<br><a href="${escape(env.frontendUrl)}" style="color:${COLOR.blue};text-decoration:none">Open ${BRAND}</a> &nbsp;·&nbsp; <a href="${escape(env.frontendUrl)}/contact" style="color:${COLOR.blue};text-decoration:none">Get help</a>`, `padding:20px 30px 0;text-align:center;font-size:13px;line-height:21px;color:${COLOR.muted}`),
    'max-width:560px',
  )}
</td></tr>`, `background:${COLOR.page}`)}
</body>
</html>`;

  const plain = [
    title, greeting, ...text, code && `Code: ${code}`,
    details?.map(([key, value]) => `${key}: ${value}`).join('\n'),
    quote && `${quote.label}:\n${quote.text}`, button && `${button.label}: ${button.href}`, note, BRAND,
  ].filter(Boolean).join('\n\n');

  return { html, text: plain };
}
