# VYRO AI Studio — starter project

A mobile-friendly Next.js starter for VYRO AI Studio. It includes:
- Video upload and in-browser preview
- Original video download (not transcoding)
- Single-admin login configured through server environment variables
- Admin-only 7/15/25/30-day license key generation
- One-time key activation and expiry checks
- Admin-managed WhatsApp popup

## Important feature status
This is a working starter, not a finished AI video processor. It does **not** yet upscale video, denoise, increase FPS, remove watermarks, or create compressed social-media exports. Those require a real server-side video pipeline (FFmpeg plus a chosen AI enhancement service/GPU worker). Do not advertise those as active until integrated and tested. Watermark removal should only be used for content you own or are authorized to edit.

## 1. Create Supabase project
1. Create a project at https://supabase.com.
2. Open SQL Editor and run `supabase/schema.sql`.
3. In Project Settings > API, copy Project URL and anon key.
4. Copy the service role key for server use only. Never put it in browser code or commit it to GitHub.

## 2. Configure local environment
1. Copy `.env.example` to `.env.local`.
2. Fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD` (use a long unique password)
   - `ADMIN_SESSION_SECRET` (use a random secret at least 32 characters)
3. Install Node.js 20.9+.
4. In the project folder run:
   ```bash
   npm install
   npm run dev
   ```
5. Open http://localhost:3000.

Generate a strong session secret with:
`openssl rand -base64 48`

## 3. Push to GitHub
Create a repository named `VYRO-AI-Studio`. Upload the project files, but do not upload `.env.local` or any secret keys. `.gitignore` already excludes `.env.local`.

## 4. Deploy to Vercel
1. Sign in at https://vercel.com using GitHub.
2. Import `VYRO-AI-Studio`.
3. Add all environment variables from `.env.local` in Vercel Project Settings > Environment Variables.
4. Deploy. Every future push to the connected GitHub branch can trigger a deployment.

## 5. Admin and WhatsApp
Open `/admin` on your deployed domain. Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Generate keys and copy them to customers. Enter a full WhatsApp link such as `https://wa.me/923001234567` (international format, no plus sign), enable the popup, and save.

## Security notes before public launch
- This starter stores only a hash of each generated license key.
- Keys are single-use and the expiry is set when the admin generates the key. If you want expiry to start on first activation instead, that needs a schema/logic change.
- The admin session token is held in the browser memory in this starter; add rate limiting, secure cookie sessions, audit logs, and CSRF protections before commercial/public production.
- Add CAPTCHA/rate limiting to activation and login endpoints.
- Keep Supabase service-role key and admin secrets only in Vercel server environment variables.
- Review and test all routes before accepting payments or distributing keys.

## Next development phase
Connect an FFmpeg worker and AI enhancement provider for real 1080p/4K upscaling, denoise, sharpening, frame interpolation and export presets. Social platforms re-encode uploads, so no website can guarantee zero compression; export settings can only optimize the source.
