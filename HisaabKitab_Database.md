# HisaabKitab: Database Design

A simple lending ledger app. A user signs up with a phone number, adds lenders (only a name is required), and records money **received** from and **returned** to each lender with a date and remarks.

## Tables overview

| Table | Purpose |
|---|---|
| `users` | App accounts (phone is required) |
| `lenders` | People the user borrowed from (only name is required) |
| `entries` | Money received / returned, with date and remarks |

Relationships:

```
users 1 ──< lenders 1 ──< entries
```

## 1. users

| Column | Type | Notes |
|---|---|---|
| `id` | UUID, PK | |
| `name` | VARCHAR | |
| `phone` | VARCHAR, unique, **required** | login identifier |
| `email` | VARCHAR, unique, nullable | optional |
| `password_hash` | VARCHAR, nullable | skip it if you use OTP login |
| `created_at` | TIMESTAMP | |

## 2. lenders

| Column | Type | Notes |
|---|---|---|
| `id` | UUID, PK | |
| `user_id` | UUID, FK → users | owner of this ledger |
| `name` | VARCHAR, **required** | only mandatory field |
| `contact` | VARCHAR, nullable | optional |
| `created_at` | TIMESTAMP | |

## 3. entries

| Column | Type | Notes |
|---|---|---|
| `id` | UUID, PK | |
| `lender_id` | UUID, FK → lenders | |
| `type` | 'received' / 'returned' | got money vs. paid back |
| `amount` | DECIMAL(12,2) | never FLOAT |
| `entry_date` | DATE | date of the transaction |
| `remarks` | VARCHAR, nullable | optional note |
| `created_at` | TIMESTAMP | |

## SQL

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL UNIQUE,
  email VARCHAR(150) UNIQUE,              -- optional
  password_hash VARCHAR(255),             -- optional if OTP login
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE lenders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  contact VARCHAR(15),                    -- optional
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lender_id UUID NOT NULL REFERENCES lenders(id) ON DELETE CASCADE,
  type VARCHAR(10) NOT NULL CHECK (type IN ('received', 'returned')),
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  remarks VARCHAR(255),
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX idx_lenders_user ON lenders(user_id);
CREATE INDEX idx_entries_lender_date ON entries(lender_id, entry_date);
```

## Useful queries

**Balance per lender (how much is still to be returned):**

```sql
SELECT
  l.id, l.name,
  COALESCE(SUM(CASE WHEN e.type = 'received' THEN e.amount END), 0) AS total_received,
  COALESCE(SUM(CASE WHEN e.type = 'returned' THEN e.amount END), 0) AS total_returned,
  COALESCE(SUM(CASE WHEN e.type = 'received' THEN e.amount ELSE -e.amount END), 0) AS pending
FROM lenders l
LEFT JOIN entries e ON e.lender_id = l.id
WHERE l.user_id = :user_id
GROUP BY l.id, l.name;
```

**Full history for one lender:**

```sql
SELECT type, amount, entry_date, remarks
FROM entries
WHERE lender_id = :lender_id
ORDER BY entry_date DESC, created_at DESC;
```

## Dummy example data

### users

| id | name | phone | email | password_hash | created_at |
|---|---|---|---|---|---|
| u1 | Aditya | 9876543210 | aditya@example.com | $2b$10$x9k... | 2026-10-01 10:00 |
| u2 | Rahul | 9123456780 | NULL | NULL | 2026-10-05 14:30 |

### lenders

| id | user_id | name | contact | created_at |
|---|---|---|---|---|
| l1 | u1 | Suresh Uncle | 9988776655 | 2026-10-02 09:00 |
| l2 | u1 | Office Friend Amit | NULL | 2026-10-03 11:15 |
| l3 | u2 | Rohan | NULL | 2026-10-06 16:00 |

### entries

| id | lender_id | type | amount | entry_date | remarks | created_at |
|---|---|---|---|---|---|---|
| e1 | l1 | received | 10000.00 | 2026-10-02 | For room deposit | 2026-10-02 09:05 |
| e2 | l1 | received | 5000.00 | 2026-10-10 | Medical expense | 2026-10-10 18:20 |
| e3 | l1 | returned | 4000.00 | 2026-10-20 | First instalment | 2026-10-20 12:00 |
| e4 | l2 | received | 2000.00 | 2026-10-03 | Laptop repair | 2026-10-03 11:20 |
| e5 | l2 | returned | 2000.00 | 2026-10-15 | Paid in full | 2026-10-15 19:45 |
| e6 | l3 | received | 3000.00 | 2026-10-06 | NULL | 2026-10-06 16:05 |

### Balance query result for Aditya (u1)

| lender | total_received | total_returned | pending |
|---|---|---|---|
| Suresh Uncle | 15000.00 | 4000.00 | 11000.00 |
| Office Friend Amit | 2000.00 | 2000.00 | 0.00 |

Aditya's overall pending: **11,000**. Amit's ledger is fully settled. Rohan's entry (e6) belongs to Rahul's account, so it never appears in Aditya's results.

## Notes

- **Security:** entries don't store `user_id`, so in the API always verify the lender belongs to the logged-in user (`lenders.user_id = :user_id`) before reading or adding entries.
- Lender names are not unique, since a user may have two lenders with the same name. Add `UNIQUE (user_id, name)` to block that.
- Don't store the pending balance in a column. Calculate it from entries so it never goes out of sync when an entry is edited or deleted.
- Multiple users can have a NULL `email` without a unique-constraint conflict in PostgreSQL and MySQL.
