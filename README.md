# Echo

**AI-Powered Automation Agent for Task Planning**

> **One conversation. Multiple actionable outcomes.**

Echo converts meeting discussions into verified, actionable tasks and automatically synchronizes them with **Jira** and **Google Calendar**—eliminating manual task management and keeping project execution and scheduling aligned.

---

## Table of Contents

- [Key Features](#key-features)
- [Automated Task Workflow](#automated-task-workflow)
- [Integration Architecture](#integration-architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Core Objective](#core-objective)

---

## Key Features

### Jira Integration
- Automatically create Jira issues from approved meeting action items.
- Assign tasks to the appropriate team members.
- Set task priority, description, and due dates.
- Track issue status and completion.
- Maintain links between Jira issues and their original meeting context.

### Google Calendar Integration
- Automatically create calendar events for approved tasks.
- Synchronize task deadlines and schedules.
- Add reminders and notifications for upcoming deadlines.
- Update calendar events when task deadlines change.
- Reflect task completion and overdue status.

---

## Automated Task Workflow

1. **Extract:** AI extracts action items from meeting transcripts.
2. **Verify:** Evidence verification validates each extracted task.
3. **Approve:** Human review and approval confirm the tasks.
4. **Create Jira Issues:** Echo creates corresponding Jira issues.
5. **Schedule Events:** Echo creates corresponding Google Calendar events.
6. **Persist:** Jira issue IDs and Calendar event IDs are stored in PostgreSQL.
7. **Synchronize:** Task updates and deadline changes are kept in sync.
8. **Monitor:** Progress and overdue tasks are tracked continuously.

---

## Integration Architecture

```mermaid
flowchart TD
    A[Meeting Transcript] --> B[AI Analysis]
    B --> C[Task Extraction]
    C --> D[Evidence Verification]
    D --> E[Human Approval]
    E --> F[Task Manager]
    F --> G[FastAPI Backend]
    G --> H[(PostgreSQL DB)]
    G --> I[Integration Layer]
    I --> J[Jira Plugin]
    I --> K[Google Calendar]
    J --> J1[Create Issue] --> J2[Track Status]
    K --> K1[Create Event] --> K2[Set Reminders]
    J2 --> L[Task Synchronization]
    K2 --> L
```

---

## Technology Stack

| Layer | Technology |
|---|---|
| Web Frontend | React.js, Vite |
| Mobile Application | Flutter |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| LLM Services | Claude, Groq |
| Speech AI | Sarvam AI |
| AI Architecture | Generative AI, RAG |
| Project Management | Jira REST API / Integration |
| Calendar Management | Google Calendar API |
| Communication | REST APIs |

---

## Project Structure

```text
innov26/
├── backend/
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+

### Backend Setup

```bash
cd backend
python -m venv venv
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

---

## Core Objective

Echo eliminates manual task management by transforming meeting discussions into verified tasks and automatically distributing them across Jira and Google Calendar, keeping project execution and scheduling synchronized.
