# CHAPTER 4

# SYSTEM ARCHITECTURE

This chapter presents the architecture of the CBVT Catering Division kitchen management system. It describes the application structure, the main software components, and how requests and data move between the user interface, business modules, and database.

## 4.1 Architectural Design

The system follows a **modular monolith** architecture. The web application is implemented as a single Next.js application, while its business capabilities are organized into feature modules. This keeps deployment and data access within one application while separating inventory, production, purchase-order, and team responsibilities in the codebase.

The presentation layer uses the Next.js App Router. Server-rendered pages load data for the overview, inventory, production, purchase-order, and team screens. Interactive client components render the page controls and forms. The overview page uses a server-side loader to collect operational data from the relevant feature modules.

Each feature module separates its public API, business logic, and persistence queries. Pages and other modules access a feature through its `index.ts` public API. The service layer applies business rules and prepares results; the repository layer performs database queries through the shared Prisma client. Prisma 7, using the Better SQLite 3 adapter, connects the application to the SQLite database.

**Figure 1** shows the main runtime components and the principal data paths. Solid arrows represent implemented read flows, the team-settings update flow, and purchase-order actions including admin approval. Inventory and production action files still contain scaffolding.

```mermaid
flowchart LR
    U[User]
    UI[Browser UI<br/>Next.js client components]
    APP[Next.js App Router<br/>server-rendered pages]
    OV[Overview loader]

    subgraph MOD[Feature modules]
        TEAM[Team<br/>users and workspace settings]
        INV[Inventory<br/>materials and stock movements]
        PROD[Production<br/>production batches]
        PO[Purchase orders<br/>suppliers and orders]
    end

    SERVICE[Per-module service.ts<br/>business rules and result shaping]
    REPO[Per-module repository.ts<br/>Prisma queries]
    PRISMA[Prisma 7 client<br/>Better SQLite 3 adapter]
    DB[(SQLite database)]

    ACTION[Team settings and purchase-order server actions]

    U <--> UI
    UI <--> APP
    APP -->|overview route| OV
    APP -->|feature routes| TEAM
    APP -->|feature routes| INV
    APP -->|feature routes| PROD
    APP -->|feature routes| PO
    OV --> INV
    OV --> PROD
    OV --> PO
    TEAM --> SERVICE
    INV --> SERVICE
    PROD --> SERVICE
    PO --> SERVICE
    SERVICE --> REPO
    REPO --> PRISMA
    PRISMA --> DB
    UI -->|save workspace settings| ACTION
    UI -->|approve or update purchase order| ACTION
    ACTION --> TEAM
    ACTION --> PO
```

**Figure 1. High-level architecture of the CBVT Catering Division kitchen management system.**

In the figure, the browser communicates with the Next.js application, which routes requests to server-rendered pages and client-side interface components. Feature pages obtain their initial data from the corresponding module. The overview page is an aggregation point: it requests production, inventory, and purchase-order data through module APIs and combines those results for display.

The feature modules use a shared service-to-repository pattern. Repositories access the database through the Prisma client; the SQLite database stores application records such as users, workspace settings, materials, stock movements, production batches, suppliers, and purchase orders. The database schema relates records where required—for example, purchase-order lines refer to materials, and stock movements can refer to the user who recorded them.

## 4.2 Component Description and Interaction

| Component              | Responsibility                                                                                                        | Interaction                                                                                                                                                                                                                                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Browser interface**  | Displays the overview and feature screens, navigation, and interactive controls.                                      | Sends page requests to the Next.js application. The team-settings interface invokes its server action when settings are saved.                                                                                                                                                                               |
| **Next.js App Router** | Maps URLs to pages and renders server-side page content.                                                              | Calls feature-module public APIs to load initial page data.                                                                                                                                                                                                                                                  |
| **Overview loader**    | Assembles the overview metrics, production schedule, recent purchase orders, stock notices, and reporting chart data. | Requests data from the inventory, production, and purchase-order modules and combines it for the overview page.                                                                                                                                                                                              |
| **Feature modules**    | Encapsulate the team, inventory, production, and purchase-order capabilities.                                         | Expose read operations and types through `index.ts`; services handle domain rules and repositories handle persistence queries.                                                                                                                                                                               |
| **Service layer**      | Validates inputs, applies business rules, and shapes data for callers.                                                | Calls its module's repository. For example, inventory services derive stock balances from stock movements rather than relying on a separately stored balance.                                                                                                                                                |
| **Repository layer**   | Contains database operations for its feature.                                                                         | Uses the shared Prisma client from `lib/db.ts` to query or update SQLite.                                                                                                                                                                                                                                    |
| **Server actions**     | Provide a server-side boundary for supported form submissions and updates.                                            | The team-settings action checks the session and admin permission before updating settings. Purchase-order actions create and update orders; approval actions require an active admin, check the workspace setting, and record the approver and timestamp. Inventory and production actions remain scaffolds. |
| **Prisma and SQLite**  | Persist and retrieve application data.                                                                                | Prisma maps typed application queries to the SQLite database using the Better SQLite 3 adapter.                                                                                                                                                                                                              |

### Typical data interactions

**Loading a feature page:** A browser request reaches the App Router. The route's server page calls the relevant module's public API, which delegates to a service and repository. The repository queries SQLite through Prisma, and the page passes the result to its client interface for rendering.

**Loading the overview:** The overview route resolves the selected reporting period and calls the overview loader. The loader requests metrics and lists from the feature modules in parallel, shapes the results for the overview widgets, and returns them to the page.

**Saving workspace settings:** The team-settings client component submits settings to the team server action. The action obtains the current session, verifies that its user is active and has the `ADMIN` role, and then calls the team service. The service validates the settings and uses the repository to persist them.

### Current implementation boundary

The system has server-side read paths for the overview and feature pages, and the team-settings and purchase-order create/update flows are connected to server actions. Purchase orders require an administrator's approval before confirmation when the workspace setting is enabled. Inventory and production action files are still placeholders, so the diagram does not imply that their mutations are wired to persistent storage.

The login screen currently identifies itself as a UI preview, so this chapter does not treat the application as having complete route-level authentication. Session and authentication helpers are present in the codebase, but the existence of those helpers alone does not establish that all application routes are protected.
