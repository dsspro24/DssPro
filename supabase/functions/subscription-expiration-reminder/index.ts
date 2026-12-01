import { createClient } from 'npm:@supabase/supabase-js@2';

type ReminderRow = {
  subscription_id: string;
  organization_id: string;
  organization_name: string;
  ends_at: string;
  reminder_days_before: 1 | 3;
  manager_name: string;
  manager_email: string;
};

const response = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const escapeHtml = (value: string) => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

Deno.serve(async (request) => {
  if (request.method !== 'POST') return response(405, { error: 'Method not allowed' });

  const cronSecret = Deno.env.get('SUBSCRIPTION_REMINDER_CRON_SECRET');
  const authorization = request.headers.get('Authorization');
  if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
    return response(401, { error: 'Unauthorized' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY');
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const senderEmail = Deno.env.get('RESEND_FROM_EMAIL');
  if (!supabaseUrl || !serviceKey || !resendApiKey || !senderEmail) {
    return response(500, { error: 'Subscription reminder email configuration is incomplete' });
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: reminders, error: claimError } = await adminClient.rpc('claim_subscription_expiration_reminders');
  if (claimError) return response(500, { error: `Could not claim subscription reminders: ${claimError.message}` });

  const remindersBySubscription = new Map<string, ReminderRow[]>();
  for (const reminder of (reminders ?? []) as ReminderRow[]) {
    const subscriptionReminders = remindersBySubscription.get(reminder.subscription_id) ?? [];
    subscriptionReminders.push(reminder);
    remindersBySubscription.set(reminder.subscription_id, subscriptionReminders);
  }

  const failures: string[] = [];
  let sentCount = 0;
  for (const [subscriptionId, subscriptionReminders] of remindersBySubscription) {
    const firstReminder = subscriptionReminders[0];
    const endDate = new Date(firstReminder.ends_at);
    const formattedEndDate = new Intl.DateTimeFormat('lt-LT', {
      dateStyle: 'long',
      timeZone: 'Europe/Vilnius',
    }).format(endDate);
    const organizationName = firstReminder.organization_name;
    const timeUntilEnd = firstReminder.reminder_days_before === 1 ? 'po 1 dienos' : 'po 3 dienų';
    const idempotencyStage = firstReminder.reminder_days_before === 1 ? '-1d' : '';
    const subject = `Priminimas: „${organizationName}“ prenumerata baigsis ${timeUntilEnd}`;
    const html = `<!doctype html>
      <html lang="lt">
        <body style="margin:0;padding:0;background-color:#f0fdf4;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f0fdf4;">
            <tr>
              <td align="center" style="padding:40px 16px;">
                <table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px;background-color:#ffffff;border:1px solid #dcfce7;border-radius:16px;overflow:hidden;">
                  <tr>
                    <td style="background-color:#064e3b;padding:28px 32px;">
                      <span style="font-size:24px;font-weight:800;color:#ffffff;">Dss</span>
                      <span style="display:inline-block;margin-left:4px;padding:2px 8px;border-radius:12px;background-color:#10b981;color:#ffffff;font-size:13px;font-weight:700;">Pro</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:32px;font-size:15px;line-height:1.6;">
                      <p style="margin:0 0 16px;">Sveiki, ${escapeHtml(firstReminder.manager_name || 'įmonės vadove')},</p>
                      <p style="margin:0 0 16px;">Primename, kad įmonės <strong>${escapeHtml(organizationName)}</strong> DSS Pro prenumerata baigsis <strong>${escapeHtml(formattedEndDate)}</strong>, ${timeUntilEnd}.</p>
                      <p style="margin:0 0 20px;">Jei norite toliau naudotis visomis sistemos funkcijomis, prisijunkite prie DSS Pro ir atnaujinkite prenumeratą.</p>
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
                        <tr>
                          <td bgcolor="#10b981" style="border-radius:9999px;">
                            <a href="https://www.dsspro.lt/" style="display:inline-block;padding:12px 26px;border-radius:9999px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;">Prisijungti prie DSS Pro</a>
                          </td>
                        </tr>
                      </table>
                      <p style="margin:0;padding:12px 16px;border-left:4px solid #10b981;background-color:#f0fdf4;">Pasibaigus prenumeratai darbo sritis pereis į peržiūros režimą.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:20px 32px;background-color:#f8fafc;border-top:1px solid #f1f5f9;color:#64748b;font-size:12px;">DSS Pro komanda</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>`;
    const text = `Sveiki, ${firstReminder.manager_name || 'įmonės vadove'},\n\n`
      + `Primename, kad įmonės „${organizationName}“ DSS Pro prenumerata baigsis ${formattedEndDate}, ${timeUntilEnd}.\n\n`
      + 'Jei norite toliau naudotis visomis sistemos funkcijomis, prisijunkite prie DSS Pro ir atnaujinkite prenumeratą: https://www.dsspro.lt/\n\n'
      + 'Pasibaigus prenumeratai darbo sritis pereis į peržiūros režimą.\n\nDSS Pro komanda';

    let subscriptionFailed = false;
    for (const reminder of subscriptionReminders) {
      try {
        const resendResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `subscription-expiration-${subscriptionId}-${endDate.toISOString()}-${reminder.manager_email.toLowerCase()}${idempotencyStage}`,
          },
          body: JSON.stringify({
            from: senderEmail,
            to: [reminder.manager_email],
            subject,
            html,
            text,
          }),
        });
        if (!resendResponse.ok) {
          const errorBody = await resendResponse.text();
          subscriptionFailed = true;
          failures.push(`${subscriptionId} (${reminder.manager_email}): Resend returned ${resendResponse.status}: ${errorBody}`);
        } else {
          sentCount += 1;
        }
      } catch (error) {
        subscriptionFailed = true;
        failures.push(`${subscriptionId} (${reminder.manager_email}): ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    const { error: finishError } = await adminClient.rpc('finish_subscription_expiration_reminder', {
      input_subscription_id: subscriptionId,
      input_days_before: firstReminder.reminder_days_before,
      input_sent: !subscriptionFailed,
    });
    if (finishError) failures.push(`${subscriptionId}: could not update reminder status: ${finishError.message}`);
  }

  if (failures.length) {
    console.error('Subscription reminder failures', failures);
    return response(500, { sent: sentCount, failures });
  }
  return response(200, { sent: sentCount, subscriptions: remindersBySubscription.size });
});
