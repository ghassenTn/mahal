# GSM OS - AI Developer Guidelines 🤖

## 1. Project Context
**Project Name:** GSM OS (SaaS for Electronics/Phone Stores in Tunisia).
**Goal:** Build a vertical SaaS for managing stock (IMEI tracking), sales, repairs, and finance.
**Architecture:** Modular Monolith using Django & React (Vite).

## 2. Tech Stack 🛠️
* **Backend:** Python 3.10+, Django 5.x.
* **API Framework:** Django Ninja (FastAPI-like syntax).
* **Database:** SQLite (dev), PostgreSQL (production) — configured via `.env`.
* **Validation:** Pydantic (via Ninja Schemas).
* **Auth:** JWT Bearer tokens (`PyJWT` + custom `JWTAuth(HttpBearer)`).
* **Config:** `python-decouple` — all secrets/env values in `.env`.
* **Testing:** `pytest` + `pytest-django`.
* **Frontend:** React 18 + TypeScript + Vite, Tailwind CSS, React Query (TanStack), framer-motion.
* **UI Components:** Radix UI primitives, cmdk (Command palette), Shadcn/UI wrappers, Sonner (toasts).

### Key Dependencies
**Backend:**
```
Django, django-ninja, django-cors-headers, python-decouple, Pillow,
PyJWT, psycopg2-binary (production), pytest, pytest-django
```
**Frontend:**
```
react, react-router-dom, @tanstack/react-query, framer-motion,
tailwindcss, lucide-react, sonner, @radix-ui/react-popover, cmdk
```

---

## 3. Architecture & File Structure 🏗️
We follow a strict **Service-Selector Pattern**.
Do NOT put business logic in `api.py` or `models.py`.

### Multi-Tenancy
All data is scoped to a **Shop** (tenant). Models that hold shop-specific data
must inherit from `TenantAwareModel` (defined in `src/modules/core/models.py`).
Every selector and service receives a `shop` parameter to enforce isolation.

### The Hierarchy (per Module):
Every module inside `src/modules/` (e.g., `catalog`, `inventory`) must follow this structure:

```
src/modules/<module>/
├── __init__.py
├── apps.py          # AppConfig (name + label)
├── models.py        # Django Models only
├── schemas.py       # Pydantic Schemas (Input/Output)
├── selectors.py     # Read-only query functions
├── services.py      # Business logic (writes)
├── api.py           # Django Ninja Router (thin layer)
├── admin.py         # Django Admin registration
└── tests/
    ├── __init__.py
    ├── test_<entity>.py   # Tests per entity
    └── ...
```

1.  **`models.py`** (The Data Layer) 🗄️
    * Contains **only** Django Models.
    * No logic methods (except `__str__` or simple properties).
    * Use `related_name` explicitly.
    * Inherit from `TenantAwareModel` for shop-scoped data.

2.  **`schemas.py`** (The Contract Layer) 📝
    * Contains **Pydantic Schemas** (Input/Output).
    * Used to validate data entering/leaving the API.
    * *Rule:* Never pass a Django Model instance directly to the frontend. Convert to Schema.

3.  **`selectors.py`** (The Read Layer) 👓
    * Contains functions for **fetching data** (GET queries).
    * Must return QuerySets, Lists, or Model instances.
    * **Strictly Read-Only**. No `save()`, `create()`, or `update()`.
    * Always filter by `shop` for tenant isolation.
    * Use `select_related` / `prefetch_related` for performance.

4.  **`services.py`** (The Write Layer) 🧠
    * Contains **Business Logic** (Create, Update, Delete, Complex Calculations).
    * Must use `@transaction.atomic` for multi-step operations.
    * Raises `ValidationError` for business rule violations.
    * Always receives `shop` as the first keyword argument.

5.  **`api.py`** (The Interface Layer) 🚪
    * Contains Django Ninja **Routers**.
    * Handles HTTP Request/Response.
    * Gets the shop from `request.user.shop`.
    * **Dumb Layer:** It only validates input via Schema, calls a `service` or `selector`, and returns a Schema.

6.  **`admin.py`** (The Admin Layer) 🔧
    * Register models with `@admin.register(Model)`.
    * Add `list_display`, `list_filter`, `search_fields`.

7.  **`tests/`** (The Test Layer) 🧪
    * One test file per entity (e.g., `test_categories.py`, `test_products.py`).
    * Test both **selectors** and **services** (not API layer directly).
    * Use fixtures from `conftest.py` (root level).
    * Test tenant isolation, validation errors, edge cases.

---

## 4. The Golden Rules (Strict Compliance) ⚠️

### Rule #1: One-Way Data Flow
* `API` calls -> `Service` (for writes) OR `Selector` (for reads).
* `Service` calls -> `Models` OR `Selectors`.
* **NEVER** call `Service` from a `Selector`.
* **NEVER** put business logic inside `api.py`.

