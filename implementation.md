
# Job Tracker — Implementation Plan

**Project:** AI Career Copilot  
**Module:** Job Tracker  
**Specification:** PRD v1.0, TRD, and Architecture  
**Date:** 1 January 2027

---

## 1. Purpose

Implement a local-first Job Tracker inside the existing AI Career Copilot application.

The module will allow users to:
- Track all job applications in one place.
- Add applications manually or from existing modules.
- Manage application stages and progress.
- Schedule interviews, assessments, and follow-ups.
- Store notes, recruiter details, and document snapshots.
- Monitor job-search performance through insights.

The implementation must extend the existing application without replacing its architecture or redesigning unrelated modules.

### Core product questions

1. What should I do today?
2. Where does each application stand?
3. What is working in my job search?

---

## 2. Implementation Principles

1. Inspect the existing repository before modifying code.
2. Follow the existing project architecture and coding conventions.
3. Reuse existing UI components, styles, and design tokens.
4. Keep tracker data persistent using IndexedDB.
5. Keep all database operations inside the repository layer.
6. Separate business logic from React components and storage.
7. Make status updates and timeline events transactional.
8. Never automatically change an application status based on AI suggestions.
9. Implement P0 features before P1 and P2.
10. Avoid unnecessary dependencies and unrelated refactoring.
11. Do not use mock data as production functionality.
12. Preserve all existing application functionality.

---

## 3. Technology Stack

Use the existing stack in the `web/` directory.

| Technology | Purpose |
|---|---|
| React 19 | Frontend |
| Vite 6 | Build tooling |
| Tailwind CSS 4 | Styling |
| React Router 7 | Routing |
| Motion | Animations |
| Lucide React | Icons |
| IndexedDB | Persistent local storage |
| idb | IndexedDB wrapper |
| @dnd-kit | Kanban drag and drop |
| Vitest | Automated testing |
| fake-indexeddb | Database testing |

Do not introduce a new backend database or authentication system for P0 and P1.

---

## 4. Development Phases

### Phase 0 — Repository Audit and Planning

Before implementation:

1. Inspect the complete repository structure.
2. Review existing dependencies and package scripts.
3. Inspect the current Git status.
4. Read the Job Tracker PRD, TRD, architecture, and design documents.
5. Review existing routing and workspace navigation.
6. Inspect the following files:

   - `App.jsx`
   - `WorkspaceLayout.jsx`
   - `Home.jsx`
   - `Jobs.jsx`
   - `Analyze.jsx`
   - `Tailor.jsx`
   - `Letter.jsx`

7. Identify reusable components and existing UI patterns.
8. Identify integration requirements and potential conflicts.
9. Prepare a file-by-file implementation plan.

Do not start implementation until the existing architecture is understood.

### Phase 1 — P0: Core Job Tracker

Implement:

- IndexedDB database and schema.
- Repository layer.
- Application creation and editing.
- Application deletion with undo.
- Application list.
- Search, filters, and sorting.
- Application detail panel.
- Status management.
- Application timeline.
- Status-change undo.
- JSON export and import.
- CSV export.
- Persistent storage and error handling.

**Acceptance criteria:**

- Users can create an application with only company and job title.
- Applications remain available after closing and reopening the browser.
- All database access happens through the repository.
- Status changes and timeline events are atomic.
- JSON export can restore all tracker data.
- Invalid imports do not partially modify the database.

### Phase 2 — P1: Productivity and Integrations

Implement:

- Today dashboard.
- Tasks and reminders.
- Interview scheduling.
- Assessment deadlines.
- Calendar export using `.ics`.
- Kanban board.
- Insights dashboard.
- Weekly application goals.
- Quiet application detection.
- Discover Jobs integration.
- Analyze integration.
- Resume Tailor integration.
- Cover Letter integration.

**Acceptance criteria:**

- Users can manage daily job-search activities.
- Applications can be moved between stages using drag, keyboard, or menus.
- Existing modules can add or attach data to applications.
- Resume and cover-letter snapshots remain unchanged when original documents are edited.

### Phase 3 — P2: AI Quick Add

Implement only after P0 and P1 are stable.

Features:

- Paste job descriptions or application information.
- Extract company, role, location, work mode, salary, URL, and deadline.
- Display extracted information for user confirmation.
- Save the confirmed application.

