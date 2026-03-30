# Cuong's Custom Camper Truck — Build Journey Web App

A Python Flask web app to document and showcase the journey of building and customizing a camper truck. Built for the off-grid and outdoor community. **Ready to deploy on Render.com.**

## Features

- **Build Timeline** — Add each step of your build with dates, descriptions, photos, and videos
- **3D Image Viewer** — Click any photo to view it as a 3D object you can spin, rotate, and zoom (Three.js)
- **YouTube & Social Embeds** — Paste YouTube, Vimeo, or any social media URL to embed or link videos
- **Custom Links** — Add multiple links per step (parts lists, tutorials, social posts)
- **Server-Side Image Upload** — Images are uploaded to the server (not stored in browser)
- **SQLite Database** — All data persisted in a real database
- **Image Carousel** — Multiple images per step display as a swipeable carousel
- **Responsive Design** — Looks great on desktop, tablet, and mobile
- **Outdoor Theme** — Earth tones, forest greens, and rugged typography

## Run Locally

### 1. Install Python dependencies

```bash
cd "Cuong Custom Camper Truck"
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 2. Run the app

```bash
python app.py
```

Open `http://localhost:5000` in your browser.

## Deploy to Render.com

### Option A: One-click with render.yaml (recommended)

1. Push this folder to a GitHub repository
2. Go to [Render Dashboard](https://dashboard.render.com)
3. Click **New > Blueprint**
4. Connect your GitHub repo
5. Render will auto-detect the `render.yaml` and configure everything
6. Click **Apply** — your site will be live in minutes

### Option B: Manual setup

1. Push this folder to a GitHub repository
2. Go to [Render Dashboard](https://dashboard.render.com)
3. Click **New > Web Service**
4. Connect your GitHub repo
5. Configure:
   - **Runtime:** Python
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120`
6. Add environment variable: `SECRET_KEY` (click "Generate" for a random value)
7. (Optional) Add a **Disk** at mount path `/opt/render/project/src/instance` for persistent database
8. Click **Create Web Service**

### Important: Persistent Storage on Render

Render's free tier has an ephemeral filesystem. To keep your uploaded images and database between deploys:

- **Add a Disk** (Render paid plans) mounted at `/opt/render/project/src/instance`
- Or switch to **PostgreSQL** (Render offers free PostgreSQL) by changing `DATABASE_URL` env var

## How to Use

### Adding a Build Step
1. Scroll to "The Build" section
2. Click **"Add New Step"**
3. Fill in title, date, description
4. Upload photos (drag & drop or click to browse)
5. Paste a YouTube or social media URL
6. Add custom links (parts, tutorials, etc.)
7. Click **Save Step**

### Viewing Images in 3D
- Click any image in the timeline or gallery
- The image opens as a 3D box
- **Drag** to spin/rotate
- **Scroll** to zoom in/out

### Editing or Deleting Steps
- Each step has **Edit** and **Delete** buttons

## Tech Stack

- **Python 3.11+** / **Flask** — Web framework
- **Flask-SQLAlchemy** — ORM / database
- **SQLite** — Database (swappable to PostgreSQL)
- **Gunicorn** — Production WSGI server
- **Three.js** (CDN) — 3D image viewer
- **Font Awesome** (CDN) — Icons
- **Google Fonts** — Bebas Neue, Inter, Permanent Marker

## File Structure

```
Cuong Custom Camper Truck/
├── app.py                  # Flask application (routes + API)
├── requirements.txt        # Python dependencies
├── render.yaml             # Render.com deployment config
├── Procfile                # Alternative deployment config
├── .gitignore
├── README.md
├── instance/               # SQLite database (auto-created)
│   └── camper.db
├── static/
│   ├── css/
│   │   └── style.css       # All styles
│   ├── js/
│   │   └── app.js          # Frontend logic
│   └── uploads/            # Uploaded images
└── templates/
    └── index.html          # Jinja2 HTML template
```
