// Writes the account emails to supabase/templates. Paste them into Supabase under Authentication, Emails.
// Run: node scripts/emails.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const brand = readFileSync('src/brand.ts', 'utf8'), get = (k) => brand.match(new RegExp(`${k}: '([^']+)'`))[1];
const name = get('name'), site = get('site'), contact = get('contact');
const LOGO = 'https://pxtsfnlxsyizpqwdtolg.supabase.co/storage/v1/object/public/brand/logo-email.png';
const IGNORE = `If you didn't ask for this, you can ignore this email. Nobody can get in without the code.`;
const SECURE = `If this wasn't you, change your email account's password straight away, because your sign-in codes are sent there. Then email ${contact}.`;
const code = '{{ .Token }}';

const MAILS = {
  confirmation: { subject: `${code} is your ${name} code`, title: 'Welcome. Here’s your code', text: `Type this code into ${name} to confirm your email address and finish setting up your account.`, code, note: `The code works once and lasts one hour. Never share it, even with someone who says they're from ${name}. ${IGNORE}` },
  magic_link: { subject: `${code} is your ${name} code`, title: 'Your sign-in code', text: `Type this code into ${name} to sign in.`, code, note: `The code works once and lasts one hour. Never share it, even with someone who says they're from ${name}. ${IGNORE}` },
  invite: { subject: `You're invited to ${name}`, title: `You're invited to ${name}`, text: `${name} turns messages, letters and emails into one shared family calendar. To accept, open the app and sign in with this email address. We'll send you a code.`, note: `If you weren't expecting this, you can ignore this email.` },
  email_change: { subject: `Confirm your new ${name} email address`, title: 'Confirm your new email address', text: `Use this code to change the email address on your account to <strong>{{ .NewEmail }}</strong>.`, code, note: `The code works once and lasts one hour. If you didn't ask for this change, don't share the code with anyone.` },
  recovery: { subject: `Reset your ${name} password`, title: 'Reset your password', text: `Use this code in ${name} to choose a new password.`, code, note: `The code works once and lasts one hour. If you didn't ask for this, you can ignore this email and your password will stay the same.` },
  reauthentication: { subject: `${code} is your ${name} security code`, title: 'Check it’s really you', text: `Type this code into ${name} to carry on with the change you're making.`, code, note: `If you're not making a change, don't share this code with anyone.` },
  password_changed_notification: { subject: `Your ${name} password was changed`, title: 'Your password was changed', text: `The password for {{ .Email }} has just been changed. If this was you, there's nothing to do.`, note: SECURE },
  email_changed_notification: { subject: `Your ${name} email address was changed`, title: 'Your email address was changed', text: `Your account's email address was changed from {{ .OldEmail }} to {{ .Email }}. If this was you, there's nothing to do.`, note: SECURE },
  phone_changed_notification: { subject: `Your ${name} phone number was changed`, title: 'Your phone number was changed', text: `The phone number for {{ .Email }} was changed from {{ .OldPhone }} to {{ .Phone }}. If this was you, there's nothing to do.`, note: SECURE },
  identity_linked_notification: { subject: `A new way to sign in to ${name} was added`, title: 'A new way to sign in was added', text: `You can now sign in to {{ .Email }} with {{ .Provider }}. If this was you, there's nothing to do.`, note: SECURE },
  identity_unlinked_notification: { subject: `A way to sign in to ${name} was removed`, title: 'A way to sign in was removed', text: `{{ .Provider }} can no longer be used to sign in to {{ .Email }}. If this was you, there's nothing to do.`, note: SECURE },
  mfa_factor_enrolled_notification: { subject: `Extra sign-in check added to ${name}`, title: 'An extra sign-in check was added', text: `A new check ({{ .FactorType }}) was added to {{ .Email }}. If this was you, there's nothing to do.`, note: SECURE },
  mfa_factor_unenrolled_notification: { subject: `Extra sign-in check removed from ${name}`, title: 'An extra sign-in check was removed', text: `A check ({{ .FactorType }}) was removed from {{ .Email }}. If this was you, there's nothing to do.`, note: SECURE },
};

const font = `font-family:Onest,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
const page = (m) => `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${m.title}</title>
</head>
<body style="margin:0;padding:0;background:#EDF1EF;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden">${m.text.replace(/<[^>]+>/g, '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EDF1EF"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px">
<tr><td style="padding:0 4px 20px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td><img src="${LOGO}" width="44" height="44" alt="" style="display:block;border:0;border-radius:11px"></td>
<td style="padding-left:12px;${font};font-size:22px;font-weight:700;letter-spacing:-.4px;color:#14211D">${name}</td>
</tr></table></td></tr>
<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;border-radius:20px;padding:32px 28px;${font};color:#14211D">
<h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-.5px">${m.title}</h1>
<p style="margin:0;font-size:16px;line-height:1.5">${m.text}</p>
${m.code ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0"><tr><td align="center" bgcolor="#E9EFEC" style="background:#E9EFEC;border-radius:14px;padding:20px 8px;${font};font-size:36px;line-height:1.1;font-weight:700;letter-spacing:4px;color:#14211D">${m.code}</td></tr></table>\n` : ''}<p style="margin:24px 0 0;font-size:14px;line-height:1.5;color:#51605B">${m.note}</p>
</td></tr>
<tr><td style="padding:20px 8px 0;${font};font-size:12px;line-height:1.55;color:#51605B">
<p style="margin:0 0 8px"><strong>Your privacy.</strong> We use your email address to sign you in and to tell you about your account, not for adverts, and we don't sell it. Accounts and shared family plans are stored in London. You can read how your data is handled, download it or delete it for good in the app's Settings.</p>
<p style="margin:0">${name} sent this to {{ .Email }} because of activity on an account using this address. It's a service email, not marketing.</p>
<p style="margin:8px 0 0"><a href="${site}/privacy" style="color:#14211D">Privacy</a> &nbsp; <a href="${site}/terms" style="color:#14211D">Terms</a> &nbsp; <a href="${site}/help" style="color:#14211D">Help</a> &nbsp; <a href="mailto:${contact}" style="color:#14211D">${contact}</a></p>
</td></tr>
</table>
</td></tr></table>
</body>
</html>
`;

mkdirSync('supabase/templates', { recursive: true });
for (const [k, m] of Object.entries(MAILS)) writeFileSync(`supabase/templates/${k}.html`, page(m));
writeFileSync('supabase/templates/subjects.json', JSON.stringify(Object.fromEntries(Object.entries(MAILS).map(([k, m]) => [k, m.subject])), null, 2) + '\n');
