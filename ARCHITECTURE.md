# GSM OS — Architecture Diagram

## Entity Relationship Diagram

```mermaid
erDiagram
    %% =====================================================================
    %% CORE MODULE
    %% =====================================================================
    Shop {
        int id PK
        string name
        string slug UK
        bool is_active
        datetime created_at
    }

    User {
        int id PK
        string username
        string password
        string role
        int shop_id FK
    }

    %% =====================================================================
    %% CATALOG MODULE
    %% =====================================================================
    Category {
        int id PK
        int shop_id FK
        string name
        string description
        datetime created_at
        datetime updated_at
    }

    Brand {
        int id PK
        int shop_id FK
        string name
        datetime created_at
        datetime updated_at
    }

    ProductModel {
        int id PK
        int shop_id FK
        int brand_id FK
        string name
        string description
        datetime created_at
        datetime updated_at
    }

    Product {
        int id PK
        int shop_id FK
        int product_model_id FK
        int category_id FK
        string barcode
        string name
        string product_type "standard | serialized"
        decimal price
        string color
        string ram
        string storage
        image image
        datetime created_at
        datetime updated_at
    }

    %% =====================================================================
    %% INVENTORY MODULE
    %% =====================================================================
    Emplacement {
        int id PK
        int shop_id FK
        string name
        string description
        bool is_default
        datetime created_at
        datetime updated_at
    }

    Stock {
        int id PK
        int shop_id FK
        int product_id FK
        int location_id FK
        int quantity
        datetime updated_at
    }

    SerialUnit {
        int id PK
        int shop_id FK
        int product_id FK
        int location_id FK
        string serial_number
        string status "in_stock | sold | returned | defective"
        decimal cost_price
        string notes
        datetime created_at
        datetime updated_at
    }

    StockMovement {
        int id PK
        int shop_id FK
        int product_id FK
        int from_location_id FK
        int to_location_id FK
        int serial_unit_id FK
        string movement_type "purchase | sale | transfer | adjustment | return"
        int quantity
        string reference
        string notes
        datetime created_at
    }

    %% =====================================================================
    %% SALES MODULE
    %% =====================================================================
    Customer {
        int id PK
        int shop_id FK
        string name
        string phone
        string email
        string address
        string notes
        datetime created_at
        datetime updated_at
    }

    Sale {
        int id PK
        int shop_id FK
        int customer_id FK
        int created_by_id FK
        string invoice_number
        string status "draft | completed | returned"
        decimal subtotal
        decimal discount_amount
        decimal total
        string notes
        datetime completed_at
        datetime created_at
        datetime updated_at
    }

    SaleItem {
        int id PK
        int shop_id FK
        int sale_id FK
        int product_id FK
        int serial_unit_id FK
        int quantity
        decimal unit_price
        decimal discount
        decimal total
        datetime created_at
    }

    Payment {
        int id PK
        int shop_id FK
        int sale_id FK
        string method "cash | card | check | mobile | credit"
        decimal amount
        string reference
        string notes
        datetime created_at
    }

    %% =====================================================================
    %% ACHAT (PURCHASE) MODULE
    %% =====================================================================
    Supplier {
        int id PK
        int shop_id FK
        string name
        string phone
        string email
        string address
        string notes
        datetime created_at
        datetime updated_at
    }

    Purchase {
        int id PK
        int shop_id FK
        int supplier_id FK
        int location_id FK
        int created_by_id FK
        string reference
        string status "draft | validated | paid"
        decimal total_cost
        string notes
        datetime validated_at
        datetime paid_at
        datetime created_at
        datetime updated_at
    }

    PurchaseItem {
        int id PK
        int shop_id FK
        int purchase_id FK
        int product_id FK
        int quantity
        decimal unit_cost
        decimal total_cost
        json serial_numbers
        datetime created_at
    }

    %% =====================================================================
    %% RELATIONSHIPS
    %% =====================================================================

    %% Core
    Shop ||--o{ User : "has"

    %% Catalog
    Shop ||--o{ Category : "has"
    Shop ||--o{ Brand : "has"
    Shop ||--o{ ProductModel : "has"
    Shop ||--o{ Product : "has"
    Brand }o--o{ Category : "belongs to"
    Brand ||--o{ ProductModel : "has"
    ProductModel ||--o{ Product : "has"
    Category ||--o{ Product : "has"

    %% Inventory
    Shop ||--o{ Emplacement : "has"
    Shop ||--o{ Stock : "has"
    Shop ||--o{ SerialUnit : "has"
    Shop ||--o{ StockMovement : "has"
    Emplacement ||--o{ Stock : "stores"
    Emplacement ||--o{ SerialUnit : "stores"
    Emplacement ||--o{ StockMovement : "from"
    Emplacement ||--o{ StockMovement : "to"
    Product ||--o{ Stock : "tracked by"
    Product ||--o{ SerialUnit : "tracked by"
    Product ||--o{ StockMovement : "logs"
    SerialUnit ||--o{ StockMovement : "linked"

    %% Sales
    Shop ||--o{ Customer : "has"
    Shop ||--o{ Sale : "has"
    Customer ||--o{ Sale : "makes"
    User ||--o{ Sale : "creates"
    Sale ||--o{ SaleItem : "contains"
    Sale ||--o{ Payment : "paid by"
    Product ||--o{ SaleItem : "sold as"
    SerialUnit ||--o{ SaleItem : "linked"

    %% Achat
    Shop ||--o{ Supplier : "has"
    Shop ||--o{ Purchase : "has"
    Supplier ||--o{ Purchase : "supplies"
    User ||--o{ Purchase : "creates"
    Emplacement ||--o{ Purchase : "destination"
    Purchase ||--o{ PurchaseItem : "contains"
    Product ||--o{ PurchaseItem : "purchased as"
```