Technical requirements:

- Endpoint: `POST /api/tracker/extract`
- Maximum input: 20,000 characters.
- Use existing `core.llm.generate`.
- Use a Pydantic response schema.
- Treat pasted text as data, never as instructions.
- Rate-limit requests.
- Clearly disclose that extraction text is sent to Google's Gemini API.
- Never save extracted information without user confirmation.

---

## 5. Project Architecture

Use the following dependency structure:

```text
Existing Workspace Pages
          |
          v
    Tracker Screens
          |
          v
      React Hooks
          |
     +----+----+
     |         |
     v         v
 Pure Logic  Repository
                |
                v
             IndexedDB
```

### Architecture rules

- Screens must never access IndexedDB directly.
- Hooks coordinate data and refresh after successful writes.
- Pure business logic must not import React or storage.
- Repository functions must be asynchronous.
- Keep the repository interface independent of the database implementation.

### Suggested folder structure

```text
web/src/
│
├── lib/
│   └── tracker/
│       ├── db.js
│       ├── repo.js
│       ├── status.js
│       ├── metrics.js
│       ├── today.js
│       ├── duplicate.js
│       ├── ics.js
│       ├── transfer.js
│       └── useTracker.js
│
├── components/
│   └── tracker/
│       ├── ApplicationList
│       ├── ApplicationRow
│       ├── StageTrail
│       ├── StageMenu
│       ├── Inspector
│       ├── Timeline
│       ├── TaskList
│       ├── ContactList
│       ├── DocumentList
│       ├── AddSheet
│       ├── Board
│       ├── Toast
│       └── EmptyState
│
└── pages/
    └── workspace/
        └── tracker/
            ├── TrackerLayout
            ├── Today
            ├── All
            ├── BoardView
            ├── Insights
            └── Settings
```

Adapt this structure to existing project conventions where necessary.

---

## 6. Routing and Navigation

Add the following routes:

| Route | Page |
|---|---|
| `/app/tracker` | Today |
| `/app/tracker/all` | All Applications |
| `/app/tracker/board` | Kanban Board |
| `/app/tracker/insights` | Insights |
| `/app/tracker/settings` | Settings |

### Application detail panel

Use a query parameter:

```text
/app/tracker/all?a=<application-id>
```

Requirements:

- Open the application detail panel without losing the underlying page.
- Preserve the current view and scroll position.
- Browser Back must close the panel.
- Direct URLs must open the correct application.
- Invalid application IDs must display a safe not-found state.

### Workspace navigation

Add Job Tracker as a third workspace section.

Update navigation to include:

- Today
- All Applications
- Board
- Insights
- Settings

Additional requirements:

- Match active navigation sections by route path instead of array index.
- Hide `ResumeBar` on tracker routes.
- Use the wide workspace layout.
- Keep mobile navigation usable at 360px.
- Add a Job Tracker card to the workspace home page.

---

## 7. Database Design

Database name:

```text
career-copilot-tracker
```

Database version:

```text
1
```

Use IndexedDB object stores.

### 7.1 Applications Store

```js
{
  id: crypto.randomUUID(),

  company: "",
  role: "",

  status: "saved",

  priority: null,
  source: "other",

  url: "",
  location: "",

  workMode: null,

  employmentType: "",
  experience: "",
  salary: "",

  savedAt: "",

  appliedOn: null,
  deadline: null,

  contacts: [],

  notes: "",

  match: null,

  updatedAt: ""
}
```

Application statuses:

```text
saved
applied
screening
assessment
interview
offer
accepted
rejected
withdrawn
ghosted
```

### 7.2 Events Store

```js
{
  id: crypto.randomUUID(),

  applicationId: "",

  type: "status",

  from: "",
  to: "",

  at: "",

  interview: null,

  text: ""
}
```

Event types:

- status
- interview
- note
- contact

### 7.3 Tasks Store

```js
{
  id: crypto.randomUUID(),

  applicationId: "",

  kind: "followup",

  title: "",

  dueAt: "",

  doneAt: null,

  notes: ""
}
```

Task types:

- followup
- call
- interview
- assessment
- offer
- other

### 7.4 Documents Store

```js
{
  id: crypto.randomUUID(),

  applicationId: "",

  kind: "resume",

  label: "",

  text: "",

  data: null,

  contentHash: "",

  createdAt: ""
}
```

