---
type: dbms
title: Design a single LOOKUP key from one or more fields
weight: 100
toc: true
description: Combine a product and region into one key, consider a stable ID for changing codes, and inspect key metadata.
nextstep: tables/lookup/create-alter-drop
aliases:
  - /dbms/lookup-table-usage/primary-key-policy/
  - /dbms-9.0/lookup-table-usage/primary-key-policy/
---

{{< dbms_since >}}

A product’s price varies by country. A product number alone cannot distinguish its US and Korean
prices. Since LOOKUP uses a single primary key column, the example gives the two prices different
keys, `PROD-01:KR` and `PROD-01:US`.

If a component can contain the separator, simply concatenating values can give different combinations
the same string. Define the allowed characters and separator rules or use a separate fixed ID.
Keep product number and region in separate columns so you can search without parsing the combined
string each time.

To check which result columns are keys through an SDK, see [PRIMARY KEY metadata](/dbms/connect/sdk-support-scope/#support-scope-sdk-primary-key-metadata).

<a id="design-primary-key"></a>

## PRIMARY KEY design {#primary-key-design}

A LOOKUP table requires a `PRIMARY KEY`. The key uniquely identifies each row and controls duplicate
input. UPDATE and DELETE accept general predicates in their `WHERE` clauses. UPDATE cannot change
the primary key column itself.

### Basic syntax {#basic-syntax}

```text
CREATE LOOKUP TABLE table_name (
    pk_col   type    PRIMARY KEY,
    col2     type,
    ...
);
```

### Single-column PRIMARY KEY {#single-column-primary-key}

```sql
CREATE LOOKUP TABLE ch9_pk_country_code (
    code     VARCHAR(4)  PRIMARY KEY,
    name     VARCHAR(64),
    region   VARCHAR(32)
);
```

### When a composite key is needed {#when-a-composite-key-is-needed}

```sql
CREATE LOOKUP TABLE ch9_pk_price (
    price_key  VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(32),
    region     VARCHAR(16),
    price      DOUBLE
);

-- Insert
INSERT INTO ch9_pk_price VALUES ('PROD-01:KR', 'PROD-01', 'KR', 99.0);
INSERT INTO ch9_pk_price VALUES ('PROD-01:US', 'PROD-01', 'US', 79.0);

-- UPDATE by a combined key
UPDATE ch9_pk_price SET price = 89.0
WHERE price_key = 'PROD-01:KR';
```

The keys differ even though the product is the same. Only the price for `PROD-01:KR` changes from
99.0 to 89.0. The price for `PROD-01:US` stays at 79.0.

LOOKUP accepts only one PRIMARY KEY column. If multiple columns form the business key, put a combined
string or surrogate key in a separate PRIMARY KEY column.

### Choose the PRIMARY KEY type {#choose-the-primary-key-type}

| Type | Advantages | Disadvantages |
|------|------|------|
| `VARCHAR(n)` | Readable, meaningful keys | String comparison cost |
| `INTEGER` / `LONG` | Fast comparison, efficient storage | No business meaning. Requires a separate mapping. |

### Considerations {#considerations}

- PRIMARY KEY values must be unique.
- A PRIMARY KEY value cannot be updated. Use DELETE followed by INSERT to change a key.
- An index is created automatically on the PRIMARY KEY column.
- Specify just one PRIMARY KEY column.

<a id="policy-lookup-primary-key"></a>

## PRIMARY KEY policy {#primary-key-policy}

Consider the following policies and practices when designing primary keys.

### Natural and surrogate keys {#natural-and-surrogate-keys}

#### Natural key {#natural-key}

Use a value with business meaning directly as the PRIMARY KEY.

```sql
-- Country code as a standardized natural key
CREATE LOOKUP TABLE ch9_pk_country (
    iso_code VARCHAR(4) PRIMARY KEY,  -- ISO 3166-1 alpha-2
    name     VARCHAR(64)
);
```

A natural key is **easy to interpret without an extra lookup**. If it changes, **references to the old key may break**.

#### Surrogate key {#surrogate-key}

Use a value without business meaning, such as a SEQUENCE column or UUID, as the PRIMARY KEY.

```sql
-- Surrogate key for the equipment master
CREATE LOOKUP TABLE ch9_pk_equip (
    equip_id  LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    code      VARCHAR(32),          -- Business key
    name      VARCHAR(128)
);
CREATE INDEX ch9_pk_equip_idx ON ch9_pk_equip(code);
```

A surrogate key is **stable and efficient for joins**. You also need **a mapping between codes and IDs**.

### PRIMARY KEY immutability {#primary-key-immutability}

PRIMARY KEY values cannot be updated. Use DELETE + INSERT when a change is required.

```sql
-- Invalid PK change. Use DELETE and INSERT to change a key.
-- UPDATE cannot change the PK.

-- Use the following sequence.
DELETE FROM ch9_pk_country WHERE iso_code = 'OLD';
INSERT INTO ch9_pk_country VALUES ('NEW', 'New country name');
```

LOOKUP executes DML one statement at a time. A `BEGIN`/`COMMIT` transaction for TRANSACTION tables
cannot include LOOKUP DML.

Plan for reads between the two statements and for a failed insert. Preserve the old value and decide
how to switch referring keys before making the change. Consider a TRANSACTION table if the whole
change must be atomic.

Clean up the example tables as follows.

```sql
DROP INDEX ch9_pk_equip_idx;
DROP TABLE ch9_pk_equip;
DROP TABLE ch9_pk_country;
DROP TABLE ch9_pk_price;
DROP TABLE ch9_pk_country_code;
```

## Check key attributes {#check-key-attributes}

{{< dbms_since "v9.0.0" >}}

Check IS_PRIMARY_KEY for primary key columns and RDB_KIND for the index that implements the primary
key. Avoid inferring the type from a secondary index’s name.

[Catalog query](/dbms/reference/system-catalog/meta/#keys90)