## Module Dependency Flow

```mermaid
graph TD
    subgraph CORE["🏪 Core Module"]
        Shop
        User
        TenantAwareModel["TenantAwareModel (abstract)"]
    end

    subgraph CATALOG["📦 Catalog Module"]
        Category
        Brand
        ProductModel
        Product
    end

    subgraph INVENTORY["📋 Inventory Module"]
        Emplacement
        Stock
        SerialUnit
        StockMovement
    end

    subgraph SALES["💰 Sales Module"]
        Customer
        Sale
        SaleItem
        Payment
    end

    subgraph ACHAT["🛒 Achat Module"]
        Supplier
        Purchase
        PurchaseItem
    end

    CORE --> CATALOG
    CORE --> INVENTORY
    CORE --> SALES
    CORE --> ACHAT
    CATALOG --> INVENTORY
    CATALOG --> SALES
    CATALOG --> ACHAT
    INVENTORY --> SALES
    INVENTORY --> ACHAT
```

## Business Lifecycle Flows

### Sale Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft : Create Sale
    Draft --> Draft : Add/Remove Items
    Draft --> Completed : Complete Sale
    Completed --> Returned : Return Sale

    state Draft {
        [*] --> CartOpen
        CartOpen --> ItemAdded : Add Item
        ItemAdded --> ItemAdded : Add More Items
        ItemAdded --> ItemRemoved : Remove Item
    }

    state Completed {
        [*] --> StockDeducted
        StockDeducted --> PaymentRecorded
        note right of StockDeducted
            Standard: Stock.quantity -= qty
            Serialized: SerialUnit.status = sold
            StockMovement(type=sale) created
        end note
    }

    state Returned {
        [*] --> StockRestored
        note right of StockRestored
            Standard: Stock.quantity += qty
            Serialized: SerialUnit.status = returned
            StockMovement(type=return) created
        end note
    }