### Rule #2: Typing is Mandatory
* All functions must have Python **Type Hints**.
* Example: `def create_product(*, shop: Shop, data: ProductIn) -> Product:`

### Rule #3: Module Isolation
* Modules (apps) should be loosely coupled.
* **Do not import Models from another module directly.**
* If Module A needs data from Module B, use Module B's `selectors.py` or `services.py` public interface.
* Exception: importing from `core` (e.g., `TenantAwareModel`, `Shop`) is allowed.

### Rule #4: Snake Case for Python, CamelCase for JSON
* Python variables: `user_name`
* API Response (Pydantic): Ninja handles conversion automatically, but prefer consistent snake_case in backend.

### Rule #5: Tenant Isolation
* Every query **must** be scoped to a `shop`.
* Use `UniqueConstraint` with `shop` field for per-tenant uniqueness.
* Always pass `shop=request.user.shop` from the API layer.

---

## 5. Implementation Example (Template) 📋

When asked to create a new feature, follow this pattern:

**Step 1: Define the Schema (`schemas.py`)**
```python
class CategoryIn(Schema):
    name: str
    description: str = ""

class CategoryOut(Schema):
    id: int
    name: str
    description: str
    created_at: datetime
    updated_at: datetime
```

**Step 2: Write the Selector (`selectors.py`)**
```python
def get_categories(*, shop: Shop) -> QuerySet[Category]:
    return Category.objects.filter(shop=shop)

def get_category_by_id(*, shop: Shop, category_id: int) -> Category:
    return get_object_or_404(Category, shop=shop, id=category_id)
```

**Step 3: Write the Service (`services.py`)**
```python
def create_category(*, shop: Shop, data: CategoryIn) -> Category:
    name = data.name.strip()
    if Category.objects.filter(shop=shop, name=name).exists():
        raise ValidationError("Category already exists.")
    return Category.objects.create(shop=shop, name=name, description=data.description)
```

**Step 4: Expose the API (`api.py`)**
```python
@router.post("/categories", response={201: CategoryOut})
def create_category_endpoint(request, payload: CategoryIn):
    shop = request.user.shop
    category = services.create_category(shop=shop, data=payload)
    return 201, category
```

**Step 5: Register in Admin (`admin.py`)**
```python
@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "shop", "created_at")
    list_filter = ("shop",)
    search_fields = ("name",)
```

---

## 6. Error Handling Strategy 🛡️
* Use `django.core.exceptions.ValidationError` for business logic errors in services.
* Use `django.shortcuts.get_object_or_404` in selectors.
* **Global exception handler** in `urls.py` catches `ValidationError` and returns a `400 JSON` response automatically.
* All API endpoints require JWT Bearer authentication (except `/api/auth/login` and `/api/auth/refresh`).

## 7. Authentication (JWT) 🔑

### How It Works
* Custom `JWTAuth(HttpBearer)` authenticator in `src/modules/core/auth.py`.
* Uses `PyJWT` with HS256 algorithm and Django's `SECRET_KEY`.
* **Access token:** 15 min (configurable via `JWT_ACCESS_MINUTES` env var).
* **Refresh token:** 7 days (configurable via `JWT_REFRESH_DAYS` env var).
* Global auth is set on the `NinjaAPI` instance — all routers inherit it automatically.

### Auth Endpoints (`/api/auth/`)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/login` | Public | Username + password → access + refresh tokens |
| POST | `/api/auth/refresh` | Public | Refresh token → new access token |
| POST | `/api/auth/register` | Public | Register new user + shop → access + refresh tokens |
| GET | `/api/auth/me` | JWT | Returns current user info (id, username, role, shop) |
| GET | `/api/auth/settings` | JWT | Get shop settings (workflow, payment methods) |
| PUT | `/api/auth/settings` | JWT | Update shop settings |
| GET | `/api/auth/shops` | JWT | List all shops user belongs to |
| POST | `/api/auth/shops` | JWT | Create a new shop (user becomes owner) |
| POST | `/api/auth/shops/{id}/switch` | JWT | Switch active shop → new tokens |
| GET | `/api/auth/users?search=` | JWT | List shop members (filterable) |
| POST | `/api/auth/users` | JWT | Create user or add existing user to shop |
| PUT | `/api/auth/users/{id}` | JWT | Update user role/email/active status |
| DELETE | `/api/auth/users/{id}` | JWT | Remove user from shop |

### Frontend Usage
```
// Login
POST /api/auth/login  {"username": "...", "password": "..."}
→ {"access": "<jwt>", "refresh": "<jwt>"}

// Authenticated requests
GET /api/catalog/categories
Authorization: Bearer <access_token>

// Refresh when access expires
POST /api/auth/refresh  {"refresh": "<refresh_token>"}
→ {"access": "<new_jwt>"}

// List shops user belongs to
GET /api/auth/shops
→ [{"id": 1, "name": "...", "slug": "...", "role": "owner"}]

// Switch active shop (returns new tokens)
POST /api/auth/shops/2/switch
→ {"access": "<jwt>", "refresh": "<jwt>", "shop": {...}}

// User management (owner/manager only)
GET    /api/auth/users?search=ahmed   → list of ShopMemberOut
POST   /api/auth/users               → create / add user to shop
PUT    /api/auth/users/5              → update role/email/active
DELETE /api/auth/users/5              → remove from shop
```

