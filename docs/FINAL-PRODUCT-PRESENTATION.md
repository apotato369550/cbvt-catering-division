# Final Product Presentation Walkthrough

## Purpose and scope

This presentation is a walkthrough of the **overall CBVT Catering Division kitchen management product** for its final demonstration. It is not a DEP-2 deployment presentation.

**DEP-2 is the deployment/launch work and is frozen for now.** Do not create or change hosted database or Vercel resources, configure production secrets, or deploy as part of preparing or recording this product walkthrough. Present the app in its available local/demo environment and describe only features that are working in the version being shown.

## 1. Set up each developer's local `develop` branch in their IDE

Each developer needs their own local clone of the GitHub repository. Their local `develop` branch should track `origin/develop`, so they can sync the latest shared code in their IDE before running the demo.

### First-time setup

In VS Code, use **Source Control → Clone Repository**, paste the GitHub repository URL, and open the cloned folder. Or use a terminal:

```bash
git clone <repo-url>
cd <repo-folder>
git fetch origin
git switch --track origin/develop
```

The last command creates a local `develop` branch that tracks GitHub's `origin/develop`. If Git already checked out local `develop` during the clone, use the existing-clone steps below instead.

### If they already have a clone

First check for work that has not been committed. Save or commit it before syncing; do not discard it.

```bash
git status
git fetch origin
git switch develop
git branch --set-upstream-to=origin/develop develop
git pull --ff-only
```

In VS Code, the current branch appears in the lower-left status bar. It should say `develop`; after fetching, use **Pull** in Source Control to update it. Avoid **Sync Changes** if there are outgoing commits, because that can push. Confirm the branch is clean and up to date before starting the demo. If `develop` does not exist locally, use `git switch --track origin/develop`.

**Team rule:** Use local `develop` to get the shared current version, not to make direct commits. If someone needs to change code or docs, create a ticket branch from the updated `develop` and open a PR into `develop`, following the README Git workflow. The four presenters do not each need a separate branch just to run the product demo.

Once local `develop` is up to date, follow the project [README quick start](../README.md) to prepare the app in each developer's IDE/workstation:

1. Use Node.js 22 or newer and install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set local development values only.
3. Start local PostgreSQL with `docker compose up -d`.
4. Run `npx prisma migrate dev`, then `npx prisma db seed` to create demo accounts and data.
5. Run `npx prisma studio` to inspect the local database and users.
6. Start the app with `npm run dev` and open `http://localhost:3000`.

Demo login: `juan@cbvtkitchen.ph` / `demo1234`. Use local demo data only; never show `.env` or secrets in the recording.

## 2. Four developers' parts in the video

Aim for an 8–12 minute product walkthrough. Each speaker should explain the user need their section addresses, demonstrate the working flow, and hand off to the next presenter.

| Developer | Product area | Suggested demonstration |
| --- | --- | --- |
| 1 — Host and overview | Welcome and kitchen overview (about 2 minutes) | Introduce the product and its purpose. Show the overview page and explain the information it brings together, such as production, inventory, and purchase-order status, if available in the demo build. |
| 2 — Inventory | Stock management (about 2 minutes) | Show the inventory list, search/filter, and a safe sample stock action such as recording consumption or a movement, if those flows are working. Explain how the app helps staff monitor stock and low-stock items. |
| 3 — Production and purchasing | Kitchen operations (about 3 minutes) | Demonstrate the production schedule/history and purchase-order flow that is working in the build. Explain how these features support preparing food and replenishing supplies. |
| 4 — Team, sign-in, and wrap-up | People and product recap (about 2 minutes) | Show the team area or sign-in/session behavior if available. Recap the product's value, note any known limitations honestly, and close with questions. Do not present DEP-2 deployment as complete. |

The table is a suggested division, not a claim that every listed feature is complete. Before recording, each presenter should confirm their chosen flow exists and works in the demo build. If a feature is unavailable, explain that it is not part of this demo rather than simulating a successful result.

## 3. Run of show and recording checklist

### Suggested sequence

1. **Opening:** State the product's audience and purpose: helping a kitchen team manage inventory, production, purchase orders, and team information.
2. **Show the app:** Use a prepared local environment with seeded demo data. Keep the walkthrough focused on real user tasks rather than source code or infrastructure.
3. **Hand off between areas:** Have each developer show one concise workflow and explain its value to kitchen staff.
4. **Close:** Summarize the product, mention any known gaps, and invite questions. State that deployment/launch under DEP-2 is frozen and is not being demonstrated.

### Before recording

- Confirm all four developers can run the app locally and know their hand-off points.
- Check that demo data is appropriate and does not contain real customer or staff information.
- Test every click path and use a separate clean browser session if sign-in state could disrupt the demo.
- Close unrelated tabs, terminals, notifications, and dashboards.
- Ensure no `.env` contents, credentials, production URLs, or provider settings appear on screen.
- Agree on a fallback: skip a broken flow and explain its status instead of improvising or changing production.

## Deployment boundary

DEP-2 is the hosted PostgreSQL/Vercel deployment ticket, including production configuration and the first launch. That work remains frozen and is outside this product presentation. The video may say deployment is a later/frozen step, but must not claim the app is live or that DEP-2 acceptance checks have passed unless that status is separately confirmed by the project manager.