```

### Purchase (Achat) Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft : Create Purchase
    Draft --> Draft : Add/Edit/Remove Items
    Draft --> Validated : Validate Purchase
    Draft --> [*] : Delete Purchase
    Validated --> Paid : Pay Purchase

    state Draft {
        [*] --> Editable
        Editable --> ItemsModified : Add/Update/Remove Items
        ItemsModified --> Editable
        note right of Editable
            Modifiable & deletable
            No stock impact
        end note
    }

    state Validated {
        [*] --> StockEntered
        note right of StockEntered
            Standard: Stock.quantity += qty
            Serialized: SerialUnit created (IMEI)
            StockMovement(type=purchase) created
            validated_at timestamp set
        end note
    }

    state Paid {
        [*] --> PaymentDone
        note right of PaymentDone
            paid_at timestamp set
            No additional stock impact
        end note
    }
```

### Stock Entry Flow (via Achat only)

```mermaid
flowchart LR
    A[Supplier] --> B[Purchase Draft]
    B --> C{Validate}
    C -->|Standard Product| D[Stock.quantity += qty]
    C -->|Serialized Product| E[SerialUnit created per IMEI]
    D --> F[StockMovement recorded]
    E --> F
    F --> G[Emplacement]

    style A fill:#f9f,stroke:#333
    style G fill:#bbf,stroke:#333
```

### Transfer Between Emplacements

```mermaid
flowchart LR
    A["Emplacement A<br/>(source)"] -->|Transfer| B["Emplacement B<br/>(destination)"]

    subgraph Standard
        S1[Stock A -= qty] --> S2[Stock B += qty]
    end

    subgraph Serialized
        U1[SerialUnit.location = B]
    end

    A --> Standard
    A --> Serialized
    Standard --> B
    Serialized --> B
    B --> M[StockMovement type=transfer]
```

## API Routes

```mermaid
graph LR
    API["/api"] --> CAT["/catalog"]
    API --> INV["/inventory"]
    API --> SAL["/sales"]
    API --> ACH["/achat"]

    CAT --> CAT1["GET/POST /categories"]
    CAT --> CAT2["GET/PUT/DELETE /categories/:id"]
    CAT --> CAT3["GET/POST /brands"]
    CAT --> CAT4["GET/PUT/DELETE /brands/:id"]
    CAT --> CAT5["GET/POST /models"]
    CAT --> CAT6["GET/PUT/DELETE /models/:id"]
    CAT --> CAT7["GET/POST /products"]
    CAT --> CAT8["GET/PUT/DELETE /products/:id"]

    INV --> INV1["GET/POST /emplacements"]
    INV --> INV2["GET/PUT/DELETE /emplacements/:id"]
    INV --> INV3["GET /stock"]
    INV --> INV4["GET /stock/summary/:product_id"]
    INV --> INV5["GET /serial-units"]
    INV --> INV6["GET/PATCH /serial-units/:id"]
    INV --> INV7["GET /serial-units/lookup/:sn"]
    INV --> INV8["POST /transfers"]

    SAL --> SAL1["GET/POST /customers"]
    SAL --> SAL2["GET/PUT/DELETE /customers/:id"]
    SAL --> SAL3["GET/POST /sales"]
    SAL --> SAL4["GET /sales/:id"]
    SAL --> SAL5["POST /sales/:id/items"]
    SAL --> SAL6["DELETE /sales/:id/items/:item_id"]
    SAL --> SAL7["POST /sales/:id/complete"]
    SAL --> SAL8["POST /sales/:id/return"]
    SAL --> SAL9["POST /sales/:id/payments"]

    ACH --> ACH1["GET/POST /suppliers"]
    ACH --> ACH2["GET/PUT/DELETE /suppliers/:id"]
    ACH --> ACH3["GET/POST /purchases"]
    ACH --> ACH4["GET /purchases/:id"]
    ACH --> ACH5["POST /purchases/:id/items"]
    ACH --> ACH6["PUT/DELETE /purchases/:id/items/:item_id"]
    ACH --> ACH7["POST /purchases/:id/validate"]
    ACH --> ACH8["POST /purchases/:id/pay"]
    ACH --> ACH9["DELETE /purchases/:id"]
```
