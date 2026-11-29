export interface ChangelogEntry {
  date: string;
  title: string;
  changes: string[];
}

// Add verified, customer-facing product releases here, newest first. Dates use YYYY-MM-DD.
// Keep entries strictly public and product-focused.
export const changelogEntries: ChangelogEntry[] = [
  {
    date: '2026-11-29',
    title: 'Minimal Workspace Interface & Task Role Controls',
    changes: [
      'Refreshed the workspace dashboard with a minimal light and dark monochrome interface and streamlined sidebar navigation.',
      'Restricted task creation and assignment to Workspace Owners and Admins so team members stay focused on execution and status updates.',
      'Simplified workspace role selection to Admin and Member and improved text and dropdown selection contrast across light and dark modes.',
    ],
  },
  {
    date: '2026-11-26',
    title: 'Grouped Tasks Stream, Drag-and-Drop Board & CSV Import',
    changes: [
      'Redesigned the Tasks workspace with collapsible Grouped Streams (In Progress, To Do, In Review, Completed) plus Kanban Board, Calendar, and Timeline views.',
      'Integrated CSV task import directly into the Tasks toolbar with row-level email, due date, and status validation.',
    ],
  },
  {
    date: '2026-11-25',
    title: 'Starter ($9), Pro ($20) & Custom Business Plans',
    changes: [
      'Launched Starter Plan ($9/mo launch offer; 6 members, 10 projects, 5 tasks per project), Pro Plan ($20/mo; 10 members, unlimited projects & tasks, Ordis AI, My Day), and Custom Business plans.',
      'Enabled INR and USD checkout with instant plan activation upon payment.',
    ],
  },
  {
    date: '2026-10-31',
    title: 'Ordis AI Copilot, My Day Focus Planner & Task Approvals',
    changes: [
      'Introduced My Day daily 3–5 task focus planning, live session timer, and 8-hour Team Pulse capacity visibility.',
      'Added explicit reviewer approval cards inside task threads with completion guards for pending sign-offs.',
      'Released Ordis AI workspace triage for spotting delayed tasks, blocked dependencies, and available team bandwidth.',
    ],
  },
];
