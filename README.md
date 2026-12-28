# Application Verse

Application Verse is a Discord-authenticated application form builder. Form drafts, published forms, site settings, and submitted answers are stored in a SQLite database. Each published form has an unguessable URL; only its owner and the configured CEO can view the form and its responses. Applicants can submit through the public link without creating an account.

## Run locally

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env` and configure the values below.
3. Install packages and create the local database:

   ```sh
   npm install
   npm run db:push
   npm run dev
   ```

4. Open `http://localhost:3000`.

Create a Discord application in the Discord Developer Portal and add this OAuth2 redirect URL:

```
http://localhost:3000/api/auth/callback/discord
```

Set `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, and a long random `NEXTAUTH_SECRET`. `CEO_DISCORD_USER_ID` is set to the supplied Discord user ID in `.env.example`; access is checked against the authenticated Discord account, not a client-provided role.

## Email notifications

Application makers enter a notification email after signing in, even if Discord provides a separate profile email. New submissions are saved and then emailed to that chosen address through Resend. Set `RESEND_API_KEY` and a verified sender in `NOTIFICATION_FROM_EMAIL` (for example, `Application Verse <notifications@your-domain.com>`). If email sending is unavailable, the application is still saved and the public form reports the notification issue.

## Deployment and persistence

Configure the same environment variables in the deployment environment and run `npm run db:push` before starting the app. The included SQLite database is suitable for a single persistent server or volume. For serverless or multi-instance hosting, use a persistent database supported by Prisma and update the datasource configuration accordingly. Set `NEXTAUTH_URL` to the canonical deployed origin.

### Render (Docker web service)

This repository includes a `Dockerfile`, so create a Render **Web Service** using the Docker runtime. Leave the build and start commands blank (Render uses the Dockerfile); set the health check path to `/`. Add a persistent disk mounted at `/var/data`, then set `DATABASE_URL=file:/var/data/application.db`. The container syncs the Prisma schema to that database when it starts. Use a persistent disk plan; without one SQLite data will be lost when the container is replaced. SQLite is intended for one service instance.

Set `NEXTAUTH_URL` to the deployed HTTPS origin and configure the Discord OAuth callback as `https://<your-service>.onrender.com/api/auth/callback/discord`. Also set `NEXTAUTH_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `CEO_DISCORD_USER_ID`, `RESEND_API_KEY`, and `NOTIFICATION_FROM_EMAIL` in Render's environment settings. Never commit production credentials.

CEO controls are available in the signed-in dashboard. The CEO can edit the site name, logo URL, tagline, homepage content, dashboard copy, application privacy and success messages, and the global footer, as well as any application form or response inbox. Regular users can only manage their own forms and submissions.
