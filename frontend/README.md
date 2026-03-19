# InsightUBC Frontend

React frontend for the InsightUBC backend. The UI combines CRUD workflows, advanced query building, bulk dataset upload, and three checkpoint 2 insight views that run from backend data with no manual TA setup.

## Requirements

- Node.js `>=24 <25`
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

- Frontend UI: `http://localhost:3000`
- Backend API: `http://localhost:4321/api`

### Demo Mode

```bash
# from frontend/
yarn demo
```

`yarn demo` builds the frontend into `frontend/public/`, starts the backend with `DATA_DIR=frontend/demo_data`, and serves the full app at `http://localhost:4321`.

The demo data already includes both course-offerings and facilities resources, so TAs do not need to upload anything before opening the Insights tab.

## Insights Dashboard

The dashboard uses backend REST data as the source of truth:

- one `/api/v2/search` request for `course_offerings`
- one `/api/v2/search` request for `facilities`
- client-side aggregation and filtering for the visualizations

### 1. Course Performance Trend

What it shows:
- A line chart of average section grade by year.
- Filters for department and an optional specific course.
- Hovering a point reveals the exact year, average, and number of sections behind it.

Why UBC would care:
- Department heads can see whether a course family is becoming easier, harder, or more volatile over time.
- This helps with curriculum reviews, instructor support, and planning when a foundational course shows sustained movement in student outcomes.

### 2. Course Risk Hotspots

What it shows:
- A horizontal bar chart ranking courses by fail rate.
- Filters for department, year, and how many top courses to show.
- Hovering a bar reveals fail rate, enrollment, and section count.

Why UBC would care:
- This makes it easy to spot courses where students are disproportionately struggling.
- A dean, program chair, or advising team could use this view to target tutoring, instructional redesign, or scheduling changes where the risk is highest.

### 3. Facilities Capacity Mix

What it shows:
- A stacked bar chart of total seats by building, broken down by room type.
- Filters for room type and the number of buildings to compare.
- Hovering a segment reveals the building, room type, seats, and room count behind that segment.

Why UBC would care:
- Facilities planners can quickly identify which buildings hold the most teaching capacity and what kinds of rooms dominate that capacity.
- This is useful for space planning, renovation prioritization, and deciding where specialized or flexible teaching rooms are lacking.

## Bulk Upload UI

The bulk upload panel targets `/api/v2/datasets` and supports both supported kinds:

- `course_offerings`
- `facilities`

Behavior:
- the UI polls `/api/v2/datasets/{id}` until the job completes or fails
- completed `course_offerings` uploads refresh the course explorer list
- completed `facilities` uploads show building and room stats in the status card

## Demo Data Files

Demo mode seeds the backend from consolidated JSON resources in `frontend/demo_data`:

- `courses.json`
- `sections.json`
- `buildings.json`
- `rooms.json`
- `datasets.json`

The facilities seed files were generated from the real `campus.zip` upload pipeline so the demo matches actual persisted backend output.

## Notes

- `frontend/public/` is generated output from `yarn build` and `yarn demo`.
- The source of truth for the UI is `frontend/src/`.
- Root backend validation commands such as `yarn test` and `yarn build` should be run from the repo root.