Document types:

- resume
- letter
- jd

### 7.5 Settings Store

```js
{
  key: "settings",

  weeklyGoal: 5,

  quietDays: 21,

  lastExportAt: null
}
```

### Database rules

1. Use UUIDs for record IDs.
2. Store `appliedOn` and `deadline` as `YYYY-MM-DD` calendar dates.
3. Do not store calendar dates as timestamps.
4. Moving to Applied or a later stage sets `appliedOn` if it is empty.
5. Allow users to edit or clear `appliedOn`.
6. Derive the next action from the earliest open task.
7. Determine stages reached using event history.
8. Maintain `updatedAt` for updated records.

---

## 8. Repository Layer

Implement all database operations inside:

```text
lib/tracker/repo.js
```

Required functions:

```js
listApplications()

getApplication(id)

createApplication(input)

updateApplication(id, patch)

changeStatus(id, to, at)

deleteApplication(id)

saveTask(task)

completeTask(id)

addEvent(event)

addDocument(doc)

exportAll()

importAll(file)
```

### Transactional status updates

The `changeStatus()` function must:

1. Read the current application.
2. Capture the previous values.
3. Update application status.
4. Update `updatedAt`.
5. Set `appliedOn` when required.
6. Create a status event.
7. Save the application and event in one transaction.
8. Return an undo operation.

Undo must:

- Remove the exact event created by the status change.
- Restore the previous application values.
- Preserve unrelated later changes where possible.

The UI must update only after the database transaction succeeds.

Display an Undo toast after a successful status change.

### Application deletion

- Delete the application and its associated records consistently.
- Provide an eight-second undo action.
- Restore deleted records if undo is selected.

---

## 9. Business Logic

### 9.1 status.js

Implement:

- Stage definitions.
- Stage labels.
- Stage ordering.
- Active and closed stage groups.
- Stage transition handling.
- `stageReached(events)`.

Stages can move to any other stage because real hiring processes may skip or repeat steps.

### 9.2 duplicate.js

Implement duplicate detection.

Primary matching:

- Cleaned job URL.

Fallback matching:

- Normalized company name.
- Normalized job title.

URL cleaning must:

- Remove `utm_*` parameters.
- Remove `ref`.
- Remove `trk`.
- Remove URL fragments.
- Preserve other query parameters.

When a duplicate is found, show:

- Open Existing.
- Save Anyway.

### 9.3 today.js

Calculate:

- Overdue tasks.
- Tasks due today.
- Interviews in the next seven days.
- Upcoming application deadlines.
- Quiet applications.

Quiet applications:

- Status is Applied or Screening.
- No activity for the configured threshold.
- Default threshold: 21 days.

Suggest reviewing or marking an application as Ghosted. Never change the status automatically.

### 9.4 metrics.js

Calculate:

- Total applications.
- Active applications.
- Applications by stage.
- Response rate.
- Interview rate.
- Offer rate.
- Source performance.
- Resume-version performance.
- Weekly applications.
- Skill gaps.

Metric definitions:

| Metric | Definition |
|---|---|
| Applied | Application has an applied date |
| Reply | Reached Screening, Assessment, Interview, Offer, Accepted, or Rejected |
| Response rate | Applications with a reply / applications applied |
| Interview rate | Applications reaching Interview or later / applications applied |
| Offer rate | Applications reaching Offer or later / applications applied |

Additional rules:

- For fewer than five applied applications, show counts instead of percentages.
- Use event history to determine stages reached.
- Rejection after an interview still counts as reaching Interview.
- Weekly goal defaults to five.
- Weekly reporting runs Monday through Sunday.
- Skill gaps come from saved job-description analyses.

### 9.5 ics.js

Generate valid `.ics` calendar downloads for scheduled tasks.

Ensure:

- Correct date and time formatting.
- Proper text escaping.
- Valid calendar structure.

Do not describe a downloaded calendar file as automatic calendar synchronization.

### 9.6 transfer.js

Implement:

- JSON export.
- JSON import.
- CSV export.
- Schema validation.
- Import merging.

Import rules:

1. Include `schemaVersion`.
2. Validate the entire file before writing.
3. Match records by ID.
4. Newer `updatedAt` wins.
5. Display new, updated, and skipped counts.
6. Do not partially import invalid files.
7. Keep only HTTP and HTTPS links.

