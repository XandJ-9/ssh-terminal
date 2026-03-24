# SSH Terminal (WebSSH)

Web-based SSH terminal with a FastAPI backend and React frontend.

## Architecture

- **Frontend**: React + TypeScript + Tailwind CSS — terminal UI with WebSocket communication
- **Backend**: FastAPI + Paramiko — real SSH connections via WebSocket

## Quick Start

### 1. Start the backend

```bash
cd backend
pip install -r requirements.txt
python main.py
```

The backend runs on `http://localhost:8000`.

### 2. Start the frontend

```bash
pnpm install
pnpm dev
```

The frontend runs on `http://localhost:5173` and proxies `/api` requests to the backend.

### 3. Connect

Open `http://localhost:5173`, fill in the SSH connection details (host, port, username, password/key), and click **Connect**.

## API Endpoints

| Method   | Path                        | Description                     |
| -------- | --------------------------- | ------------------------------- |
| POST     | `/api/connect`              | Establish SSH connection        |
| DELETE   | `/api/sessions/{id}`        | Close SSH session               |
| GET      | `/api/sessions`             | List active sessions            |
| WS       | `/api/ws/{session_id}`      | Terminal I/O WebSocket          |

### WebSocket Protocol

**Client → Server:**
```json
{"type": "input", "data": "ls -la\r"}
{"type": "resize", "cols": 120, "rows": 40}
```

**Server → Client:**
```json
{"type": "output", "data": "...terminal output..."}
```
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
