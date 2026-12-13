# BriefReady 🚀
### From Project Requirements to Execution-Ready Plans

BriefReady is an AI-powered project planning and management platform that transforms unstructured project requirements into structured, actionable execution plans.

Instead of manually breaking down ideas, defining scope, organizing tasks, managing dependencies, and planning schedules, BriefReady uses AI to streamline the process — helping teams move from *what needs to be built* to *how it should be executed*.

🌐 **Live Application:** https://brief-ready-frontend.onrender.com  
⚙️ **Backend:** https://brief-ready-backend-hepb.onrender.com

---

## ✨ What is BriefReady?

Project planning often begins with scattered ideas, vague requirements, and an unclear understanding of the work involved.

BriefReady addresses this gap through an integrated AI-powered workflow that helps convert project requirements into structured plans, organize execution, and extract actionable intelligence from feedback.

The platform brings together requirement analysis, task generation, dependency management, workload scheduling, and feedback intelligence in one workspace.

## 🚀 Key Features

### 1. AI-Powered Requirement Analysis
- Analyze natural-language project requirements using Google's Gemini models.
- Extract important project information and identify key requirements.
- Convert vague project descriptions into a more structured understanding of the proposed solution.

### 2. Intelligent Task Planning
- Generate structured task plans from analyzed requirements.
- Break larger tasks into manageable subtasks.
- Organize project scope into actionable units of work.

### 3. Dependency & Progress Management
- Define relationships and dependencies between tasks.
- Identify blocking relationships.
- Track task progress and understand execution status.

### 4. Intelligent Workload Scheduling
- Generate structured project schedules.
- Organize tasks around dependencies and workload considerations.
- Provide a clearer view of task execution and project timelines.

### 5. AI-Powered Feedback Intelligence
- Analyze project and client feedback.
- Identify recurring feedback themes.
- Generate improvement suggestions.
- Produce actionable insights and marketing-oriented drafts from feedback.

## 🧠 How It Works

BriefReady follows an integrated workflow:

1. **Input:** Provide a natural-language description of your project.
2. **Analyze:** Gemini processes the requirements and extracts relevant information.
3. **Plan:** Generate structured tasks and subtasks.
4. **Organize:** Manage dependencies, blockers, and progress.
5. **Schedule:** Generate a workload-aware execution plan.
6. **Improve:** Analyze feedback and generate actionable recommendations.

The result is a more structured transition from project ideation to execution.

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Java 17, Spring Boot 3.4.5 |
| AI Integration | Google Gemini API |
| Build Tool | Apache Maven |
| Deployment | Render |
| Containerization | Docker |
| Data Handling | Browser LocalStorage |

## 🏗️ Architecture

BriefReady uses a frontend-backend architecture.

```text
              USER
                |
                v
       FRONTEND (HTML/CSS/JS)
                |
                | REST API Requests
                v
       SPRING BOOT BACKEND
                |
          +-----+------+
          |            |
          v            v
     Gemini API    Scheduling
          |         Services
          |            |
          +-----+------+
                |
                v
       Structured Responses
                |
                v
          FRONTEND UI
```

The frontend communicates with the Spring Boot backend through REST endpoints. The backend handles AI-powered operations and scheduling logic, returning structured responses to the interface.

## 📂 Project Structure

```text
Brief_Ready/
│
└── briefready/
    │
    ├── index.html
    ├── workspace.html
    ├── config.js
    ├── workspace.js
    │
    └── backend/
        ├── Dockerfile
        ├── .dockerignore
        ├── pom.xml
        └── src/
            └── main/
                ├── java/
                └── resources/
```

## ⚙️ Running Locally

### Prerequisites

- Java 17 or later
- Apache Maven
- A modern web browser
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone -b checkpoint/milestones-4-5 https://github.com/batrakavya23-cmyk/Brief_Ready.git

cd Brief_Ready
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd briefready/backend
```

Set your Gemini API key as an environment variable.

**Windows PowerShell:**

```powershell
$env:GEMINI_API_KEY="your_api_key"
```

### 3. Run the Backend

```bash
mvn spring-boot:run
```

The backend runs on:

```text
http://localhost:8080
```

### 4. Configure the Frontend

For local development, update `briefready/config.js` so the API base URL points to:

```javascript
http://localhost:8080
```

Serve the `briefready/` directory using a local static HTTP server and open the application in your browser.

Make sure the backend CORS configuration allows your local frontend origin.

## 🔐 Environment Variables

The backend uses environment variables for configuration.

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API authentication |
| `BRIEFREADY_CORS_ORIGINS` | Allowed frontend origins |
| `PORT` | Backend server port |
| `GEMINI_MODEL` | Gemini model configuration |
| `GEMINI_API_SURFACE` | Gemini API surface configuration |
| `GEMINI_THINKING_LEVEL` | Optional thinking-level configuration |

Never commit API keys or other secrets to GitHub.

## ☁️ Deployment

BriefReady is deployed on Render using separate frontend and backend services.

| Component | Deployment |
|---|---|
| Frontend | Render Static Site |
| Backend | Render Web Service |
| Backend Runtime | Docker |
| AI Integration | Google Gemini API |

The frontend communicates with the deployed backend through a centrally configured API base URL.

**Live Links:**

- Application: https://brief-ready-frontend.onrender.com
- Backend: https://brief-ready-backend-hepb.onrender.com

## 🔮 Future Scope

Potential areas for further development include:

- Collaborative project workspaces.
- User authentication and role-based access.
- Persistent cloud-based project storage.
- Integration with project management platforms.
- Advanced resource allocation and optimization.
- More detailed project analytics and progress insights.

## 👩‍💻 Author

**Kavya Batra**

Computer Science & Engineering | AI/ML Developer

GitHub: [@batrakavya23-cmyk](https://github.com/batrakavya23-cmyk)

---

*Built to make the journey from an idea to an executable project plan more intelligent, structured, and efficient.*