CSV security:

Prefix cells beginning with the following characters with an apostrophe:

```text
=
+
-
@
```

This prevents spreadsheet formula injection.

---

## 10. Screen Implementation

### 10.1 Today Dashboard

Display:

- Total applications.
- Active opportunities.
- Interviews.
- Offers.
- Overdue tasks.
- Tasks due today.
- Upcoming interviews.
- Application deadlines.
- Quiet applications.
- Recent activity.
- Weekly application goal.

Provide links to the relevant application or task.

Include meaningful empty states.

### 10.2 All Applications

Features:

- Search company.
- Search job title.
- Search notes.
- Filter by stage.
- Filter by source.
- Filter by priority.
- Sort applications.
- Table/list presentation.
- Quick status updates.
- Add Application action.

Provide clear no-results and empty states.

### 10.3 Kanban Board

Create columns for all default application stages.

Application cards should display:

- Company.
- Job title.
- Location.
- Applied date.
- Priority.
- Next action.

Support:

- Drag and drop.
- Keyboard interaction.
- Menu-based status changes.

All stage changes must use the shared transactional repository function.

### 10.4 Application Detail Panel

Organize details into:

1. Overview.
2. Job information.
3. Application status.
4. Stage history.
5. Activity timeline.
6. Tasks and interviews.
7. Recruiter and contacts.
8. Private notes.
9. Resume documents.
10. Cover letters.
11. Job description.
12. Match score and skill analysis.

Allow users to edit optional fields without making application creation unnecessarily complicated.

### 10.5 Insights Dashboard

Display:

- Application trends.
- Stage distribution.
- Conversion rates.
- Source performance.
- Resume-version breakdown where data exists.
- Skill gaps.
- Weekly application activity.

Explain metric definitions and sample-size limitations.

Never fabricate insights when there is insufficient data.

### 10.6 Settings

Include:

- Weekly application goal.
- Quiet application threshold.
- JSON export.
- JSON import.
- CSV export.
- Delete Tracker Data.

Deleting tracker data must require explicit confirmation.

---

## 11. Existing Module Integrations

### 11.1 Discover Jobs

File:

```text
pages/workspace/Jobs.jsx
```

Add a Save to Tracker action to job cards.

Map available fields:

| Job Finder | Job Tracker |
|---|---|
| title | role |
| company | company |
| location | location |
| description | JD document |
| url | url |
| source | source |

Workflow:

1. User clicks Save.
2. Check for duplicates.
3. If duplicate exists, offer Open Existing or Save Anyway.
4. Create application with Saved status.
5. Save job description as a JD document.
6. Display Saved to Tracker confirmation.
7. Provide View action.

Retain job descriptions because postings may disappear.

If descriptions are truncated at 6,000 characters, allow users to paste or replace them with the complete description.

### 11.2 Analyze

File:

```text
pages/workspace/Analyze.jsx
```

Add Add to Tracker.

Transfer:

- Job title.
- Company.
- Job description.
- Match score.
- Matched skills.
- Missing skills.

If company is unknown, ask the user.

Attach the match score only if the analysis is not stale.

Check for duplicates before saving.

### 11.3 Resume Tailor

File:

```text
pages/workspace/Tailor.jsx
```

Add Attach to Application.

Save a snapshot using:

```js
applyEdits(doc, edits, decisions)
```

Preserve:

- Tailored content.
- Design information.
- Relevant document metadata.

Fix the existing Structure workflow issue first.

Rerunning Structure must reset stale suggestions and decisions to prevent incorrect resume snapshots.

### 11.4 Cover Letter

File:

```text
pages/workspace/Letter.jsx
```

Add Attach to Application.

Save the letter as a document of type:

```text
letter
```

### 11.5 Career Coach

Prepare for Interview should pass:

- Job title.
- Job description.

If no analysis exists, direct the user to Analyze first because Career Coach requires an analysis.

### 11.6 Workspace and Privacy

Update:

- Workspace home page.
- Privacy page.
- Workspace footer.
- Clear Session behavior.

Clearly explain that tracker data is stored in the current browser and survives closing the tab.

Clear Session must not delete tracker data.

Provide a separate Delete Tracker Data option.

---

## 12. Privacy and Error Handling

