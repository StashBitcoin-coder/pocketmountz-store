// Who site emails come from.
// Set EMAIL_FROM in Vercel (e.g. "PocketMountz <auctions@pocketmountz.com>")
// once the domain is verified in Resend. Until then, Resend's test sender is used,
// which only delivers to the Resend account owner's own inbox.
export const EMAIL_FROM = process.env.EMAIL_FROM || 'PocketMountz <onboarding@resend.dev>';
