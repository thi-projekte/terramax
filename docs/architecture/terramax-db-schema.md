# TerraMax – Database Schema

Entity-relationship model of the TerraMax service, transcribed from the whiteboard
sketch ([`terramax-db-schema-whiteboard.jpg`](terramax-db-schema-whiteboard.jpg)).
A browser-viewable version is in [`terramax-db-schema.html`](terramax-db-schema.html).

```mermaid
erDiagram
    Dealer          ||--|{ DealerEmployee  : employs
    Dealer          ||--o{ Customer        : serves
    DealerEmployee  }|--o{ Tour            : drives
    Customer        }|--o{ Tour            : "visited on"
    Customer        ||--o{ VisitorProtocol : "documented in"
    Tour            ||--o{ VisitorProtocol : produces
    Customer        ||--o{ CustomerContact : "has contact"
    Customer        ||--o{ LeadNote        : "noted in"
    CustomerContact |o--o{ LeadNote        : "captured with"
```

## Relationships

| From           | Cardinality | To              | Meaning                                                   |
|----------------|-------------|-----------------|-----------------------------------------------------------|
| Dealer         | 1 : 1..n    | DealerEmployee  | A dealer has at least one employee.                       |
| Dealer         | 1 : 0..n    | Customer        | A customer belongs to exactly one dealer.                 |
| DealerEmployee | 1..n : 0..n | Tour            | A tour is run by one or more employees (many-to-many).    |
| Customer       | 1..n : 0..n | Tour            | A tour visits one or more customers (many-to-many).       |
| Customer       | 1 : 0..n    | VisitorProtocol | Each protocol is about exactly one customer.              |
| Tour           | 1 : 0..n    | VisitorProtocol | Each protocol is created during exactly one tour.         |
| Customer       | 1 : 0..n    | CustomerContact | Contact persons of a customer, e.g. from a business card. |
| Customer       | 1 : 0..n    | LeadNote        | Short comment of a quick capture, without a tour.         |
| CustomerContact| 0..1 : 0..n | LeadNote        | The contact captured together with the note (optional).   |

## Notes

- The whiteboard shows entities and cardinalities only; attributes are not yet defined.
- The two many-to-many relationships (`DealerEmployee`–`Tour`, `Customer`–`Tour`) need
  join tables in a relational implementation, e.g. `tour_employee` and `tour_customer`.
- Recommendations with confidence (#131) are stored per customer id only, without names:
  `visit_recommendation` (`V7__visit_recommendation.sql`, one `plan_id` per `GET /tours/plan`) and
  `weekly_alert` (`V8__weekly_alert.sql`, one `batch_id` per dealer and delivery day of the bell).
  Both reference `dealer` and `customer` (deleting a customer deletes its recommendations) and keep
  score, judge reason, confidence and placement (shown, "Mehr anzeigen", hidden).
- Leads (#134) are customers with `status = 'LEAD'` (migration `V5__lead_capture.sql`).
  `customer` also gets `source` (`MESSE`, `BESUCH`, `MANUELL`) and an address
  (`street`, `postal_code`, `city`). The customer list, the map and the tour planner only
  use `status = 'CUSTOMER'`; open leads (`LEAD`, `QUALIFIED`) can be added to a planned tour by hand
  (`POST /tours/{id}/stops`), as a regular `tour_customer` row.
- Lead workflow (`V9__lead_workflow.sql`): `status` also allows `QUALIFIED` and `LOST`.
  `customer` gets `follow_up_on`, `follow_up_note`, `lost_reason` and `status_changed_at`,
  which only matter while the customer is a lead. Converting a lead sets `status = 'CUSTOMER'`.

## CRM (#128)

Synthetic CRM data per customer until a real CRM is connected (migration `V6__crm_history.sql`).

```mermaid
erDiagram
    Customer ||--o| CrmStatus   : "is at"
    Customer ||--o{ CrmActivity : "has history"
```

| From     | Cardinality | To          | Meaning                                                                     |
|----------|-------------|-------------|-----------------------------------------------------------------------------|
| Customer | 1 : 0..1    | CrmStatus   | Funnel stage and purchase interest; at most one per customer.               |
| Customer | 1 : 0..n    | CrmActivity | Contact history: contact, offer or demo, each with a timestamp and summary. |

Both tables have a `synthetic` flag. Together they decide whether a customer lacks attention (`AttentionRule`, used by #139).