Requirements:

1. Call `navigator.storage.persist()` after the first successful save where supported.
2. Explain that browser storage may still be cleared.
3. Encourage regular JSON backups.
4. Keep tracker data separate from session data.
5. Handle IndexedDB initialization failures.
6. Handle database write failures.
7. Handle storage quota errors.
8. Display clear user-facing error messages.
9. Never show success when a save operation failed.
10. Require explicit confirmation before deleting tracker data.
11. Do not send P0/P1 tracker records to external services.

---

## 13. UI/UX and Accessibility

Follow the existing AI Career Copilot design system.

Requirements:

- Reuse existing buttons, inputs, typography, colors, and layout components.
- Avoid unnecessary gradients.
- Avoid oversized dashboard cards.
- Maintain consistent spacing and visual hierarchy.
- Support screens down to 360px width.
- Make tables usable on mobile.
- Provide visible focus states.
- Use semantic labels.
- Maintain sufficient color contrast.
- Target WCAG 2.2 AA.
- Respect reduced-motion preferences.
- Provide keyboard alternatives to drag and drop.
- Ensure dialogs and panels support proper focus management.
- Support Escape behavior where appropriate.

Do not redesign unrelated application pages.

---

## 14. Testing Strategy

Use Vitest and fake-indexeddb.

### Repository tests

- Application creation.
- Application retrieval.
- Application updates.
- Application deletion.
- Delete undo.
- Data persistence.
- Related-record handling.
- Status change transactions.
- Status undo.
- Database initialization errors.
- Storage write failures.

### Business logic tests

- Stage transitions.
- Applied date handling.
- Duplicate URL detection.
- URL normalization.
- Tracking parameter removal.
- Company and role matching.
- Stage reached calculations.
- Response rate.
- Interview rate.
- Offer rate.
- Low-sample-size behavior.
- Weekly metrics.
- Quiet application detection.
- Time-zone-safe date handling.

### Export/import tests

- JSON export.
- JSON import.
- Full export/import round trip.
- Invalid import handling.
- Import merge rules.
- New, updated, and skipped counts.
- URL validation.
- CSV formula-injection protection.
- ICS file generation.

### UI and integration tests

- Add application.
- Edit application.
- Delete application.
- Search and filters.
- Sorting.
- Detail panel navigation.
- Browser Back behavior.
- Keyboard stage changes.
- Discover Jobs integration.
- Analyze integration.
- Resume snapshot.
- Cover-letter snapshot.
- Today dashboard.
- Mobile layout.
- Error and empty states.

Run existing project tests and add tracker tests to CI.

Do not remove or weaken existing tests to make the new implementation pass.

---

## 15. Final Validation Checklist

Before declaring implementation complete:

- [ ] P0 requirements implemented.
- [ ] P1 requirements implemented.
- [ ] Existing application functionality preserved.
- [ ] Routes work directly and through navigation.
- [ ] Detail panel opens correctly.
- [ ] Browser Back closes detail panel.
- [ ] Tracker data persists after reload.
- [ ] Clear Session preserves tracker data.
- [ ] Delete Tracker Data works with confirmation.
- [ ] Status updates are transactional.
- [ ] Status undo works correctly.
- [ ] JSON export/import works.
- [ ] CSV formula-injection protection works.
- [ ] Discover Jobs integration works.
- [ ] Analyze integration works.
- [ ] Resume snapshots are preserved.
- [ ] Cover-letter snapshots are preserved.
- [ ] Kanban works with pointer and keyboard.
- [ ] Mobile layout works at 360px.
- [ ] Accessibility checks completed.
- [ ] No console errors.
- [ ] No unhandled promise rejections.
- [ ] `npm test` passes.
- [ ] Project lint command passes.
- [ ] Production build passes.
- [ ] No unrelated dependencies or files modified.

---

## 16. Final Implementation Report

After implementation, provide a report containing:

1. Features implemented.
2. Completed development phases.
3. Files created.
4. Files modified.
5. Dependencies added.
6. IndexedDB schema and migration details.
7. Tests executed and results.
8. Build results.
9. Lint results.
10. Known limitations.
11. Deferred features.
12. Manual verification still required.

Clearly distinguish implemented and tested features from incomplete or unverified features.

Do not mark any requirement as completed unless it has actually been implemented and verified.
