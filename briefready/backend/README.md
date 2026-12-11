# BriefReady Backend — Gemini Requirement Intelligence

Spring Boot backend providing AI-assisted requirement extraction and strict evidence verification for the BriefReady freelancer workspace.

## Stack
- Java 17+
- Spring Boot 3.4.5 (Web + Validation)
- Maven
- Official Google Gen AI Java SDK (`com.google.genai:google-genai:2.8.0`) using the Interactions API (`client.interactions.create`) with structured JSON Schema output
- Default model: `gemini-4-hydrogen`

## Environment Configuration

Set the required environment variables before running (never hardcode keys in source or commit `.env` files):

PowerShell:
```powershell
$env:GEMINI_API_KEY = "your-api-key-here"
# Optional override (defaults to gemini-4-hydrogen):
$env:GEMINI_MODEL = "gemini-4-hydrogen"
```

Linux/macOS:
```bash
export GEMINI_API_KEY="your-api-key-here"
export GEMINI_MODEL="gemini-4-hydrogen"
```

The backend runs on port `8080` and allows CORS from `http://127.0.0.1:8765` and `http://localhost:8765` by default (configurable via `BRIEFREADY_CORS_ORIGINS`).

## Running the Backend

```bash
mvn spring-boot:run
```

Or if using IntelliJ IDEA's bundled Maven on Windows:
```powershell
"C:\Program Files\Java\IntelliJ IDEA 2025.3.2\plugins\maven\lib\maven3\bin\mvn.cmd" spring-boot:run
```

## Running Tests

```bash
mvn test
```

## Endpoints
- `GET /api/health` — Returns backend status, active model name, and whether `GEMINI_API_KEY` is configured (does not call Gemini).
- `POST /api/ai/requirements/analyze` — Validates request payload, invokes Gemini Interactions API, and verifies all `evidenceQuote` strings against `originalRequest`.
- `POST /api/ai/task-plan/generate` — Validates that a project scope is `APPROVED` and unmodified since its snapshot, invokes Gemini Interactions API for task decomposition, and validates phases, requirement references, hours, and acyclic dependencies.
