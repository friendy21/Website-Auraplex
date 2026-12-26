import type { ReactElement } from 'react';
import { Resend } from 'resend';

/** Every form submission (contact, quote, internship, spec-sheet) lands here. */
export const LEADS_INBOX = 'sales.auraplex@gmail.com';

/**
 * Sender address. The domain must be verified in the Resend dashboard or
 * every send is rejected — update this when the sending domain moves to
 * auraplex.info.
 */
export const MAIL_FROM = 'Auraplex <hello@auraplex.info>';

// Constructed lazily: `new Resend()` throws when RESEND_API_KEY is unset, and
// doing that at module scope would crash the whole server action instead of
// letting it return a localized "send failed" message.
let client: Resend | null = null;

/**
 * Send one email and throw on failure. The Resend SDK reports API errors
 * (unverified domain, bad key, rate limit) in its return value rather than
 * throwing, so without this check a rejected send looks like a success and
 * the lead is silently lost.
 */
export async function sendMail(message: {
  to: string[];
  subject: string;
  react: ReactElement;
  replyTo?: string;
}): Promise<void> {
  client ??= new Resend(process.env.RESEND_API_KEY);
  // The SDK's fetch has no timeout of its own (Node waits up to 5 minutes), so
  // a stalled Resend would leave the visitor on "Sending…". 10 s, then the
  // form's "send failed" path, which offers WhatsApp instead.
  const { error } = await client.emails.send(
    { from: MAIL_FROM, ...message },
    { signal: AbortSignal.timeout(10_000) },
  );
  if (error) {
    console.error(`[mail] send failed (${error.name}): ${error.message}`);
    throw new Error(error.message);
  }
}

/**
 * Tell the visitor we have their request. Call it only once the team has the
 * lead. It never throws: an error here would make the visitor send the same
 * lead again. Replies go to the sales inbox, not to the sending address.
 */
export async function sendAck(
  to: string,
  message: { subject: string; react: ReactElement },
): Promise<void> {
  try {
    await sendMail({ to: [to], replyTo: LEADS_INBOX, ...message });
  } catch {
    // logged in sendMail
  }
}
