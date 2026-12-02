// Who site emails come from.
// Set EMAIL_FROM in Vercel (e.g. "PocketMountz <auctions@pocketmountz.com>")
// once the domain is verified in Resend. Until then, Resend's test sender is used,
// which only delivers to the Resend account owner's own inbox.
export const EMAIL_FROM = process.env.EMAIL_FROM || 'PocketMountz <onboarding@resend.dev>';

// Where replies go when someone hits "Reply" on a site email (e.g. a Gmail inbox).
// Set EMAIL_REPLY_TO in Vercel. Left unset, replies go to the From address.
export const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO || undefined;
