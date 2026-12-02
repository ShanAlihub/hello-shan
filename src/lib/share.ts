export const APP_SHORT_LINK = 'https://hello-shan.vercel.app';

export function buildShareLink(referralCode?: string): string {
  return referralCode
    ? `${APP_SHORT_LINK}/#/?ref=${encodeURIComponent(referralCode)}`
    : APP_SHORT_LINK;
}

export function buildWhatsAppUrl(message: string, referralCode?: string): string {
  const link = buildShareLink(referralCode);
  const fullText = `${message}\n\nTry Hello Shan: ${link}`;
  return `https://wa.me/?text=${encodeURIComponent(fullText)}`;
}
