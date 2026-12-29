# Deployment

| Part | Folder | Host | Plan |
|---|---|---|---|
| Website | `nalvia_frontend` | Vercel | Hobby (free) |
| API | `nalvia_backend` | Render | Free |
| ML service | `nalvia_ml` | FastAPI Cloud | Hobby (free) |

Deploy in this order, because each part needs the address of the one before it: ML service, API, website. The address of the
website is known last, so step 4 goes back to the first two.

Every variable is explained in the `.env.example` of its folder. This page only says what is different on the server.

## Before you start

1. Commit and push the project to GitHub. Render and Vercel build from there.
2. Create one long random text for `ML_SERVICE_API_KEY`. The ML service and the API must have the same one:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
3. Make sure the first admin exists in the production database. Render's free plan has no shell, so run this on your computer
   with the production `MONGO_URI` in `nalvia_backend/.env`:
   ```bash
   cd nalvia_backend
   npm run seed -- you@example.com
   ```
   With `NODE_ENV=production` in `.env` it creates only the admin, without the sample doctors.

## 1. ML service on FastAPI Cloud

Deploy from your computer, not from GitHub: the model files are too large for git and exist only in your folder.

```bash
cd nalvia_ml
.\venv\Scripts\activate
fastapi login
fastapi deploy
```

In the dashboard of the app:

1. **Environment variables:** add the ones below and mark the first three as secret.

   | Variable | Value |
   |---|---|
   | `ML_SERVICE_API_KEY` | the random text from above |
   | `MONGODB_VECTOR_URI` | connection string of the vector cluster |
   | `GROQ_API_KEY` | your Groq key |
   | `MONGODB_VECTOR_DB` | as in your local `.env` |
   | `CORS_ORIGINS` | address of the website, for example `https://nalvia.vercel.app` (corrected in step 4) |

   Add any other variable only if your local `.env` differs from `.env.example`.
2. **Compute:** set the maximum number of replicas to 1. More of them use up the free hours faster.
3. Run `fastapi deploy` again, so the service starts with these values.
4. Open `https://<ml-address>/api/health`. It must show `"model_loaded": true` and `"rag_enabled": true`. The first answer is slow.

## 2. API on Render

1. Render dashboard -> **New -> Blueprint** -> choose the repository. `render.yaml` holds all the settings.
2. Fill in the values Render asks for:

   | Variable | Value |
   |---|---|
   | `ML_SERVICE_URL` | address from step 1 |
   | `ML_SERVICE_API_KEY` | the same text as in step 1 |
   | `CORS_ORIGIN`, `FRONTEND_URL` | address of the website (corrected in step 4) |
   | the others | the same as in your local `nalvia_backend/.env` |

   `JWT_SECRET` is created by Render. Do not add `NODE_ENV` or `PORT`.
3. In the service, open **Environment -> Secret Files** and add these two, with exactly these names:

   | File name | Content | Without it |
   |---|---|---|
   | `firebase-service-account.json` | your local file of that name | Google sign-in is off |
   | `jaas-private-key.pk` | the private key from the JaaS console | video visits are off |
4. Open `https://<api-address>/api/health`. It must show `{"status":"ok"}`. The log says which services are connected.

## 3. Website on Vercel

1. **Add New -> Project** -> choose the repository, and set **Root Directory** to `nalvia_frontend`.
2. Add the environment variables before the first build. They are written into the website, so a later change needs a new deploy.

   | Variable | Value |
   |---|---|
   | `VITE_API_URL` | address of the API, with `https://` |
   | `VITE_ML_API_URL` | address of the ML service, with `https://` |
3. Deploy. The build stops with a clear message when one of the two is missing.

## 4. Connect the parts

| Where | What to set |
|---|---|
| Render | `CORS_ORIGIN` and `FRONTEND_URL`: the final address of the website |
| FastAPI Cloud | `CORS_ORIGINS`: the same address, then deploy again |
| Firebase -> Authentication -> Settings -> Authorized domains | the domain of the website, without `https://`. Google sign-in fails without it. |
| Brevo -> Security -> Authorised IPs | switch the blocking off for API keys, because Render's addresses can change |
| MongoDB Atlas, app cluster -> Network Access | the address ranges from Render -> **Connect -> Outbound** |
| MongoDB Atlas, vector cluster -> Network Access | `0.0.0.0/0`, because FastAPI Cloud lists no fixed addresses. Use a long random password and a user for this database only. |

Only the addresses in `CORS_ORIGIN` can use the API, so Vercel's preview addresses open but cannot load data.

## 5. Keep the API awake

Render's free plan puts the API to sleep after 15 minutes without a visitor. It then takes about a minute to answer, and
nothing runs meanwhile: no visit reminders, no expiry of old requests.

Create a free monitor (UptimeRobot or cron-job.org) that opens `https://<api-address>/api/health` every 5 to 10 minutes.
One service that is always on needs at most 744 of Render's 750 free hours a month, so run no second free service in the same workspace.

Once the site is live, let the backend on your computer use another database. Two servers on one database both send reminders.

**Never add the ML service to a monitor.** It has 180 free hours a month and would use them up in about a week. The website wakes it
when somebody opens a page that needs it.

## 6. Test it

1. Create a patient account and enter the code from the email.
2. Sign in with Google.
3. Ask Nalan a question, then send a photo of a document.
4. Check a skin photo.
5. Upload a report and open it again.
6. Book a video visit, confirm it as the doctor, and join from two devices.
7. Refresh the browser on an inner page.

## Limits of the free plans

| Limit | What people notice |
|---|---|
| Render: 0.1 CPU, 512 MB, sleeps after 15 minutes | Slow first answer without the monitor. The website says that the server is waking up. |
| FastAPI Cloud: 0.1 CPU, 500 MB, 180 hours a month, always sleeps when idle | The first photo check or chat after a quiet time is slow |
| Groq: a daily limit for each model | Nalan stops answering until the next day |
| Brevo: 300 emails a day | Codes and reminders are not sent after that |
| Limits per visitor are counted in memory | They start again at zero after a deploy or a restart |

## When something does not work

| What you see | Cause |
|---|---|
| Render log: `Set ... in .env or on the hosting site` | That variable is missing |
| Render log: `The server could not start` | MongoDB refuses the connection: check Network Access and the password in `MONGO_URI` |
| "No connection" on every page | `CORS_ORIGIN` is not the address in the browser, or `VITE_API_URL` is wrong |
| Only the skin check fails | `CORS_ORIGINS` on FastAPI Cloud, or `VITE_ML_API_URL` |
| `"rag_enabled": false` | `MONGODB_VECTOR_URI` or Network Access of the vector cluster. The service tries again by itself. |
| Chat or uploads fail, health is fine | `ML_SERVICE_API_KEY` differs between Render and FastAPI Cloud |
| Google window closes with an error | The domain is missing in Firebase |

## Updates

- **API and website:** push to GitHub. Render and Vercel deploy by themselves.
- **ML service:** run `fastapi deploy` in `nalvia_ml/`.
