# SAFOMS Authentication Setup

SAFOMS uses Supabase email OTP authentication. Passwords are not used.

## Required Supabase configuration
1. In Authentication > Providers, enable Email.
2. Configure the email template to display the one-time token using `{{ .Token }}`.
3. Set the OTP expiry to 900 seconds (15 minutes).
4. Configure the SMTP provider and sender identity before production.
5. Keep signup invitation-only. The database trigger `provision_invited_user` rejects new auth users without a valid, unexpired invitation.
6. Do not expose service-role credentials in the browser.

## Current client flow
- User enters email.
- Supabase sends a one-time code.
- User verifies the code.
- The database trigger provisions their profile, role and initial group/year membership from the invitation.
- Existing sessions are restored on reload.

## Remaining hardening
- Implement a server-side invitation endpoint using a Supabase Edge Function and service-role secret.
- Add rate limiting and abuse monitoring at the edge/provider layer.
- Add secure initial GSA bootstrap, ownership transfer and role-scoped session policies.
- Configure inactivity timeouts by role.
- Add production SMTP and verify deliverability.

Do not manually insert a GSA role through a public client. The initial GSA must be provisioned through a controlled administrative process.
