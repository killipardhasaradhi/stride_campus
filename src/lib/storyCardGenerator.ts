import { AVATAR_CATALOG } from './catalog';

export interface StoryCardPayload {
  kind: 'streak' | 'challenge';
  title: string;
  subtitle: string;
  statLabel: string;
  statValue: string;
  footerLabel: string;
  displayName: string;
  username: string;
  collegeName?: string;
  avatarId?: string;
  photoDataUrl?: string;
  level: number;
  xp: number;
  inviteUrl: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ');
  let line = '';
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, x, curY);
  return curY;
}

/**
 * Generates a high-DPI PNG (1080x1920 for Instagram Stories / WhatsApp Status
 * or 1080x1080 for square posts) directly in browser Canvas.
 */
export async function renderStoryCardPng(
  payload: StoryCardPayload,
  aspect: 'story' | 'square' = 'story'
): Promise<string> {
  const width = 1080;
  const height = aspect === 'story' ? 1920 : 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  // Clean rich cobalt-to-slate gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  if (payload.kind === 'streak') {
    bg.addColorStop(0, '#0F172A');
    bg.addColorStop(0.5, '#1E3A8A');
    bg.addColorStop(1, '#312E81');
  } else {
    bg.addColorStop(0, '#064E3B');
    bg.addColorStop(0.5, '#1D4ED8');
    bg.addColorStop(1, '#0F172A');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative architectural glow circles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.arc(width * 0.85, height * 0.16, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(width * 0.14, height * 0.82, 220, 0, Math.PI * 2);
  ctx.fill();

  const cardMargin = 72;
  const cardTop = aspect === 'story' ? 180 : 68;
  const cardH = height - cardTop * 2;
  const cardW = width - cardMargin * 2;

  // Main surface card
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardMargin, cardTop, cardW, cardH, 48);
  ctx.fill();

  // Brand top strip
  const padX = cardMargin + 68;
  let curY = cardTop + 92;

  // StrideCampus square emblem
  const brandLogoImg = await loadImage('/logo-mark.png');
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, padX, curY - 52, 76, 76, 20);
  ctx.fill();
  ctx.stroke();

  if (brandLogoImg) {
    ctx.drawImage(brandLogoImg, padX + 8, curY - 44, 60, 60);
  } else {
    const logoGrad = ctx.createLinearGradient(padX, curY - 48, padX + 76, curY + 28);
    logoGrad.addColorStop(0, '#F97316');
    logoGrad.addColorStop(0.5, '#0D9488');
    logoGrad.addColorStop(1, '#1D4ED8');
    ctx.fillStyle = logoGrad;
    drawRoundedRect(ctx, padX + 12, curY - 40, 52, 52, 14);
    ctx.fill();
  }

  ctx.fillStyle = '#09090B';
  ctx.font = '700 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('StrideCampus', padX + 98, curY - 14);
  ctx.fillStyle = '#71717A';
  ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Habit & Challenge Platform', padX + 98, curY + 20);

  // Category kicker
  curY += aspect === 'story' ? 140 : 88;
  ctx.fillStyle = payload.kind === 'streak' ? '#D97706' : '#059669';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.subtitle.toUpperCase(), padX, curY);

  // Big Headline
  curY += 68;
  ctx.fillStyle = '#09090B';
  ctx.font = '800 56px "Plus Jakarta Sans", system-ui, sans-serif';
  curY = wrapText(ctx, payload.title, padX, curY, cardW - 136, 68);

  // Highlight Stat Box
  curY += aspect === 'story' ? 88 : 48;
  const statBoxH = aspect === 'story' ? 280 : 200;
  ctx.fillStyle = payload.kind === 'streak' ? '#FFFBEB' : '#ECFDF5';
  drawRoundedRect(ctx, padX, curY, cardW - 136, statBoxH, 32);
  ctx.fill();
  ctx.strokeStyle = payload.kind === 'streak' ? '#FDE68A' : '#A7F3D0';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = payload.kind === 'streak' ? '#B45309' : '#047857';
  ctx.font = '700 28px "DM Sans", system-ui, sans-serif';
  ctx.fillText(payload.statLabel, padX + 44, curY + (aspect === 'story' ? 78 : 62));

  ctx.fillStyle = '#09090B';
  ctx.font = '800 104px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.statValue, padX + 44, curY + (aspect === 'story' ? 205 : 156));

  // Avatar & Student Identity
  curY += statBoxH + (aspect === 'story' ? 120 : 62);
  const avatarSrc =
    payload.photoDataUrl ||
    AVATAR_CATALOG.find((a) => a.id === payload.avatarId)?.imagePath ||
    AVATAR_CATALOG[0].imagePath;
  const avatarImg = await loadImage(avatarSrc);

  const avSize = 132;
  ctx.save();
  ctx.beginPath();
  ctx.arc(padX + avSize / 2, curY + avSize / 2, avSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(avatarImg, padX, curY, avSize, avSize);
  } else {
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(padX, curY, avSize, avSize);
  }
  ctx.restore();

  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(padX + avSize / 2, curY + avSize / 2, avSize / 2 + 4, 0, Math.PI * 2);
  ctx.stroke();

  const textX = padX + avSize + 36;
  ctx.fillStyle = '#09090B';
  ctx.font = '700 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.displayName, textX, curY + 46);

  ctx.fillStyle = '#52525B';
  ctx.font = '500 26px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    `@${payload.username} · Level ${payload.level} · ${payload.xp} XP`,
    textX,
    curY + 86
  );
  if (payload.collegeName) {
    ctx.fillStyle = '#2563EB';
    ctx.font = '600 24px "DM Sans", system-ui, sans-serif';
    ctx.fillText(payload.collegeName, textX, curY + 122);
  }

  // Footer CTA inside card
  const footerY = cardTop + cardH - 76;
  ctx.fillStyle = '#F4F4F5';
  drawRoundedRect(ctx, padX, footerY - 64, cardW - 136, 92, 22);
  ctx.fill();

  ctx.fillStyle = '#18181B';
  ctx.font = '600 24px "DM Sans", system-ui, sans-serif';
  ctx.fillText(payload.footerLabel, padX + 32, footerY - 12);

  return canvas.toDataURL('image/png');
}
