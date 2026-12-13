/** Normalized view of a Projects (v2) board, decoupled from the raw GraphQL shape. */

/** One sprint of an Iteration field, as configured on the project. */
export interface IterationInfo {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  duration: number; // days
}

/** A custom field on the project; option/iteration lists are only set for the matching `dataType`. */
export interface ProjectField {
  id: string;
  name: string;
  dataType: "SINGLE_SELECT" | "ITERATION" | "NUMBER" | "TEXT" | "DATE" | "OTHER";
  options?: { id: string; name: string }[]; // for SINGLE_SELECT
  iterations?: IterationInfo[]; // active/future iterations, soonest first
  completedIterations?: IterationInfo[]; // most recent first
}

/** The issue or pull request behind a project card. Draft issues have no content. */
export interface IssueContent {
  type: "Issue" | "PullRequest";
  nodeId: string;
  number: number;
  title: string;
  url: string;
  state: string;
  merged?: boolean;
  closedAt: string | null;
  updatedAt: string;
  repoOwner: string;
  repoName: string;
  assignees: string[];
  labels: string[];
  /**
   * Logins/team-slugs with a *pending* review request — the PR's own
   * `reviewRequests` when this card is a PR, or the linked PR's when it's an
   * issue. Empty once every requested reviewer has submitted their review.
   */
  reviewers: string[];
  subIssues?: { total: number; completed: number; percentCompleted: number };
  parent?: { number: number; title: string; url: string };
}

/** A card's value for one field, with `updatedAt` used as the "time in status" signal. */
export interface FieldValue {
  fieldName: string;
  updatedAt: string;
  // exactly one of the following is set depending on the field type
  singleSelect?: { name: string; optionId: string };
  iteration?: { title: string; iterationId: string };
  number?: number;
  text?: string;
  date?: string;
}

/** One card on the board: its field values plus the linked issue/PR, if any. */
export interface ProjectItem {
  id: string;
  updatedAt: string;
  fieldValues: FieldValue[];
  content?: IssueContent;
}

/** The whole project as fetched once per run; every feature reads from this snapshot. */
export interface ProjectGraph {
  id: string;
  title: string;
  fields: ProjectField[];
  items: ProjectItem[];
}
