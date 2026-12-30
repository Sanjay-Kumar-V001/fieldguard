# FieldGuard — Crop Disease & Pest Detection

**Live App (24/7 HTTPS + Serverless AI API):** Deployed via Vercel (`Sanjay-Kumar-V001/fieldguard`)
**Static Backup (always on, HTTPS):** https://sanjay-kumar-v001.github.io/fieldguard/

A college project web application for early detection, camera-based leaf screening, optional AI plant identification, and Integrated Pest Management (IPM). Runs with **zero npm dependencies** on any system with Node.js 18+ (or Docker).

## Features
- **Live Camera Scanner (`#scan`)**: Real-time WebRTC camera preview, camera switcher & device dropdown, shutter flash, photo capture, retake, save JPG, drag-and-drop upload, and recent local scan history.
- **On-Device Leaf Visual Check**: Instant browser-side HSV pixel analysis (green foliage, yellowing, brown/dark spots, pale patches, lighting check) — works completely offline with no API key required.
- **AI Plant Identification (`POST /identify`)**: Sends captured photos through the Node.js backend to the Anthropic Messages API (`claude-sonnet-5-6` by default) and suggests matching crop guides from the library.
- **Detection Toolkit & System Architecture (`#detection`)**: Comparison matrix plus a visual pipeline diagram of how FieldGuard processes a scan.
- **Integrated Pest Management (`#management`)**: Decision loop, 7-day response plan, control hierarchy, and a persistent scouting checklist (`localStorage`).
- **Searchable Crop & Threat Guides (`#guides`)**: 12 crop threat guides with live search and quick crop filter chips.
- **Print / Export Report**: Print-friendly layout and downloadable `.txt` scan report for demos and project documentation.

---

## Run on Any System

### Windows
Double-click **`start.bat`**, or run:
```powershell
npm start
```
Then open `http://localhost:3000` (or set `PORT=3001` if port `3000` is busy).

### macOS / Linux / Chromebook
```sh
chmod +x start.sh
./start.sh
```
(Or run `npm start`.)

### Docker
```sh
docker build -t fieldguard .
docker run -p 3000:3000 -e ANTHROPIC_API_KEY=sk-ant-... fieldguard
```
*(Omit `-e ANTHROPIC_API_KEY=...` to run in offline/local camera mode.)*

---

## Publish Online (HTTPS — Works on Any Phone or PC!)

> **Why HTTPS matters:** Modern browsers only allow live webcam/phone camera access (`getUserMedia`) on **HTTPS** (`https://...`) or **`localhost`**. Publishing to a free HTTPS host lets judges, professors, and phones open FieldGuard with full camera support from anywhere.

### Option 1: Render.com (Easiest — One-Click Blueprint)
1. Push this `fieldguard` folder to a new **GitHub** repository (`.env` is safely ignored by `.gitignore`).
2. Go to [render.com](https://render.com) → **New** → **Blueprint** → select your GitHub repo.
   - Render automatically reads `render.yaml` (free tier, Node.js, health check at `/healthz`).
3. When prompted, enter your `ANTHROPIC_API_KEY` (optional — leave blank if you only want the camera & local visual check).
4. Click **Apply**. Render gives you a live **`https://fieldguard-xxxx.onrender.com`** link you can open on any phone or computer!

### Option 2: Railway / Fly.io / Any Node Host
- **Build command:** `node --check server.js` (or none — zero dependencies!)
- **Start command:** `npm start` (`node server.js`)
- **Health check:** `/healthz`
- **Environment variables:** `HOST=0.0.0.0`, `ANTHROPIC_API_KEY=<your-key>` (optional), `ANTHROPIC_MODEL=claude-sonnet-5-6` (optional).
- Platform-assigned `PORT` is respected automatically.

### Option 3: Quick Temporary Link from Your Laptop (No GitHub Needed)
While `node server.js` is running on port `3001`, create a free temporary HTTPS URL with Cloudflare Tunnel:
```powershell
npx cloudflared tunnel --url http://localhost:3001
```
Share the printed `https://*.trycloudflare.com` link during your live demo (works on phones with full camera access!).

---

## Enabling AI Plant Identification
- **Locally:** Open `.env` in this folder, set `ANTHROPIC_API_KEY=sk-ant-...`, save the file, and click **Re-check AI status** on the **Scan plant** page.
- **When published:** Add `ANTHROPIC_API_KEY` in your host's Environment Variables dashboard and redeploy.

> **Security Note:** `.env` is ignored by `.gitignore` and `.dockerignore` so your API key is never committed or exposed in browser JavaScript.

## Project Structure
- `index.html` — Single-file frontend (HTML, CSS, vanilla JS, WebRTC Camera, Canvas HSV analyzer, inline SVG favicon & Open Graph tags)
- `server.js` — Zero-dependency Node.js server (`GET /`, `GET /status`, `GET /healthz`, `POST /identify`)
- `package.json` — Standard Node.js manifest & scripts (`npm start`)
- `Dockerfile` / `.dockerignore` — Container build for any cloud or local Docker host
- `render.yaml` — One-click Render.com HTTPS deployment blueprint
- `start.bat` / `start.sh` — Cross-platform launchers (Windows, macOS, Linux)
- `.env.example` / `.env` — Server-side environment configuration
- `.gitignore` — Prevents committing secrets

## Disclaimer
FieldGuard is an educational college project. Visual checks and AI outputs are screening aids only — always confirm diagnoses with a local agronomist or extension officer before treating crops.
