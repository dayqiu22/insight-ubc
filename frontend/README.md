# InsightUBC Frontend

React frontend for the InsightUBC API.

## Requirements

- Node.js `>=24 <25` for backend scripts in the repo root
- Yarn 1.x

## Run Modes

### Development Mode

Run backend and frontend separately.

```bash
# terminal 1 (project root)
yarn start

# terminal 2 (frontend directory)
yarn dev
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4321/api`

### Demo Mode (Seeded Data)

```bash
# from frontend/
yarn demo
```

This command:
1. Builds the React app into `frontend/public/`
2. Starts backend with `DATA_DIR=frontend/demo_data`
3. Serves frontend and API on `http://localhost:4321`

## Frontend Scope

- Uses no organization abstraction
- Reads courses from `/api/v1/courses`
- Reads sections from `/api/v1/courses/{course}/sections`
- Supports bulk dataset upload via `/api/v2/datasets`
- Handles list payloads in both forms:
  - array form: `[...]`
  - paginated form: `{ total, limit, offset, items }`

## Bulk Upload UI

- Select a `.zip` file and submit from the **Bulk Upload** panel.
- Choose either `course_offerings` or `facilities` before uploading.
- The UI polls `/api/v2/datasets/{id}` until `processing` becomes `completed` or `failed`.
- On completed `course_offerings` uploads, the courses list refreshes automatically.
- Facilities uploads display building/room stats from the completed job response.

## Demo Data Format

Seeded backend data in `frontend/demo_data` uses consolidated files:

- `courses.json`
- `sections.json`

## Notes

- `frontend/public/` is generated output from `yarn build` / `yarn demo`.
- Source of truth is `frontend/src/`.
- Root backend scripts (`yarn test`, `yarn build`) require Node 24 due engine constraints.
