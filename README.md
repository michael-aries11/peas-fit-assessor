# PEAS Fit Assessor

A MERN prototype for assessing the alignment between a non-profit organisation and a prospective funder, powered by OpenAI. Built as part of the AI Innovation Officer practical assessment.

## What it does

1. **Settings** — upload your organisation's documents (Annual Report, strategy papers, pitch deck) once. OpenAI condenses them into a structured partner profile stored in MongoDB.
2. **Assess** — upload or paste a funder's published guidelines. OpenAI scores alignment across 6 weighted criteria and returns a verdict (`Aligned` / `Partially Aligned` / `Not Aligned`) plus an expandable scorecard with evidence quotes.
3. **History** — browse and re-open past assessments.

---

## Local development

### Prerequisites

- Node 18+
- A [MongoDB Atlas](https://www.mongodb.com/atlas) free-tier cluster (or any MongoDB URI)
- An [OpenAI API key](https://platform.openai.com/api-keys)

### 1. Install dependencies

```bash
# Server
cd server && npm install

# Client
cd ../client && npm install
```

### 2. Configure environment

```bash
cp server/.env.example server/.env
```

Edit `server/.env`:

```
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.mongodb.net/peas-fit-assessor?retryWrites=true&w=majority
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

### 3. Run (two terminals)

```bash
# Terminal 1 — API server
cd server && npm run dev

# Terminal 2 — React dev server (proxies /api to :5000)
cd client && npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### 4. First-time setup

1. Go to **Settings** → Add a partner profile (e.g. "PEAS").
2. Upload the three PEAS source documents (Annual Report 2024, Candidate Pack, Pitch Deck).
3. Wait ~15 seconds for OpenAI to build the structured profile.
4. Go to **Assess**, pick the PEAS profile, upload/paste the Waterloo Foundation guidelines, click **Assess fit**.

---

## Build for production (single container)

```bash
cd client && npm run build
# Output goes to server/public/
```

Then run the server: `cd server && node src/index.js`

---

## Deploy to Render (recommended — free, no local computer required)

Render runs the Docker container you already have. The `render.yaml` at the repo root pre-configures the service — you only need to supply secrets.

### 1. Push the repo to GitHub

```bash
git init        # if not already a repo
git add .
git commit -m "initial commit"
gh repo create peas-fit-assessor --public --source=. --push
# or: git remote add origin <your-github-repo-url> && git push -u origin main
```

### 2. Create the Render service

1. Go to [render.com](https://render.com) → **New → Blueprint** (this reads `render.yaml` and creates everything automatically).
2. Connect your GitHub account and select the `peas-fit-assessor` repo.
3. Render will detect `render.yaml` and propose the service. Click **Apply**.

> Alternatively: **New → Web Service** → select the repo → Runtime: **Docker** → everything else is already set in `render.yaml`.

### 3. Add secrets in the Render dashboard

In the service's **Environment** tab, set:

| Key | Value |
|-----|-------|
| `MONGODB_URI` | Your MongoDB connection string |
| `OPENAI_API_KEY` | Your OpenAI API key (`sk-...`) |

`PORT` and `OPENAI_MODEL` are already set in `render.yaml` and don't need manual entry.

### 4. Deploy

Click **Deploy** (or it auto-deploys on the first push). Render will:
1. Pull the repo.
2. Build the multi-stage Docker image (React compiles into the Express server).
3. Start the container and expose a public `https://<name>.onrender.com` URL.

Health checks hit `/api/health` — once that returns `ok`, the deployment is live.

### 5. Warm up before your demo

Render's free tier sleeps after ~15 minutes of inactivity. The first request after idle takes ~30–50 seconds to cold-start. Open the URL a minute before your session to wake it — after that it responds normally.

### Subsequent deploys

Every `git push` to the connected branch triggers an automatic redeploy with zero downtime.

---

## Deploy to Google Cloud Run (alternative)

<details>
<summary>Expand Cloud Run instructions</summary>

### Prerequisites

- [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) (`gcloud`)
- A GCP project with Cloud Run and Artifact Registry enabled

### 1. Build and push the Docker image

```bash
PROJECT_ID=your-gcp-project-id
IMAGE=gcr.io/$PROJECT_ID/peas-fit-assessor

docker build -t $IMAGE .
docker push $IMAGE
# or: gcloud builds submit --tag $IMAGE
```

### 2. Deploy

```bash
gcloud run deploy peas-fit-assessor \
  --image $IMAGE \
  --platform managed \
  --region europe-west1 \
  --allow-unauthenticated \
  --set-env-vars "MONGODB_URI=<your-uri>,OPENAI_API_KEY=<your-key>,OPENAI_MODEL=gpt-4o-mini" \
  --memory 512Mi \
  --cpu 1 \
  --timeout 120
```

</details>

---

## Changing the AI model

Set `OPENAI_MODEL=gpt-4o` in your env for higher quality at higher cost. Default is `gpt-4o-mini` (faster, cheaper).

---

## Architecture

```
React (Vite) ──── /api proxy ───► Express
                                    │
                          ┌─────────┼─────────┐
                    multer│       pdf-parse    │ mammoth
                   (upload)       (PDF)       (DOCX)
                          │
                    OpenAI (gpt-4o-mini)
                          │
                    MongoDB Atlas (Mongoose)
```

Single Docker container: multi-stage build compiles the React app, Express serves both the API and the static client.

---

## Key files

| File | Purpose |
|------|---------|
| `server/src/services/prompts.js` | The two deep prompts (profile builder + fit assessor) |
| `server/src/services/openai.js` | OpenAI calls; server-side score validation |
| `server/src/models/PartnerProfile.js` | Stored partner profile + configurable weights |
| `server/src/models/Assessment.js` | Assessment history |
| `client/src/components/AlignmentBadge.jsx` | Headline verdict display |
| `client/src/components/ScoreCard.jsx` | Expandable scorecard with evidence |
