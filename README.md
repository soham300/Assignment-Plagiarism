# AssignCheck

### Originality, verified in seconds.

**AssignCheck is a full-stack academic plagiarism detection web application built with React, Vite, Node.js, Express, and MongoDB.** It connects document parsing, 4-gram fingerprint analysis, multi-mode comparison, highlighted text inspection, and session reporting into a single unified workspace.

Students and educators can verify individual assignments against an indexed reference corpus, detect peer-to-peer copying across multiple student submissions, or evaluate an entire batch of student files against a teacher's reference answer.

[Live Website](https://assignment-plagiarism-frontend-react.onrender.com/) · [Backend API](https://assignment-plagiarism-zcmo.onrender.com/) · [GitHub Repository](https://github.com/soham300/Assignment-Plagiarism) · [Local Setup](#local-setup) · [Screenshot Walkthrough](#screenshot-walkthrough) · [Handled Edge Cases](#handled-edge-cases)

![AssignCheck React landing page](src/Assets/01-landing.png)

## Contents

- [Why AssignCheck](#why-assigncheck)
- [Features](#features)
- [Comparison Modes](#comparison-modes)
- [Application Flow](#application-flow)
- [Screenshot Walkthrough](#screenshot-walkthrough)
- [How Plagiarism Detection Works](#how-plagiarism-detection-works)
- [Architecture and Technology](#architecture-and-technology)
- [Repository Structure](#repository-structure)
- [Local Setup](#local-setup)
- [Render Deployment](#render-deployment)
- [API Overview](#api-overview)
- [Handled Edge Cases](#handled-edge-cases)
- [Current Scope](#current-scope)
- [Author](#author)

## Why AssignCheck

Reviewing academic submissions manually makes it difficult to spot **copied passages, shared paragraphs across student files, and unattributed matches against reference material**.

AssignCheck brings all three checks into a single workflow:

- Parse `.pdf`, `.docx`, and `.txt` documents directly in the browser without manual copy-pasting.
- Compare an assignment against a MongoDB-indexed reference corpus to identify matched topics.
- Run pairwise comparisons across multiple student submissions to surface the highest-similarity pair.
- Batch-compare multiple student submissions against a single teacher reference document.
- Inspect exact overlapping phrases through color-coded inline document highlights.
- Review past checks and generate structured reports backed by persistent user history.

The project evolved from a Vanilla JavaScript application into a modular React Single Page Application (SPA) connected to a Node/Express/MongoDB REST API. Earlier evaluation milestones (`CE1` and `CE2`) are preserved alongside the current React implementation.

## Features

| Area | Implemented functionality | Purpose |
| --- | --- | --- |
| Public website | Landing page, feature breakdown, workflow guide, teacher/student overviews, responsive navigation | Introduces the platform and guides users into authentication or the workspace |
| Account access | JWT-based sign-up and sign-in modal, persistent token storage, profile avatar badge, route protection | Secures user scans and links analysis history to individual accounts |
| Multi-format parser | Client-side extraction for PDF (`pdfjs-dist`), Word (`mammoth`), and plain text (`.txt`), plus drag-and-drop | Converts uploaded files into normalized plain text in memory |
| UserFile vs Database | Single-file upload checked against an indexed MongoDB corpus with topic-level color highlights | Detects matches against stored reference articles and topics |
| Student vs Student | Multi-file upload running pairwise Jaccard similarity across all uploaded submissions | Identifies the highest-similarity student pair with side-by-side highlights |
| Teacher vs Student | Dual dropzones separating student submissions (`S`) from the teacher reference answer (`R`) | Evaluates every student file against the teacher reference with a student switcher |
| Live analysis engine | 6-stage visual progress pipeline (`Text Extraction` through `Report Generation`) | Provides real-time feedback while chunking, fingerprinting, and matching run |
| Reports & history | Detailed report view (`/report`), profile scan history (`/profile`), `sessionStorage` reload recovery | Preserves the latest analysis across refreshes and stores historical results |

## Comparison Modes

| Mode | Required uploads | Comparison target | Output view |
| --- | --- | --- | --- |
| **UserFile vs Database** | 1 user/student assignment | MongoDB 4-gram reference corpus (`POST /database`) | Document viewer with topic-colored highlights + Matched Topics sidebar |
| **Student vs Student** | 2 or more student files | Every unique `(i, j)` pair among uploaded files | Overall similarity score card + side-by-side Panel A and Panel B highlights |
| **Teacher vs Student** | 1+ student files (`S`) + 1 teacher reference (`R`) | Each student submission against the teacher reference | Interactive student list sidebar + individual highlighted student document |

## Application Flow

```mermaid
flowchart TD
    A[Landing page] --> B[Sign up or Log in]
    B --> C[Analyze workspace]
    C --> D{Select comparison mode}
    D -->|UserFile vs Database| E[Upload 1 assignment]
    D -->|Student vs Student| F[Upload 2+ student files]
    D -->|Teacher vs Student| G[Upload student files and teacher reference]
    E --> H[6-stage Analysis Engine]
    F --> H
    G --> H
    H --> I[Highlighted results view]
    I --> J[Detailed report]
    I --> K[Profile and scan history]
```

1. **Authenticate:** Create an account or sign in to receive a JWT token stored in `localStorage`.
2. **Choose a mode:** Select **UserFile vs Database**, **Student vs Student**, or **Teacher vs Student** on `/analyze`.
3. **Upload files:** Drag and drop or browse `.pdf`, `.docx`, or `.txt` files into the active dropzone(s).
4. **Run analysis:** Click **Analyze Assignment** to extract text, build 100-word chunks, generate normalized 4-grams, and compute similarity.
5. **Inspect matches:** Review the similarity percentage, 4-gram match counts, and color-coded text highlights.
6. **Review history:** Open `/report` for a detailed breakdown or `/profile` to view past saved checks.

## Screenshot Walkthrough

The screenshots below show the **current React application** using sample academic documents.

### 1. Landing page and navigation

The public landing page introduces AssignCheck's capabilities and provides direct navigation to authentication and the `/analyze` workspace.

![AssignCheck landing page](src/Assets/01-landing.png)

### 2. User authentication

Users register or sign in through the authentication modal before running analyses and saving results to their account.

![Login and signup modal](src/Assets/02-login-signup.png)

### 3. Upload files across three modes

#### UserFile vs Database

Upload a single assignment to check it against the indexed corpus database.

![UserFile vs Database upload mode](src/Assets/03-mode-database.png)

#### Student vs Student

Upload two or more student submissions to compare every pair and surface the highest-matching duo.

![Student vs Student upload mode](src/Assets/04-mode-student.png)

#### Teacher vs Student

Upload student submissions in the left dropzone (`S`) and the teacher's reference answer in the right dropzone (`R`), with uploaded files listed below each drop box.

![Teacher vs Student dual dropzone mode](src/Assets/05-mode-teacher.png)

### 4. Six-stage analysis progress

Clicking **Analyze Assignment** transitions into the scanning stage, updating progress across text extraction, linear chunking, 4-gram generation, comparison, match detection, and report generation.

![Six-stage scanning animation](src/Assets/06-analysis-animation.png)

### 5. Inspect highlighted results

#### Student vs Student comparison results

Displays the overall similarity percentage, matching 4-gram metrics, and side-by-side panels (`A` and `B`) highlighting shared passages.

![Student vs Student side-by-side results](src/Assets/08-results-student.png)

#### Teacher vs Student comparison results

Allows switching between each uploaded student file in the right sidebar to inspect their individual similarity score and highlighted matches against the teacher reference.

![Teacher vs Student results with student switcher](src/Assets/09-results-teacher.png)

### 6. Detailed report and profile history

Users can open the detailed report or visit their profile dashboard to review previously stored analyses.

![Detailed report and scan history](src/Assets/10-profile-report.png)

## How Plagiarism Detection Works

AssignCheck uses a **deterministic n-gram fingerprinting and Jaccard similarity algorithm**. It does not rely on an external generative AI API to estimate similarity scores.

1. **Text extraction:** Extract raw text from `.pdf` (`pdfjs-dist`), `.docx` (`mammoth`), or `.txt` files directly in the browser.
2. **Text normalization:** Convert text to lowercase, strip non-alphanumeric punctuation, and collapse extra whitespace into clean word tokens.
3. **Linear chunking:** Partition the token stream into sequential **100-word chunks**.
4. **4-gram shingle generation:** Slide a 4-word window across each chunk to produce normalized 4-gram fingerprints (`"word1 word2 word3 word4"`).
5. **Similarity scoring:**
   - **Pairwise modes (Student vs Student / Teacher vs Student):** Compute the intersection and union of unique 4-gram sets across chunks using Jaccard similarity:

     ```text
     Similarity (%) = ( |Grams(A) ∩ Grams(B)| / |Grams(A) ∪ Grams(B)| ) × 100
     ```

   - **Database mode:** Send the assignment's unique 4-grams to `POST /database`, match them against indexed corpus articles in MongoDB, and compute the matched fingerprint ratio.
6. **Contiguous phrase reconstruction:** Merge adjacent matched 4-grams back into full highlighted word spans so users inspect continuous sentences rather than isolated single words.

**Example:** If Document A contains 200 unique 4-grams and Document B contains 200 unique 4-grams with 60 4-grams in common, their union size is `200 + 200 - 60 = 340`, yielding a similarity score of `Math.round((60 / 340) * 100) = 18%`.

## Architecture and Technology

```mermaid
flowchart LR
    U[Browser] --> R[React 19 SPA on Render]
    R --> P[Client File Parser and 4-Gram Engine]
    R --> A[Fetch API Client with JWT]
    A --> E[Express REST API on Render]
    E --> M[Mongoose Models]
    M --> DB[(MongoDB Atlas)]
```

In production, the React frontend is hosted on Render at `[https://assignment-plagiarism-frontend-react.onrender.com/](https://assignment-plagiarism-frontend-react.onrender.com/)` and communicates over HTTPS with the Express API hosted at `[https://assignment-plagiarism-zcmo.onrender.com/](https://assignment-plagiarism-zcmo.onrender.com/)`. During local development, Vite serves the React SPA on port `5173` and proxies `/api` requests to the local Express server.

| Layer | Technology and responsibility |
| --- | --- |
| Frontend framework | React 19, Vite, reusable functional components, `useState`, `useEffect`, `useRef` |
| Client routing | React Router (`/` landing, `/analyze` workspace, `/report` detailed report, `/profile` history) |
| Document parsing | `pdfjs-dist` (PDF page text extraction), `mammoth` (DOCX raw text extraction), native `File.text()` |
| Detection engine | Shared JavaScript module (`createChunksLinear`, `buildTheGrams`, `calculateChunkPairSimilarity`, `reconstructMatchesFromGrams`) |
| Client persistence | `localStorage` for JWT auth tokens; `sessionStorage` for active report data and refresh recovery |
| Backend API | Node.js, Express (`finalserver.js`), CORS middleware, JWT verification middleware |
| Database | MongoDB Atlas with Mongoose models for users, uploaded file chunks, analysis results, and reference corpus topics |
| Hosting | Render Static Site (React frontend) and Render Web Service (Node/Express API) |

### Main Data Records

| Record | Stores |
| --- | --- |
| `User` | Name, email, hashed password, and account metadata |
| `FileData` | User ID, uploaded file names, file sizes, and 100-word chunk arrays |
| `FileResult` | Comparison mode (`database`, `students`, `teachers`), filenames, similarity scores, and matched phrases |
| `CorpusArticle` | Reference topic titles, source metadata, and indexed 4-grams for database comparison |

## Repository Structure

```text
Assignment-Plagiarism/
├── src/
│   ├── Assets/                    # README walkthrough screenshots
│   ├── CE1/                       # First evaluation milestone
│   ├── CE2/                       # Second evaluation milestone
│   ├── Frontend-React/            # Current React + Vite application
│   │   ├── src/
│   │   │   ├── components/        # Navbar, DropZone, ModeSelector, DatabaseResults, TeachersResult, AuthModal
│   │   │   ├── pages/             # HomePage, AnalyzePage, DetailedReportPage, ProfilePage
│   │   │   ├── styles/            # Component and page CSS stylesheets
│   │   │   ├── utils/             # api.js, auth.js, fileParser.js, plagiarismEngine.js
│   │   │   ├── App.jsx            # Route definitions and global modal/alert state
│   │   │   └── main.jsx           # React root mount
│   │   ├── vite.config.js         # Vite dev server and /api proxy configuration
│   │   └── package.json
│   ├── Scripts/                   # Earlier Vanilla JS logic
│   ├── styles/                    # Earlier Vanilla CSS stylesheets
│   └── Templates/                 # Earlier HTML templates
├── finalserver.js                 # Node.js, Express, and MongoDB backend API
├── package.json                   # Backend dependencies and start scripts
└── README.md
```

## Local Setup

### Requirements

- **Node.js** 18 or newer and npm
- **MongoDB** (local MongoDB Community Server or MongoDB Atlas URI)

### 1. Clone and configure the backend

```bash
git clone https://github.com/soham300/Assignment-Plagiarism.git
cd Assignment-Plagiarism
npm install
```

Create a `.env` file in the root folder (`Assignment-Plagiarism/.env`):

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Express API port | `8005` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/assigncheck` |
| `JWT_SECRET` | Secret key used to sign login tokens | `your-random-secret-key` |
| `FRONTEND_URL` | Allowed frontend origin for CORS | `http://localhost:5173` |

Start the backend server:

```bash
node finalserver.js
```

### 2. Install and start the React frontend

Open a second terminal in `src/Frontend-React/`:

```bash
cd src/Frontend-React
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

## Render Deployment

The deployed application runs as two separate services on Render from the `soham300/Assignment-Plagiarism` repository:

### 1. Backend Web Service (`[https://assignment-plagiarism-zcmo.onrender.com/](https://assignment-plagiarism-zcmo.onrender.com/)`)

| Setting | Value |
| --- | --- |
| Service Type | Web Service |
| Root Directory | `.` (Repository root) |
| Build Command | `npm install` |
| Start Command | `node finalserver.js` |
| Environment Variables | `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL=[https://assignment-plagiarism-frontend-react.onrender.com](https://assignment-plagiarism-frontend-react.onrender.com)` |

### 2. Frontend Static Site (`[https://assignment-plagiarism-frontend-react.onrender.com/](https://assignment-plagiarism-frontend-react.onrender.com/)`)

| Setting | Value |
| --- | --- |
| Service Type | Static Site |
| Root Directory | `src/Frontend-React` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |
| Environment Variables | `VITE_API_URL=[https://assignment-plagiarism-zcmo.onrender.com](https://assignment-plagiarism-zcmo.onrender.com)` |
| Redirects / Rewrites | Source `/*` $\rightarrow$ Destination `/index.html` (`Rewrite`) so React Router deep links load cleanly on refresh |

### Common Deployment Notes

| Symptom | Check |
| --- | --- |
| First request after inactivity takes ~30–50 seconds | Free-tier Render Web Services spin down when idle; waking the backend URL resolves subsequent requests |
| Browser blocks API calls with a CORS error | Ensure `FRONTEND_URL` in the backend environment matches `[https://assignment-plagiarism-frontend-react.onrender.com](https://assignment-plagiarism-frontend-react.onrender.com)` without a trailing slash |
| Refreshing `/analyze` or `/report` returns a 404 | Confirm the `/*` $\rightarrow$ `/index.html` rewrite rule is configured in Render's **Redirects/Rewrites** tab |

## API Overview

Protected endpoints expect `Authorization: Bearer <token>` in the request header.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/signup` (or `/api/auth/register`) | Register a new user account |
| POST | `/login` (or `/api/auth/login`) | Authenticate credentials and return a JWT |
| GET | `/profile` | Fetch the authenticated user's profile details |
| POST | `/database` | Query the MongoDB corpus index with normalized 4-grams |
| PUT | `/filedata` | Save uploaded file metadata and 100-word chunks |
| GET | `/filedata` | Retrieve saved file metadata for the current user |
| PUT | `/fileresult` | Save completed plagiarism comparison results |
| GET | `/fileresult` | Retrieve past plagiarism reports for the current user |

## Handled Edge Cases

| Edge case | Handling |
| --- | --- |
| Unauthenticated user clicks **Analyze Assignment** | Blocks execution and opens the Login modal via `onOpenAuth('login')` |
| Insufficient files for the selected mode | Disables **Analyze Assignment** until 1 file (`database`), 2+ files (`student`), or 1 teacher + 1+ student files (`reference`) are uploaded |
| Duplicate file dropped in the same session | Deduplicates incoming files using `${file.name}-${file.size}` keys |
| Switching from multi-file mode to `database` mode | Trims `files` to the first selected file and clears `teacherFile` |
| Empty or whitespace-only document text | Guards division by zero (`uniqueGrams.length > 0 ? ... : 0`) to prevent `NaN%` scores |
| Special HTML characters inside uploaded documents | Escapes raw text before injecting highlight `<span>` tags so document text executes safely as text |
| API error or sleeping backend during analysis | Catches network errors, displays an alert banner, and resets the view back to `'upload'` instead of hanging on the scanning screen |
| Page reload after viewing a report | Restores `reportData`, `lastSessionMode`, and `lastSessionResult` from `sessionStorage` |

## Current Scope

- **Deterministic lexical matching:** Detection is based on normalized 4-gram overlap and Jaccard similarity. Deep semantic paraphrasing or AI-generated rewriting without shared 4-grams is outside the current scope.
- **Client-side text extraction:** PDF and DOCX parsing runs in the browser using `pdfjs-dist` and `mammoth`; scanned image-only PDFs without an embedded text layer require OCR preprocessing.
- **Unified workspace access:** Users sign in with a standard account and choose any of the three analysis modes (`Database`, `Student vs Student`, or `Teacher vs Student`) directly from the workspace.

## Author

| Contributor | Role & Contribution |
| --- | --- |
| [Soham Luthra](https://github.com/soham300) | Full-stack architecture, React SPA migration, client-side document parsing, 4-gram detection engine, and Render deployment |