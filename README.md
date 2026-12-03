<div align="center">

<img src="docs/screenshots/banner.jpg" alt="AssignCheck — Classroom Plagiarism & Similarity Platform" width="100%" />

<br/><br/>

[![Repo](https://img.shields.io/badge/GitHub-Assignment--Plagiarism-4f46e5?style=for-the-badge&logo=github)](https://github.com/soham300/Assignment-Plagiarism)
[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=0b1020)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white)](https://vite.dev)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com)
[![jsPDF](https://img.shields.io/badge/Export-Vector%20PDF-ef4444?style=flat-square)](https://github.com/parallax/jsPDF)
[![Theme](https://img.shields.io/badge/Theme-Light%20%26%20Dark-818cf8?style=flat-square)](#screenshots)

<br/>

> **Transparent plagiarism and similarity analysis built for classrooms.**  
> Parse PDF, DOCX, PPTX, TXT, or pasted text locally in the browser, run configurable N-gram Jaccard analysis with academic exclusions, review entire classes through interactive grids and heatmaps, and export vector PDF or CSV reports.

</div>

---

## How It Works

<div align="center">
  <img src="docs/screenshots/how_it_works.jpg" alt="How AssignCheck Works" width="92%" />
</div>

1. **Upload or Paste** — Drag and drop `.pdf`, `.docx`, `.pptx`, or `.txt` files (including folders), or switch to **Paste Text** for instant checks. Scanned PDFs with minimal text layers trigger an extraction warning.
2. **Filter & Tune** — Choose **Student vs Student** (`2+` peer comparison) or **Teacher vs Student** (`1-to-N` classroom batch). Configure `3 / 4 / 6`-gram sensitivity, `25`-word chunk overlap, quote/bibliography/question-template exclusions, and custom risk cutoffs.
3. **Engine & Vault** — Client-side symmetric chunked Jaccard analysis computes similarity scores, chunk-by-chunk overlap matrices, and optional cross-checks against previously uploaded documents in your MongoDB vault.
4. **Grid Review & Export** — Explore **Cards Grid**, **Table View**, **Chunk Heatmap**, and **Peer Cross-Check Matrix**, save verdicts and teacher remarks, jump through matched phrases side-by-side, and export **Vector PDF** or **CSV**.

---

## Screenshots

### Landing Page — Light & Dark Mode

<table>
  <tr>
    <td width="50%" align="center">
      <b>Light Theme</b><br/>
      <img src="docs/screenshots/home_light.png" alt="AssignCheck Home Light Mode" width="100%" />
    </td>
    <td width="50%" align="center">
      <b>Dark Theme</b><br/>
      <img src="docs/screenshots/home_dark.png" alt="AssignCheck Home Dark Mode" width="100%" />
    </td>
  </tr>
</table>

### Batch Analyzer, Paste Mode & Academic Exclusions

<div align="center">
  <img src="docs/screenshots/check_workspace.png" alt="AssignCheck Upload, Paste Text, and Exclusions Workspace" width="92%" />
</div>

### Teacher Classroom Grid Dashboard — Cards & Table Views

<table>
  <tr>
    <td width="50%" align="center">
      <b>Cards Grid & Risk Distribution</b><br/>
      <img src="docs/screenshots/report_teacher_grid.png" alt="Teacher Classroom Grid Dashboard" width="100%" />
    </td>
    <td width="50%" align="center">
      <b>Sortable Table & Verdict Review</b><br/>
      <img src="docs/screenshots/report_table_view.png" alt="Classroom Report Table View and Verdicts" width="100%" />
    </td>
  </tr>
</table>

### Chunk Heatmap (Dark Mode) & Peer Cross-Check Matrix

<table>
  <tr>
    <td width="50%" align="center">
      <b>Chunk Heatmap & Verdict Bar (Dark Mode)</b><br/>
      <img src="docs/screenshots/report_heatmap_dark.png" alt="Chunk Heatmap and Teacher Verdicts in Dark Mode" width="100%" />
    </td>
    <td width="50%" align="center">
      <b>Student × Student Peer Cross-Check</b><br/>
      <img src="docs/screenshots/report_peer_matrix.png" alt="Peer Cross-Check Collusion Matrix" width="100%" />
    </td>
  </tr>
</table>

### Side-by-Side Phrase Inspector & Navigator

<div align="center">
  <img src="docs/screenshots/report_diff_highlights.png" alt="Side-by-Side Highlighted Diff and Phrase Navigator" width="92%" />
</div>

### Session History & Profile Dashboard

<table>
  <tr>
    <td width="50%" align="center">
      <b>Analysis History (Search, Filter, Rename & Delete)</b><br/>
      <img src="docs/screenshots/history_sessions.png" alt="Analysis History Session Management" width="100%" />
    </td>
    <td width="50%" align="center">
      <b>Profile & Uploaded Files (Dark Mode)</b><br/>
      <img src="docs/screenshots/profile_dark.png" alt="Profile Dashboard in Dark Mode" width="100%" />
    </td>
  </tr>
</table>

---

## Features

| Document Input & Parsing | Similarity Engine & Controls | Classroom Reporting & Management |
|:---|:---|:---|
| `.pdf` text extraction (`pdfjs-dist`) | Strict (`3`-gram), Balanced (`4`-gram), Exact (`6`-gram) | **4 Grid Views**: Cards, Table, Chunk Heatmap, Peer Matrix |
| `.docx` parsing (`mammoth`) | Optional `25`-word sliding chunk overlap | Live search, risk-tier filter pills & multi-column sorting |
| `.pptx` slide text parsing (`jszip`) | Exclude `"quoted text"` & bibliography sections | Persistent teacher verdicts (`Cleared`, `Reviewed`, `Flagged`) & notes |
| `.txt`, `.md`, `.csv` & direct **Paste Text** | Exclude boilerplate question-paper templates | Synchronized side-by-side diff with **Phrase Navigator** |
| Scanned PDF low-text detection banner | Customizable Moderate / High risk `%` cutoffs | Direct multi-page **Download PDF** (`jspdf`) & **CSV** export |
| Reusable **Teacher Reference Library** | **Vault Cross-Check** against past uploads | Session History rename, delete, search, plus **Light / Dark Mode** |

---

## Tech Stack

| Layer | Technologies |
|:---|:---|
| **Frontend** | React `19`, React Router DOM `7`, Vite `6` |
| **Parsing & Export** | `pdfjs-dist` (`4.10`), `mammoth` (`1.8`), `jszip` (`3.10`), `jspdf` (`4.2`) |
| **Backend** | Node.js `18+`, Express `5`, Mongoose `9`, `dotenv`, `cors` |
| **Authentication** | JWT Bearer tokens (`jsonwebtoken`), password hashing (`bcrypt`) |
| **Database** | MongoDB (local or MongoDB Atlas) |

---

## Project Structure

```text
Assignment-Plagiarism/
├── server.js                              # Express API server & React dist static host
├── package.json                           # Root scripts & backend dependencies
├── .env.example                           # Environment variable template
├── .gitignore                             # Clean Node / Vite / environment ignore rules
├── docs/
│   └── screenshots/                       # README banner, workflow diagram & UI captures
└── src/
    ├── Backend/
    │   ├── Config/db.js                   # Mongoose connection (MONGO_URI / MONGODB_URI)
    │   ├── Controllers/                   # Request handlers (auth, vault/refs, results/reviews)
    │   │   ├── usercontrollers.js
    │   │   ├── filecontroller.js
    │   │   └── fileresultcontroller.js
    │   ├── Middleware/
    │   │   ├── jsonwebtoken.js            # JWT verification & email extraction
    │   │   └── passwordhash.js            # bcrypt password hashing helpers
    │   ├── Models/
    │   │   ├── usermodels.js              # User accounts schema
    │   │   ├── filemodel.js               # Stored file chunks vault & reusable references
    │   │   └── fileresultmodel.js         # Analysis sessions, thresholds & teacher reviews
    │   └── Routes/
    │       ├── user.routes.js             # Auth & profile routes
    │       ├── file.routes.js             # Vault filedata & teacher reference library routes
    │       └── file.result.routes.js      # Results, reviews & session rename/delete routes
    └── Frontend/
        ├── package.json                   # Frontend dependencies & Vite scripts
        ├── vite.config.js                 # Dev server & /api proxy configuration
        └── src/
            ├── App.jsx                    # Router & Theme/Auth/Notification providers
            ├── components/
            │   ├── home/                  # HeroStage, StudentStage, TeacherStage, ReportPreview
            │   ├── report/                # TeacherGridDashboard (Cards, Table, Heatmap, Matrix)
            │   ├── Navbar.jsx             # Navigation + Light/Dark theme toggle
            │   └── AuthModal.jsx          # Login & signup modal
            ├── pages/
            │   ├── HomePage.jsx           # Product overview & interactive showcase
            │   ├── CheckAssignPage.jsx    # Multi-mode upload, paste, exclusions & analysis flow
            │   ├── DetailedReportPage.jsx # Full batch/pair inspector, diff navigator & PDF export
            │   ├── HistoryPage.jsx        # Saved session browser with search, rename & delete
            │   └── ProfilePage.jsx        # Account overview & activity metrics
            ├── services/api.js            # REST API client with JWT injection
            ├── styles/                    # Semantic light/dark theme stylesheets
            └── utils/
                ├── documentParser.js      # Client-side PDF, DOCX, PPTX & TXT extraction
                ├── plagiarism.js          # Chunking, exclusions, N-gram Jaccard & peer matrix
                ├── formatters.js          # Batch metrics, risk badges & CSV export
                └── pdfReport.js           # Client-side multi-page vector PDF report builder
```

---

## Local Setup

### Prerequisites

- **Node.js v18+**
- **MongoDB** (local instance or MongoDB Atlas cluster)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/soham300/Assignment-Plagiarism.git
cd Assignment-Plagiarism

# Install backend dependencies
npm install

# Install frontend dependencies
npm run install:frontend
```

### 2. Configure Environment

Create `.env` in the repository root (based on `.env.example`):

```bash
copy .env.example .env
```

```env
PORT=8005
MONGO_URI=mongodb://127.0.0.1:27017/assigncheck
JWT_SECRET=replace_with_a_long_random_secret_at_least_32_chars
CLIENT_ORIGIN=http://localhost:5173
```

### 3. Run the Application

#### Option A — Single Production Server (Express serving built React UI)

```bash
npm run build:frontend
npm start
```

Open **[http://localhost:8005](http://localhost:8005)**

#### Option B — Development Mode (Hot Reload Backend + Vite Dev Server)

Run in two terminals:

```bash
# Terminal 1: Express API on port 8005
npm run dev:backend

# Terminal 2: Vite React dev server on port 5173 (proxies /api -> localhost:8005)
npm run dev:frontend
```

Open **[http://localhost:5173](http://localhost:5173)**

> Note: Guest mode lets anyone test local file parsing, exclusions, classroom grid visualization, and PDF/CSV export without signing in. Sign in to save history sessions, teacher reviews, and reusable reference documents in MongoDB.

---

## API Reference

All routes are mounted under `/api` (and mirrored at `/` for compatibility). Protected endpoints expect `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Purpose |
|:---|:---|:---:|:---|
| `POST` | `/api/users` | — | Register user account |
| `POST` | `/api/users/login` | — | Authenticate user and issue JWT |
| `GET` | `/api/profile` | JWT | Fetch authenticated user profile |
| `GET` | `/api/filedata` | JWT | Load user's saved document vault chunks |
| `PUT` | `/api/filedata` | JWT | Append analyzed document chunks to vault |
| `GET` | `/api/references` | JWT | List saved teacher reference documents |
| `POST` | `/api/references` | JWT | Save a reusable teacher reference document |
| `DELETE` | `/api/references/:refId` | JWT | Remove a saved teacher reference |
| `GET` | `/api/fileresult` | JWT | Fetch saved analysis sessions & reports |
| `PUT` | `/api/fileresult` | JWT | Store a new analysis session |
| `PATCH` | `/api/fileresult/review` | JWT | Save teacher verdict and remarks on a submission |
| `PATCH` | `/api/fileresult/session` | JWT | Rename a saved analysis session |
| `DELETE` | `/api/fileresult/session` | JWT | Delete a saved analysis session |

---

## Similarity Algorithm Overview

1. **Preprocessing & Exclusions**: Optional stripping of double-quoted passages (`"..."`), detected `References` / `Bibliography` / `Works Cited` trailing sections, and question-template n-grams before indexing.
2. **Sliding Chunking**: Normalizes documents into token streams and segments them into `100`-word chunks (with optional `25`-word boundary overlap so copied prose straddling chunk boundaries still scores accurately).
3. **Symmetric N-Gram Jaccard**: Builds `3`-gram, `4`-gram, or `6`-gram sets per chunk and computes:

$$\text{Similarity}(A, B) = \frac{|\text{Grams}(A) \cap \text{Grams}(B)|}{|\text{Grams}(A) \cup \text{Grams}(B)|} \times 100\%$$

4. **Chunk Heatmap & Peer Cross-Check**: Maps each student submission across individual teacher reference sections (`C1..Cn`) and computes pairwise `Student × Student` Jaccard scores to detect peer collusion independently of teacher material.

---

<div align="center">

**[soham300/Assignment-Plagiarism](https://github.com/soham300/Assignment-Plagiarism)**

</div>
