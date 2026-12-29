# KickStartX UI

Premium React/Vite social publishing dashboard branded for KickStartX.

## Included

- KickStartX logo and branding throughout the app
- Login, signup, forgot password and onboarding
- Google Identity Services sign-in integration
- Functional local captcha for email login/signup demo
- Dashboard, Create Post, Calendar, Gallery, Analytics, Accounts, Posts, Queue, Team, Settings, Billing, Profile, Notifications and Help
- Light / dark mode with saved preference
- Real platform SVG icons
- Clickable Photo Gallery and Video Gallery inside Create Post
- Clickable Gallery with photo/video full preview modal
- LocalStorage demo data and media persistence

## Run

```bash
npm install
cp .env.example .env
npm run dev
```

To enable publishing, configure `N8N_WEBHOOK_URL` in `.env` with the active
HTTPS production URL from an n8n Webhook node, activate that workflow, then run
the backend in a second terminal:

```bash
npm run server
```

The UI sends `caption`, a JSON `platforms` array, and the selected `media` file
to `http://localhost:5000/api/publish`; the backend forwards them to n8n.
Keep the backend running while publishing. Social account connection in this
demo is local UI state; real platform publishing still requires platform OAuth
and API credentials in the workflow.

WhatsApp is available as a publishing destination. When selected, the n8n
Webhook receives `caption`, a `platforms` form field containing JSON such as
`["whatsapp"]`, and the uploaded file as binary `media`. Add a separate n8n
condition/branch for every platform and connect its publishing node only to
the matching true branch. For example, check Instagram with
`{{ JSON.parse($json.body.platforms).includes("instagram") }}` and WhatsApp
with `{{ JSON.parse($json.body.platforms).includes("whatsapp") }}`. Do not
connect all publishing nodes directly after the Webhook, or every node will
run regardless of the selected platforms. Configure the WhatsApp Business
Cloud node with recipients and credentials stored in n8n. The standard
WhatsApp Business Cloud API supports sending messages/media to chats, but does
not provide an official API to publish WhatsApp Status updates; Status
requires a separate provider that explicitly supports it.

The app works without Google credentials using email demo login. For real
Google Sign-In, create a Google OAuth 2.0 Web Client ID and set
`VITE_GOOGLE_CLIENT_ID` in `.env`. Add your dev/production domain to Google's
Authorized JavaScript origins.

## Important production note

The included captcha is a frontend challenge suitable for this UI/demo. For
production security, replace it with a server-verified captcha such as
reCAPTCHA, hCaptcha or Cloudflare Turnstile. Real social publishing also
requires backend OAuth/API integrations for each social platform.


## AI Content Studio generation and editing

The AI Content Studio page includes category-based creation, image type and visual direction, optional reference image, exact poster copy fields, typography preferences, regeneration, and post-generation editing modes.

Set these backend variables in `.env`:
- `N8N_AI_CONTENT_WEBHOOK_URL`: active Generate workflow production webhook.
- `N8N_AI_CONTENT_EDIT_WEBHOOK_URL`: active Edit workflow production webhook.
- `N8N_WEBHOOK_URL`: existing social publishing workflow production webhook.

Do not copy secrets from an old `.env` into a shared ZIP. See `AI_IMAGE_EDIT_UI_NOTES.md` for the exact request contracts and feature boundaries. The n8n workflows must be updated to consume the new fields; UI controls do not mean the AI functions are already live.
