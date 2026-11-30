# TaskFlow - Task Management & Tracking System

TaskFlow is a responsive task-management application with an Express MVC foundation, EJS views, and MongoDB-backed Mongoose models. Authentication and task management use protected server routes; visual preferences remain browser-local.

## Requirements

- Node.js 20 or newer
- npm
- MongoDB (local or hosted)

## Setup

1. Install dependencies:

   ```sh
   npm install
   ```

2. Configure your local `.env` file. It is ignored by Git. If it is missing, create it from `.env.example`, then replace every placeholder with your own values:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Set `DB_URL` in `.env` to your MongoDB connection string. For a local MongoDB instance, use `mongodb://127.0.0.1:27017/taskflow`. The legacy `MONGODB_URI` name is also supported.

   If Node reports `querySrv ECONNREFUSED` on a network whose default DNS resolver blocks MongoDB SRV lookups, optionally set `NODE_DNS_SERVERS=1.1.1.1,1.0.0.1` to use Cloudflare DNS for this Node process only. This affects DNS lookups made by the app and may not work on networks that block direct DNS requests.

4. Generate a JWT signing secret and put it in `.env`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```

   Copy the generated value into `JWT_SECRET`. The server requires at least 32 random bytes and never uses a hardcoded secret.

5. Start the app:

   ```sh
   npm start
   ```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` in `.env` to change the port. Run `npm run dev` to restart automatically after server-side changes.

For local development, configure `BREVO_API_KEY` for Brevo API delivery, or configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `BREVO_SENDER_EMAIL` with Brevo SMTP credentials as a fallback. On Render, use the Brevo API: Render Free blocks outbound SMTP ports. A Brevo API key is not an SMTP password. Set `SUPER_USER_PASSWORD` to provision the initial Super Admin account (`SUPER_USER_EMAIL` defaults to `kanabarakshar@gmail.com`) when the server connects to MongoDB. An existing account is promoted only if its password matches the configured bootstrap password.

The server requires `DB_URL` (or the legacy `MONGODB_URI`), a sufficiently strong `JWT_SECRET`, and a Super Admin password. Production requires `BREVO_API_KEY` and a verified `BREVO_SENDER_EMAIL`; `BREVO_SENDER_NAME` defaults to `TaskFlow` if omitted. Development can use SMTP instead. Registration and sign-in require email delivery to be configured. New registrations receive a verification code by email, and every sign-in requires a code. Database credentials, API/SMTP keys, passwords, and signing keys belong only in the ignored local `.env` file; do not commit it. `.env.example` contains variable names and safe defaults only.

## Deploying on Render

Create a Render Web Service connected to this GitHub repository, with the repository root as the service root. Use:

- **Build Command:** `npm ci`
- **Start Command:** `npm start` (runs `node app/server.js`)

Set these environment variables in Render's Environment settings:

- `NODE_ENV=production`
- `DB_URL` — MongoDB Atlas connection string; ensure Atlas permits connections from the Render service.
- `JWT_SECRET` — a unique random secret of at least 32 bytes; generate one with the command above.
- `BREVO_API_KEY` — Brevo API key for email delivery over HTTPS. Render Free blocks outbound SMTP ports `25`, `465`, and `587`.
- `BREVO_SENDER_EMAIL` — sender address verified in Brevo.
- `BREVO_SENDER_NAME` — sender name shown to recipients, for example `TaskFlow`.
- `SUPER_USER_PASSWORD` — initial Super Admin password, 8–72 UTF-8 bytes.

`SMTP_*` settings remain available for local development but are not used in Render production. Ensure `BREVO_SENDER_EMAIL` is verified in your Brevo account. Render supplies `PORT`; do not hardcode it. `SESSION_SECRET` is not needed because this application authenticates with JWT cookies and does not use Express sessions. The server trusts one proxy hop for Render's forwarded client IP, including authentication rate limiting.

After deployment, check Render's **Logs** for `Connected to MongoDB.` and `TaskFlow is listening on 0.0.0.0:<port>`. Open `/api/health` and confirm it returns HTTP 200 with `"status":"ok"` and `"database":"connected"`. Then exercise registration, email verification, login, a protected task action, and logout. If startup fails, check the logged configuration or database error and the corresponding Render environment variable; do not post secret values in logs or support requests.

## Application layout

```text
app/
├── config/          Environment and MongoDB connection configuration
├── controllers/     Feature-based handlers and their _router.js files
├── middleware/      Request validation, authentication, and error handling
├── models/          Mongoose schemas, including Role, Session, and Verification
├── seeders/         Default roles and Super Admin account
├── services/        Authentication and MongoDB-backed feature services
├── public/          Static CSS, JavaScript, and images
├── app.js           Express configuration and middleware
└── server.js        Database startup and graceful HTTP shutdown
views/              EJS pages and reusable partials
uploads/
├── avatars/         User profile images
└── attachments/     Uploaded task and project files
.env                 Local environment configuration
package.json
.gitignore
```

## Current scope

- Public pages and all workspace views continue to render with EJS.
- Static assets are served from `app/public/`; user-provided files stay under the ignored `uploads/` folders.
- `/api/health` reports HTTP and MongoDB connection readiness.
- Registration sends a welcome email with a one-time verification code. Every login also requires an email code before issuing a two-hour JWT in an HttpOnly, SameSite=Strict cookie. Only a SHA-256 token hash is stored in the `sessions` collection; logout deletes that session, and MongoDB TTL indexes clean up expired sessions.
- Verification codes are HMAC-hashed in the `verifications` collection, limited to five attempts, and expire after ten minutes. MongoDB TTL indexes remove expired codes; successful verification consumes the record. Password reset uses the same one-time verification flow.
- Protected workspace routes require both a valid JWT and an active database session. Password or role changes revoke the affected user's sessions.
- Tasks support create, read, update, status changes, and owner-only deletion. Task lists include scoped search, status/priority/category/project/due-date filters, sorting, and pagination.
- Tasks belong to their creator and can also be assigned to an active user in the selected project. Users see tasks they created or that are assigned to them.
- Task status values are pending, in progress, completed, and cancelled; priorities are low, medium, high, and critical. Overdue tasks are detected from their due date and current status.
- Task and dashboard data are queried from MongoDB; the old browser-local sample-task store is no longer used.
- Projects support create, view, edit, delete, status/date management, and member assignment. Owners manage project data; project members can view it.
- Project progress is calculated from all related MongoDB tasks and displayed with task totals and completion counts. Deleting a project removes the project reference from its tasks without deleting those tasks.
- Dashboard task statistics, completion percentage, recent tasks, project counts, and recent project progress are loaded from MongoDB for the signed-in user. Analytics includes that user's task status and priority distributions, seven-day completion history, overdue breakdown, and progress for accessible projects.
- Mutating form requests require a CSRF token; authentication endpoints are rate-limited.
- Profile details and password changes are stored through Mongoose. Password hashes are excluded from normal queries and serialization.
- Use `/register` to create an account, then verify its email code before entering the workspace. `/login` requires a new email code each time. The Theme page is available in the authenticated sidebar.
- Request validation, centralized error handling, and a consistent 404 response are configured.
- Mongoose schemas establish User, Project, Task, Notification, and Activity data shapes with references, validation, timestamps, and query indexes.
- Theme and notification preferences remain browser-local. The `roles` collection contains the default User, Administrator, and Super Admin roles, which are assigned to users and managed in the Super Admin area.
- No database credentials or JWT secrets are committed.
