import React, { forwardRef } from 'react';

/**
 * Nalvia icon set, drawn for this product on a 24px grid.
 * Two rules give the family its look: outlines are never quite closed, they leave one opening at the
 * top right like the cards do, and every icon carries one soft filled shape behind a 1.8px line.
 */
export type IconProps = React.SVGProps<SVGSVGElement> & { size?: number | string };
export type IconType = React.ForwardRefExoticComponent<Omit<IconProps, 'ref'> & React.RefAttributes<SVGSVGElement>>;

/* ---- shape helpers ---- */
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
/** Closed rounded rectangle, for the soft fill */
const block = (x: number, y: number, w: number, h: number, r = 4) =>
  `M${x + r} ${y}H${x + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${y + h - r}a${r} ${r} 0 0 1 ${-r} ${r}H${x + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
/** The same rectangle as a line, open at the top right corner */
const frame = (x: number, y: number, w: number, h: number, r = 4, open = 1.6) =>
  `M${x + w - r - open} ${y}H${x + r}a${r} ${r} 0 0 0 ${-r} ${r}V${y + h - r}a${r} ${r} 0 0 0 ${r} ${r}H${x + w - r}a${r} ${r} 0 0 0 ${r} ${-r}V${y + r + open}`;
/** Circle with the same opening */
const ring = (x: number, y: number, r: number) => {
  const c = +(r * 0.94).toFixed(2), d = +(r * 0.34).toFixed(2);
  return `M${x + d} ${y - c}A${r} ${r} 0 1 0 ${x + c} ${y - d}`;
};
const dot = (x: number, y: number) => `M${x} ${y}h.01`;

/** `soft` is the tinted shape, `line` the stroke on top of it */
const icon = (name: string, soft: string, line: string): IconType => {
  const Icon = forwardRef<SVGSVGElement, IconProps>(({ size = 24, ...props }, ref) => (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {soft && <path d={soft} fill="currentColor" stroke="none" opacity={0.2} />}
      <path d={line} />
    </svg>
  ));
  Icon.displayName = name;
  return Icon;
};

/* ---- shared outlines ---- */
const RING = ring(12, 12, 9);
const DISC = circle(12, 12, 9);
const SHEET = block(4.5, 3, 15, 18);
const SHEET_LINE = frame(4.5, 3, 15, 18);
const SHIELD = 'M12 3c2.6 1.8 5 2.5 8 2.6V11c0 5-3.2 8.4-8 10-4.8-1.6-8-5-8-10V5.6C7 5.5 9.4 4.8 12 3Z';
const TILE = block(3, 3, 18, 18, 5.5);
const TILE_LINE = frame(3, 3, 18, 18, 5.5);
const CAL = block(3.5, 5, 17, 16, 4.5);
const CAL_LINES = `${frame(3.5, 5, 17, 16, 4.5, 0.6)}M8 3v4M16 3v4M3.5 10.5h17`;
const TALK = 'M8.5 4h7A5.5 5.5 0 0 1 21 9.5v2a5.5 5.5 0 0 1-5.5 5.5H12l-4.5 3.8V17A4.7 4.7 0 0 1 3 12.3V9.5A5.5 5.5 0 0 1 8.5 4Z';
const STAR = 'M12 3.5c.9 3.6 2.5 5.3 6 5.9 1 .2 1.3.8.6 1.5-2.5 2.5-2.9 4.5-1.9 7.7.3 1-.3 1.5-1.2 1-2.9-1.6-4.1-1.6-7 0-.9.5-1.5 0-1.2-1 1-3.2.6-5.2-1.9-7.7-.7-.7-.4-1.3.6-1.5 3.5-.6 5.1-2.3 6-5.9Z';
const HEART = 'M12 20.5C6.5 17 3.5 13.5 3.5 9.6 3.5 6.7 5.6 4.5 8.2 4.5c1.7 0 3 .8 3.8 2.2.8-1.4 2.1-2.2 3.8-2.2 2.6 0 4.7 2.2 4.7 5.1 0 3.9-3 7.4-8.5 10.9Z';
const TRIANGLE = 'M10.2 4.6 3.3 17.2A2 2 0 0 0 5 20.2h14a2 2 0 0 0 1.7-3L13.8 4.6a2 2 0 0 0-3.6 0Z';
const BELL = 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15L6 16.5Z';
const LENS = circle(10.5, 10.5, 6.5);
const HEAD = circle(12, 8, 4);
const BODY = 'M4.5 20.5c.3-4.5 3-7 7.5-7s7.2 2.5 7.5 7';
const SIDE_HEAD = circle(9.5, 8, 3.8);
const SIDE_BODY = 'M2.8 20c.3-4.2 2.7-6.5 6.7-6.5 1.7 0 3.1.4 4.2 1.2';
const TRASH = 'M4.5 6.5h15M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5M6 6.5l.8 11.2a3 3 0 0 0 3 2.8h4.4a3 3 0 0 0 3-2.8L18 6.5M10 11v5M14 11v5';
const MIC = 'M12 3a3.5 3.5 0 0 1 3.5 3.5v5a3.5 3.5 0 0 1-7 0v-5A3.5 3.5 0 0 1 12 3Z';
const PEN = 'M14.5 5.5 18.5 9.5 9 19l-5 1 1-5 9.5-9.5a2.8 2.8 0 0 1 4 4';
const EYE = 'M2.5 12C4.8 7.7 8 5.5 12 5.5s7.2 2.2 9.5 6.5c-2.3 4.3-5.5 6.5-9.5 6.5S4.8 16.3 2.5 12Z';
const LOCK = block(5, 10.5, 14, 10.5, 3.5);
const LOCK_LINE = frame(5, 10.5, 14, 10.5, 3.5, 0.6);
const PHONE = 'M5.5 3.5h3.2l1.6 4.2-2 1.6c1 2.5 3 4.5 5.7 5.9l1.7-2.1 4.3 1.6v3.1c0 1.5-1.2 2.7-2.7 2.7C9.9 20.1 3.5 13.5 3.2 6c0-1.4 1-2.5 2.3-2.5Z';
const CAMERA_BODY = block(2.5, 6.5, 13, 11, 3.8);
const CAMERA_LINE = frame(2.5, 6.5, 13, 11, 3.8, 0.8);
const PHOTO = frame(3, 6.5, 18, 14, 4.5, 0.8);
const SPARK = `${circle(9, 9.5, 5)}${circle(16.5, 13, 3.6)}${circle(9.5, 18, 2.6)}`;
const PIN = 'M12 21.5c-4.7-4.3-7-7.9-7-11.2a7 7 0 0 1 14 0c0 3.3-2.3 6.9-7 11.2Z';
const FUNNEL = 'M3.5 5h17l-6.5 8v5.5L10 21v-8L3.5 5Z';
const REFRESH = 'M20 5v5h-5M4 19v-5h5M19.3 10A7.8 7.8 0 0 0 5.6 7.5M4.7 14a7.8 7.8 0 0 0 13.7 2.5';
const STETH = 'M5 4v5a4.5 4.5 0 0 0 9 0V4M9.5 13.5v2a5 5 0 0 0 10 0v-2';
const CAP = 'M12 5 2.5 9.5 12 14l9.5-4.5L12 5Z';

/* ---- directions and marks ---- */
export const ArrowLeft = /*#__PURE__*/ icon('ArrowLeft', circle(16, 12, 4), 'M20 12H4.5M10.5 6l-6 6 6 6');
export const ArrowRight = /*#__PURE__*/ icon('ArrowRight', circle(8, 12, 4), 'M4 12h15.5M13.5 6l6 6-6 6');
export const ChevronDown = /*#__PURE__*/ icon('ChevronDown', '', 'm6 9.5 6 6 6-6');
export const ChevronUp = /*#__PURE__*/ icon('ChevronUp', '', 'm6 14.5 6-6 6 6');
export const ChevronLeft = /*#__PURE__*/ icon('ChevronLeft', '', 'm14.5 6-6 6 6 6');
export const ChevronRight = /*#__PURE__*/ icon('ChevronRight', '', 'm9.5 6 6 6-6 6');
export const Check = /*#__PURE__*/ icon('Check', '', 'm5 12.8 4.5 4.5L19 7.5');
export const CheckCheck = /*#__PURE__*/ icon('CheckCheck', '', 'm2.5 13 4 4L15 8M11.5 16l1 1L21.5 8');
export const X = /*#__PURE__*/ icon('X', '', 'M6 6l12 12M18 6 6 18');
export const Plus = /*#__PURE__*/ icon('Plus', '', 'M12 5v14M5 12h14');
export const Circle = /*#__PURE__*/ icon('Circle', '', RING);
export const MoreVertical = /*#__PURE__*/ icon('MoreVertical', '', `${dot(12, 5.5)}${dot(12, 12)}${dot(12, 18.5)}`);
export const Loader2 = /*#__PURE__*/ icon('Loader2', '', 'M12 3a9 9 0 1 0 9 9');
export const RefreshCw = /*#__PURE__*/ icon('RefreshCw', circle(12, 12, 4), REFRESH);
export const ExternalLink = /*#__PURE__*/ icon('ExternalLink', block(3.5, 7, 13.5, 13.5, 4), 'M14 4h6v6M20 4l-9 9M10 7H7.5a4 4 0 0 0-4 4v5.5a4 4 0 0 0 4 4H13a4 4 0 0 0 4-4V14');
export const Maximize2 = /*#__PURE__*/ icon('Maximize2', block(8, 8, 8, 8, 2.2), 'M14 4h6v6M10 20H4v-6M20 4l-6 6M4 20l6-6');
export const Minimize2 = /*#__PURE__*/ icon('Minimize2', block(8, 8, 8, 8, 2.2), 'M20 10h-6V4M4 14h6v6M14 10l6-6M10 14l-6 6');

/* ---- status ---- */
export const CheckCircle = /*#__PURE__*/ icon('CheckCircle', TILE, `${TILE_LINE}M8 12.5l2.8 2.8L16.3 9.5`);
export const CheckCircle2 = CheckCircle;
export const XCircle = /*#__PURE__*/ icon('XCircle', TILE, `${TILE_LINE}M9 9l6 6M15 9l-6 6`);
export const AlertCircle = /*#__PURE__*/ icon('AlertCircle', TILE, `${TILE_LINE}M12 7.5v5.5${dot(12, 16.3)}`);
export const AlertTriangle = /*#__PURE__*/ icon('AlertTriangle', TRIANGLE, `${TRIANGLE}M12 9.5v4${dot(12, 16.8)}`);
export const Info = /*#__PURE__*/ icon('Info', TILE, `${TILE_LINE}M12 11.5v5${dot(12, 7.8)}`);
export const Ban = /*#__PURE__*/ icon('Ban', DISC, `${RING}M5.8 5.8l12.4 12.4`);
export const Shield = /*#__PURE__*/ icon('Shield', 'M12 3c2.6 1.8 5 2.5 8 2.6V11c0 5-3.2 8.4-8 10V3Z', SHIELD);
export const BadgeCheck = /*#__PURE__*/ icon('BadgeCheck', SHIELD, `${SHIELD}M8.7 12l2.3 2.3 4.3-4.6`);
export const Lock = /*#__PURE__*/ icon('Lock', LOCK, `${LOCK_LINE}M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5`);
export const Unlock = /*#__PURE__*/ icon('Unlock', LOCK, `${LOCK_LINE}M8 10.5V8a4 4 0 0 1 7.7-1.5M12 14.5v2.5`);
export const Zap = /*#__PURE__*/ icon('Zap', 'M13 3 5 13.5h6.5L11 21l8-10.5h-6.5L13 3Z', 'M13 3 5 13.5h6.5L11 21l8-10.5h-6.5L13 3Z');
export const Sparkles = /*#__PURE__*/ icon('Sparkles', circle(9, 9.5, 5), SPARK);

/* ---- people ---- */
export const User = /*#__PURE__*/ icon('User', `${BODY}Z`, `${HEAD}${BODY}`);
export const UserCircle = /*#__PURE__*/ icon('UserCircle', TILE, `${TILE_LINE}${circle(12, 9.8, 2.8)}M6.8 18.5c.8-2.7 2.5-4 5.2-4s4.4 1.3 5.2 4`);
export const UserCircle2 = UserCircle;
export const Users = /*#__PURE__*/ icon('Users', circle(16.5, 8.5, 3.3), `${SIDE_HEAD}${SIDE_BODY}M16 4.9a3.6 3.6 0 0 1 0 7M15.5 14.2c3.5 0 5.4 2 5.7 5.8H8`);
export const UserCheck = /*#__PURE__*/ icon('UserCheck', SIDE_HEAD, `${SIDE_HEAD}${SIDE_BODY}M14 18l2.5 2.5L21.5 15`);
export const UserPlus = /*#__PURE__*/ icon('UserPlus', SIDE_HEAD, `${SIDE_HEAD}${SIDE_BODY}M18 14.5v6M15 17.5h6`);
export const LogOut = /*#__PURE__*/ icon('LogOut', block(3.5, 3.5, 10, 17, 4), 'M13.5 8v-.5a4 4 0 0 0-4-4h-2a4 4 0 0 0-4 4v9a4 4 0 0 0 4 4h2a4 4 0 0 0 4-4V16M9.5 12H21M17.5 8.5 21 12l-3.5 3.5');

/* ---- care ---- */
export const Heart = /*#__PURE__*/ icon('Heart', HEART, HEART);
export const Activity = /*#__PURE__*/ icon('Activity', circle(12, 12, 5), 'M2.5 12.5h4l2.5-7 5 13 2.7-8 1.3 2h3.5');
export const Stethoscope = /*#__PURE__*/ icon('Stethoscope', 'M5 5h9v4a4.5 4.5 0 0 1-9 0Z', `${STETH}${circle(19.5, 11.2, 2)}M3.5 4H6M13 4h2.5`);
export const Pill = /*#__PURE__*/ icon('Pill', 'm8 8-3 3a5.66 5.66 0 0 0 8 8l3-3Z', 'M11 5a5.66 5.66 0 0 1 8 8l-6 6a5.66 5.66 0 0 1-8-8ZM8 8l8 8');
export const Droplet = /*#__PURE__*/ icon('Droplet', 'M12 3v18a7 7 0 0 0 7-7c0-3.5-3-7-7-11Z', 'M12 3c-4 4-7 7.5-7 11a7 7 0 0 0 14 0c0-3.5-3-7-7-11Z');
export const Microscope = /*#__PURE__*/ icon('Microscope', block(8, 3, 6, 10, 1.8), `${frame(8, 3, 6, 10, 1.8, 0.5)}M14 7.5a6.5 6.5 0 0 1 1.5 12.5M4 20.5h16M7.5 16.5h7M11 13v3.5`);
export const Brain = /*#__PURE__*/ icon('Brain', 'M12 4.5v15c4 2 8-.5 7.5-4.5 2-2 2-5-.3-6.5C19 4.5 14.5 2.5 12 4.5Z', 'M12 4.5C9.5 2.5 5 4.5 4.8 8.5 2.5 10 2.5 13 4.5 15c-.5 4 3.5 6.5 7.5 4.5 4 2 8-.5 7.5-4.5 2-2 2-5-.3-6.5C19 4.5 14.5 2.5 12 4.5ZM12 4.5v15M8 10c1.5 0 2.5 1 2.5 2.5M16 13.5c-1.5 0-2.5 1-2.5 2.5');

/* ---- time ---- */
export const Calendar = /*#__PURE__*/ icon('Calendar', block(12.5, 13, 5, 5, 1.4), CAL_LINES);
export const CalendarClock = /*#__PURE__*/ icon('CalendarClock', circle(12, 15.5, 3), `${CAL_LINES}M12 13.5v2.2l1.7 1`);
export const CalendarPlus = /*#__PURE__*/ icon('CalendarPlus', CAL, `${CAL_LINES}M12 13v5M9.5 15.5h5`);
export const Clock = /*#__PURE__*/ icon('Clock', 'M12 3a9 9 0 0 1 9 9h-9Z', `${RING}M12 7v5l3.5 2`);
export const History = /*#__PURE__*/ icon('History', circle(12.5, 12, 5), 'M4 4.5V9h4.5M4.3 9A8.7 8.7 0 1 1 3.5 13M12.5 7.5V12l3 2');

/* ---- documents ---- */
export const FileText = /*#__PURE__*/ icon('FileText', SHEET, `${SHEET_LINE}M8.5 9.5h7M8.5 13h7M8.5 16.5h3.5`);
export const FileCheck = /*#__PURE__*/ icon('FileCheck', SHEET, `${SHEET_LINE}M8.7 12.5l2.3 2.3 4.3-4.6`);
export const FileImage = /*#__PURE__*/ icon('FileImage', SHEET, `${SHEET_LINE}M7.5 16.5l3-3.5 2.2 2.2 1.8-2 2 2.3${circle(14.5, 8.5, 1.3)}`);
export const ClipboardList = /*#__PURE__*/ icon('ClipboardList', block(4.5, 4.5, 15, 16.5, 4.3), `${frame(4.5, 4.5, 15, 16.5, 4.3, 1.6)}M9.5 3h5v3h-5ZM8.5 11${'h.01'}M11.5 11h4M8.5 15.5h.01M11.5 15.5h4`);
export const BookOpen = /*#__PURE__*/ icon('BookOpen', 'M12 7c2-2 5-2.5 9-2.5V18c-4 0-7 .5-9 2.5V7Z', 'M12 7C10 5 7 4.5 3 4.5V18c4 0 7 .5 9 2.5 2-2 5-2.5 9-2.5V4.5c-4 0-7 .5-9 2.5ZM12 7v13.5');
export const Copy = /*#__PURE__*/ icon('Copy', block(8.5, 8.5, 12, 12, 3.5), `${frame(8.5, 8.5, 12, 12, 3.5, 0.6)}M15.5 5a3 3 0 0 0-2.4-1.5H7A3.5 3.5 0 0 0 3.5 7v6.1A3 3 0 0 0 5 15.5`);
export const Paperclip = /*#__PURE__*/ icon('Paperclip', '', 'm19.5 11-7.8 7.8a4.8 4.8 0 0 1-6.8-6.8l8-8a3.2 3.2 0 0 1 4.5 4.5l-7.9 7.9a1.6 1.6 0 0 1-2.3-2.3L14.5 7');
export const Save = /*#__PURE__*/ icon('Save', TILE, `${TILE_LINE}M8 3.5V8h7V3M7.5 21v-6.5h9V20`);
export const Download = /*#__PURE__*/ icon('Download', block(4, 15.5, 16, 5, 2.2), 'M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4 16.5v.5a3.5 3.5 0 0 0 3.5 3.5h9A3.5 3.5 0 0 0 20 17v-.5');
export const Upload = /*#__PURE__*/ icon('Upload', block(4, 15.5, 16, 5, 2.2), 'M12 15V4M7.5 8 12 3.5 16.5 8M4 16.5v.5a3.5 3.5 0 0 0 3.5 3.5h9A3.5 3.5 0 0 0 20 17v-.5');
export const Edit = /*#__PURE__*/ icon('Edit', 'M14.5 5.5 18.5 9.5 9 19l-5 1 1-5Z', `${PEN}M14 20.5h6.5`);
export const Edit2 = /*#__PURE__*/ icon('Edit2', 'M14.5 5.5 18.5 9.5 9 19l-5 1 1-5Z', PEN);
export const Trash2 = /*#__PURE__*/ icon('Trash2', 'M6 6.5h12l-.8 11.2a3 3 0 0 1-3 2.8H9.8a3 3 0 0 1-3-2.8Z', TRASH);

/* ---- talk ---- */
export const MessageSquare = /*#__PURE__*/ icon('MessageSquare', TALK, `${TALK}M9 9h7.5M9 12.5h4.5`);
export const MessageCircle = /*#__PURE__*/ icon('MessageCircle', TALK, `${TALK}${dot(8.5, 10.5)}${dot(12.2, 10.5)}${dot(16, 10.5)}`);
export const Mail = /*#__PURE__*/ icon('Mail', block(2.5, 5, 19, 14, 4.3), `${frame(2.5, 5, 19, 14, 4.3, 1.6)}M5.5 9l6.5 4.5L20.5 7`);
export const Phone = /*#__PURE__*/ icon('Phone', PHONE, PHONE);
export const PhoneOff = /*#__PURE__*/ icon('PhoneOff', '', 'M3 15.5v-2.3C5.5 10.7 8.5 9.5 12 9.5s6.5 1.2 9 3.7v2.3c0 .8-.7 1.4-1.5 1.3l-3.2-.5c-.7-.1-1.2-.7-1.2-1.4v-1.6c-2-.6-4.2-.6-6.2 0v1.6c0 .7-.5 1.3-1.2 1.4l-3.2.5c-.8.1-1.5-.5-1.5-1.3Z');
export const Mic = /*#__PURE__*/ icon('Mic', MIC, `${MIC}M5 11.5a7 7 0 0 0 14 0M12 18.5V21`);
export const MicOff = /*#__PURE__*/ icon('MicOff', '', `${MIC}M5 11.5a7 7 0 0 0 14 0M12 18.5V21M4 4l16 16`);
/** Speaking: five voice bars, like the voice in Nalan's mark */
export const Voice = /*#__PURE__*/ icon('Voice', block(9.6, 3.5, 4.8, 17, 2.4), 'M4 10.5v3M8 7.5v9M12 4v16M16 7.5v9M20 10.5v3');
export const Stop = /*#__PURE__*/ icon('Stop', block(6, 6, 12, 12, 3.5), block(6, 6, 12, 12, 3.5));
export const Video = /*#__PURE__*/ icon('Video', CAMERA_BODY, `${CAMERA_LINE}M15.5 13.5l6 3v-9l-6 3Z`);
export const VideoOff = /*#__PURE__*/ icon('VideoOff', '', `${CAMERA_LINE}M15.5 13.5l6 3v-9l-6 3ZM3 3l18 18`);
export const Monitor = /*#__PURE__*/ icon('Monitor', block(3, 4, 18, 12.5, 3.6), `${frame(3, 4, 18, 12.5, 3.6, 1.6)}M8.5 20.5h7M12 16.5v4`);
export const Send = /*#__PURE__*/ icon('Send', 'M20.5 3.5 10 14l4 6.5Z', 'M20.5 3.5 3.5 9.7 10 14l4.3 6.5ZM20.5 3.5 10 14');
export const Bell = /*#__PURE__*/ icon('Bell', BELL, `${BELL}M10 20.5h4`);
export const Megaphone = /*#__PURE__*/ icon('Megaphone', 'M10 7.5 19 4v14l-9-3.5Z', 'M10 7.5 19 4v14l-9-3.5H7a3.5 3.5 0 0 1 0-7ZM7.5 14.5l1.2 5h3l-1-4.7M21.5 9.5v3');
export const Quote = /*#__PURE__*/ icon('Quote', block(3.5, 10.5, 7, 7, 2.5), 'M10.5 6C6 7 3.5 9.5 3.5 14v1a2.5 2.5 0 0 0 2.5 2.5h2a2.5 2.5 0 0 0 2.5-2.5v-1.5A2.5 2.5 0 0 0 8 11H4.3M20.5 6c-4.5 1-7 3.5-7 8v1a2.5 2.5 0 0 0 2.5 2.5h2a2.5 2.5 0 0 0 2.5-2.5v-1.5A2.5 2.5 0 0 0 18 11h-3.7');

/* ---- images and view ---- */
export const Camera = /*#__PURE__*/ icon('Camera', circle(12, 13.5, 3.8), `${PHOTO}${circle(12, 13.5, 3.8)}M8.5 6.5 10 3.5h4l1.5 3`);
export const ImageIcon = /*#__PURE__*/ icon('ImageIcon', TILE, `${TILE_LINE}M4 17l5-5 4 4 2.5-2.5L20 17${circle(15.5, 8.5, 1.5)}`);
export const Eye = /*#__PURE__*/ icon('Eye', circle(12, 12, 3), `${EYE}${circle(12, 12, 3)}`);
export const EyeOff = /*#__PURE__*/ icon('EyeOff', '', `${EYE}M4 20 20 4`);
export const Search = /*#__PURE__*/ icon('Search', LENS, `${LENS}M15.5 15.5l5 5`);
export const ZoomIn = /*#__PURE__*/ icon('ZoomIn', LENS, `${LENS}M15.5 15.5l5 5M10.5 8v5M8 10.5h5`);
export const ZoomOut = /*#__PURE__*/ icon('ZoomOut', LENS, `${LENS}M15.5 15.5l5 5M8 10.5h5`);
export const Filter = /*#__PURE__*/ icon('Filter', FUNNEL, FUNNEL);
export const FilterX = /*#__PURE__*/ icon('FilterX', FUNNEL, `${FUNNEL}M17 16l4 4M21 16l-4 4`);

/* ---- workspace ---- */
export const Home = /*#__PURE__*/ icon('Home', block(9.2, 13.5, 5.6, 7, 2), 'M3.5 11 12 3.5l8.5 7.5M5.5 9.5v7a4 4 0 0 0 4 4h5a4 4 0 0 0 4-4v-7M9.5 20.5V16a2.5 2.5 0 0 1 5 0v4.5');
export const LayoutDashboard = /*#__PURE__*/ icon('LayoutDashboard', block(3, 3, 8, 11, 2.5), `${block(3, 3, 8, 11, 2.5)}${block(14, 3, 7, 6, 1.8)}${block(14, 12, 7, 9, 2.2)}${block(3, 17, 8, 4, 1.1)}`);
export const Settings = /*#__PURE__*/ icon('Settings', `${circle(9, 7.5, 2.7)}${circle(15, 16.5, 2.7)}`, `${circle(9, 7.5, 2.7)}${circle(15, 16.5, 2.7)}M3.5 7.5h2.8M11.7 7.5h8.8M3.5 16.5h8.8M17.7 16.5h2.8`);
export const BarChart3 = /*#__PURE__*/ icon('BarChart3', block(10, 4, 4.5, 16, 1.4), `${block(3.5, 12, 4.5, 8, 1.4)}${block(10, 4, 4.5, 16, 1.4)}${block(16.5, 8.5, 4.5, 11.5, 1.4)}`);
export const PieChart = /*#__PURE__*/ icon('PieChart', 'M13.5 3a7.5 7.5 0 0 1 7.5 7.5h-7.5Z', 'M10.5 5.5a8 8 0 1 0 8 8h-8ZM13.5 3a7.5 7.5 0 0 1 7.5 7.5h-7.5Z');
export const TrendingUp = /*#__PURE__*/ icon('TrendingUp', 'M3 17.5 9.5 11l4 4L21 7.5V20H3Z', 'M3 17.5 9.5 11l4 4L21 7.5M15.5 7H21v5.5');
export const Briefcase = /*#__PURE__*/ icon('Briefcase', block(3, 7.5, 18, 13, 4), `${frame(3, 7.5, 18, 13, 4, 1.6)}M8.5 7.5V5.5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M3 13h18M12 11.8v2.4`);
export const Building = /*#__PURE__*/ icon('Building', block(5, 3, 14, 18, 4), `${frame(5, 3, 14, 18, 4, 1.6)}M9.5 8h1M13.5 8h1M9.5 12h1M13.5 12h1M10 21v-4.5h4V21`);
export const GraduationCap = /*#__PURE__*/ icon('GraduationCap', CAP, `${CAP}M6.5 11.5V16c3 2.7 8 2.7 11 0v-4.5M21.5 9.5V15`);
export const Award = /*#__PURE__*/ icon('Award', circle(12, 9, 6), `${circle(12, 9, 6)}M8.5 14 7 21l5-2.5L17 21l-1.5-7M12 6.8v4.4M9.8 9h4.4`);
export const Star = /*#__PURE__*/ icon('Star', STAR, STAR);
export const Globe = /*#__PURE__*/ icon('Globe', 'M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z', `${RING}M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z`);
export const Languages = /*#__PURE__*/ icon('Languages', 'm12 20 4.5-10L21 20Z', 'M3 6h10M8 3.5V6M10.5 6C9.7 10 7 13 3.5 14.5M5.5 8.5c1 2.5 3 4.5 6 5.5M12 20.5l4.5-10 4.5 10M13.7 17h5.6');
export const MapPin = /*#__PURE__*/ icon('MapPin', PIN, `${PIN}${circle(12, 10.2, 2.5)}`);
/** Money in rupees: this product bills in INR */
export const Rupee = /*#__PURE__*/ icon('Rupee', TILE, `${TILE_LINE}M8 8h8M8 11.3h8M8 8h2.5a3.3 3.3 0 0 1 0 6.6H8.5l5 4`);
export const Sun = /*#__PURE__*/ icon('Sun', circle(12, 12, 4), `${circle(12, 12, 4)}M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M18.4 5.6l-1.1 1.1M6.7 17.3l-1.1 1.1`);
export const Moon = /*#__PURE__*/ icon('Moon', 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z', 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z');