## 8. Environment & Configuration 🔐
* All secrets and env-specific values live in `.env` (never committed).
* `.env.example` is the template (committed).
* Use `config("VAR_NAME")` from `python-decouple` in `settings.py`.
* To switch to PostgreSQL, only change the `.env` file — no code changes needed.

## 9. Current Modules 📦

### Backend Modules

| Module | Status | Description |
|--------|--------|-------------|
| `core` | ✅ Done | Shop, User, ShopMembership, TenantAwareModel, JWT Auth, Multi-shop switching, User CRUD |
| `catalog` | ✅ Done | Category, Brand, ProductModel, Product (full CRUD + 70 tests) |
| `inventory` | ✅ Done | Emplacement, Stock, SerialUnit, StockMovement (full CRUD + 70 tests) |
| `sales` | ✅ Done | Customer, Sale, SaleItem, Payment (full POS lifecycle + 53 tests) |
| `achat` | ✅ Done | Supplier, Purchase, PurchaseItem (stock entry via purchases + 61 tests) |
| `repairs` | 🔜 Next | Repair tickets, tracking |
| `finance` | 📋 Planned | Expenses, revenue, reports |

### Core Module Details

**Models:** `Shop`, `User` (AbstractUser), `ShopMembership` (M2M join), `TenantAwareModel` (abstract base).

**ShopMembership:** Links users to shops with a role (`owner`, `manager`, `cashier`). A user can belong to multiple shops. `unique_together = ("user", "shop")`.

**Roles:** `VALID_ROLES = ["owner", "manager", "cashier"]`
* **Owner:** Full access, cannot be demoted/deactivated/deleted.
* **Manager:** Can manage users (create, update) and access workspace.
* **Cashier:** POS access only, no workspace access.

**User creation logic:** Usernames are globally unique. If a username is already taken (even in another shop), the creation is rejected with a clear error. Each shop must use distinct usernames for its users.

### Frontend Structure

```
frontend/ignite-pos/src/
├── main.tsx                      # App entry point
├── App.tsx                       # Router (ProtectedRoute, OwnerRoute, GuestRoute)
├── lib/
│   └── api.ts                    # API client (apiFetch, all endpoint functions)
├── hooks/
│   ├── use-auth.tsx              # JWT auth context (login, logout, refreshUser)
│   ├── use-users.ts             # React Query hooks for user CRUD
│   ├── use-catalog.ts           # Catalog hooks
│   ├── use-inventory.ts         # Inventory hooks
│   ├── use-sales.ts             # Sales hooks
│   ├── use-achat.ts             # Purchase hooks
│   ├── use-settings.ts          # Shop settings hooks
│   └── use-mobile.tsx           # Mobile/responsive detection
├── pages/
│   ├── Login.tsx                 # Login page (role-aware redirect)
│   ├── Register.tsx              # Registration page
│   ├── Index.tsx                 # POS main page
│   ├── Workspace.tsx             # Workspace hub redirect
│   └── workspace/
│       ├── WorkspaceLayout.tsx   # Workspace shell (nav tabs, StoreSwitcher)
│       ├── OverviewPage.tsx      # Dashboard overview (live team card, quick links)
│       ├── UsersPage.tsx         # Full user CRUD (create/edit/delete drawers)
│       ├── BillingPage.tsx       # Subscription info
│       └── SettingsPage.tsx      # Shop settings
├── components/
│   ├── FloatingSidebar.tsx       # POS navigation sidebar
│   ├── StoreSwitcher.tsx         # Vercel-style shop switcher (Radix + cmdk)
│   ├── CreateShopDrawer.tsx      # Create new shop drawer
│   ├── CommandPalette.tsx        # Cmd+K command palette
│   ├── CatalogPage.tsx          # Catalog management
│   ├── InventoryPage.tsx        # Inventory management
│   ├── SalesHistoryPage.tsx     # Sales history
│   ├── AchatPage.tsx            # Purchases management
│   ├── Dashboard.tsx            # Dashboard widget
│   └── ui/                      # Shadcn/UI primitives
└── test/                         # Test files
```

### Routing & Auth Flow
* **Login:** Cashier → `/` (POS), Owner/Manager → `/workspace`
* **`/workspace`:** Protected by `OwnerRoute` — blocks cashiers.
* **`/`:** POS interface, protected by `ProtectedRoute`.
* **GuestRoute:** Redirects authenticated users based on role.
* **StoreSwitch:** Calls `POST /api/auth/shops/{id}/switch`, replaces tokens, refreshes user context, clears React Query cache.
