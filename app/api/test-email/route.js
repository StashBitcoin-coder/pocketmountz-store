import { Resend } from 'resend';
import { EMAIL_FROM, EMAIL_REPLY_TO } from '../../../lib/email';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

const resend = new Resend(process.env.RESEND_API_KEY);

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { data, error } = await resend.emails.send({
      from: EMAIL_FROM,
      reply_to: EMAIL_REPLY_TO,
      to: 'photosurfbud@gmail.com',
      subject: 'PocketMountz — Email Test',
      html: '<h2>It works.</h2><p>Resend is connected to PocketMountz. Email verification for auctions is ready to build.</p>',
    });

    if (error) return Response.json({ error }, { status: 400 });
    return Response.json({ success: true, id: data.id });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
