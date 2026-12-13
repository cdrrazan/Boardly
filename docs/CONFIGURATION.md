# Configuration reference

Every Boardly setting, in one place. The source of truth is the Zod schema in [`src/config.ts`](../src/config.ts); this page mirrors it. For a commented, copy-ready file see [`project-automation.example.yml`](../project-automation.example.yml), and for worked scenarios the [use-case cookbook](./use-cases/README.md).

Boardly is configured in two places:

1. **Action inputs**, set under `with:` in your workflow.
2. **The config file**, a YAML file in your repo (default `.github/project-automation.yml`).

Secrets never go in the config file. It names the *environment variables* that hold them, and your workflow maps encrypted secrets into those variables.

## Action inputs

| Input | Required | Default | What it does |
|---|---|---|---|
| `token` | yes | — | Token with access to the target Project (v2). The default `GITHUB_TOKEN` usually can't read org-level Projects, so use a fine-grained PAT or GitHub App token with `project` (read/write) and `issues` scopes. |
| `config-path` | no | `.github/project-automation.yml` | Path to the config file, relative to the repo root. |
| `only` | no | `""` | Run one feature instead of every enabled one: `rollover`, `sprint-start`, `sprint-runway`, `auto-assign`, `stale-nudge`, `sub-issue-gate`, `digest`, `standup`, `priority-sort`. |
| `dry-run` | no | `false` | Record every intended action in the audit trail without changing anything. |

**Output:** `actions-count`, the number of mutating actions taken (or that would be taken under `dry-run`).

## Config file

If the file is missing, isn't valid YAML, or fails validation, the run stops with a message listing each bad key.

### `project` (required)

| Key | Type | Default | Notes |
|---|---|---|---|
| `owner` | string | — | Org or user login that owns the project. |
| `type` | `org` \| `user` | `org` | Where the project lives. |
| `number` | integer | — | The project number from its URL. |

### `fields`

Your project's own field names. Matching is case-insensitive. A name that doesn't exist on the board fails the run with a list of the fields that do.

| Key | Default | Notes |
|---|---|---|
| `status` | `Status` | Single-select status field. |
| `iteration` | `Iteration` | Iteration (sprint) field. |
| `priority` | `Priority` | Single-select priority field. |
| `estimate` | — | Optional number field shown in digests. |
| `progress` | — | Optional number field that receives the sub-issue completion %. |

### `doneStatuses`

List of status names that count as complete. Default `["Done"]`.

### `features`

Every feature is off until you set `enabled: true`.

#### `rollover`: carry unfinished work into the next sprint

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `onlyStatuses` | string[] | `[]` | Only roll items in these statuses. Empty means every non-done item. |
| `addSprintLabel` | boolean | `false` | Label each rolled card with the new sprint's title, creating the label once per repo if needed. |
| `sprintLabelColor` | string | `772fd1` | Six-digit hex color, no leading `#`, for labels Boardly creates. |
| `removeLabels` | string[] | `[]` | Labels stripped from each rolled card. Matched case-insensitively, ignoring spaces, hyphens and underscores. |

#### `sprintStart`: promote pre-parked cards when a sprint begins

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `fromStatuses` | string[] | `["Backlog"]` | Statuses treated as "not started yet". |
| `toStatus` | string | `Ready` | Status a card moves to when its sprint becomes active. |

#### `sprintRunway`: warn before you run out of planned sprints

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `minFuture` | integer | `1` | Warn when fewer future iterations than this are planned beyond the current one. |

#### `autoAssign`: assign tickets by label

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `onlyStatuses` | string[] | `["Ready"]` | Only assign tickets in these statuses. Empty means any non-done ticket. |
| `rules` | list | `[]` | Each rule is `{ label, assignees }`: a label (case-insensitive) and the GitHub logins to assign. Tickets that already have an assignee are never changed. |

#### `staleNudge`: @-mention owners when a card sits too long

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `rules` | list | `[]` | One rule per status, fields below. |

Each rule:

| Key | Type | Default | Notes |
|---|---|---|---|
| `status` | string | — | Status to watch. |
| `days` | number | — | Days in that status before a nudge. |
| `notify` | `assignees` \| `reviewers` \| string[] | `assignees` | Who to mention. `reviewers` means pending review requests on the card's PR (or the PR that closes the issue), falling back to the assignees. A list can mix those tokens with logins. |
| `message` | string | — | Optional custom nudge text. |

#### `subIssueGate`: block Done until sub-issues are done

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `guardStatuses` | string[] | `["Done"]` | Statuses that require every sub-issue to be complete. |
| `action` | `comment` \| `revert` | `comment` | Warn only, or also move the card back. |
| `revertStatus` | string | — | Where `revert` moves the card. |

#### `digest`: end-of-sprint summary

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `postTo` | object | — | Required when the block is present. See [`postTo`](#postto). |

#### `standup`: daily "what moved" report

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `sinceHours` | number | `24` | Look-back window. |
| `postTo` | object | — | Required when the block is present. See [`postTo`](#postto). |

#### `prioritySort`: keep the board ordered by priority

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `order` | string[] | — | Required. Priority option names, highest first. The order only shows on a view sorted manually. |

#### `postTo`

Used by `digest` and `standup`. Set `issue` or `createIssueTitle`; one of them is required.

| Key | Type | Default | Notes |
|---|---|---|---|
| `issue` | integer | — | Comment on this issue number. |
| `createIssueTitle` | string | — | Open a new issue with this title in the repo running the action. |
| `labels` | string[] | `[]` | Labels for a newly created issue. |

### `notifications`

Optional delivery of digests, standups and stale alerts beyond GitHub. A channel failure is logged as a warning and never stops the run; nothing is sent under `dry-run`.

#### `slack`

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `webhookEnv` | string | `SLACK_WEBHOOK_URL` | Name of the env var holding the Slack Incoming Webhook URL. If it's empty at run time, Slack is skipped with a warning. |

#### `email`

| Key | Type | Default | Notes |
|---|---|---|---|
| `enabled` | boolean | `false` | |
| `host` | string | — | SMTP host. Required. |
| `port` | integer | `587` | |
| `secure` | boolean | `false` | `true` for implicit TLS (usually port 465). |
| `userEnv` | string | — | Name of the env var holding the SMTP username. Omit for an unauthenticated relay. |
| `passwordEnv` | string | — | Name of the env var holding the SMTP password. |
| `from` | string | — | Sender address. Required. |
| `to` | string[] | — | At least one recipient. Required. |

## Environment variables

Boardly reads no fixed environment variables of its own. The only ones it reads are those you name in `notifications.slack.webhookEnv`, `notifications.email.userEnv` and `notifications.email.passwordEnv`. Map them from encrypted secrets in your workflow:

```yaml
- uses: cdrrazan/Boardly@v1
  with:
    token: ${{ secrets.PROJECT_AUTOMATION_TOKEN }}
  env:
    SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}
    SMTP_USER: ${{ secrets.SMTP_USER }}
    SMTP_PASS: ${{ secrets.SMTP_PASS }}
```
