---
type: docs
title: 'INDEX'
weight: 150
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/index-syntax/
---

{{< dbms_since >}}

This reference explains index syntax and support by table type. Indexes reduce query cost but
require maintenance during ingestion and changes. Add them after checking actual predicates and
execution plans.

<a id="create-index"></a>

## CREATE INDEX

The general index syntax is as follows. For the DBMS 8.9 search index options, see
[TRANSACTION Search Indexes](#transaction-search-indexes).

```sql
create_index_stmt ::=
    'CREATE' index_modifier? 'INDEX' [ 'IF NOT EXISTS' ] index_name
    'ON' index_target '(' index_column_list ')'
    [ 'INDEX_TYPE' ( 'LSM' | 'KEYWORD' | 'BITMAP' | 'REDBLACK' | 'TAG' ) ]
    [ 'TABLESPACE' tablespace_name ]
    [ index_property_list ]

index_modifier ::= 'UNIQUE' | 'PRIMARY KEY'

index_target ::= table_name | table_name 'METADATA'

index_column_list ::=
    column_name ( ',' column_name )*
  | column_name json_path

index_property_list ::=
    ( 'MAX_LEVEL'        '=' number
    | 'PAGE_SIZE'        '=' number
    | 'BITMAP_ENCODE'    '=' ( 'EQUAL' | 'RANGE' )
    | 'PART_VALUE_COUNT' '=' number )
    ( ',' index_property_list )*
```

<a id="create-index-if-not-exists"></a>

### IF NOT EXISTS

{{< dbms_since "v8.7.0" >}}

IF NOT EXISTS succeeds without error and retains the existing index if the same index name exists
for the same database and owner.

- If the name does not exist, validate table, column, index type, properties, and privileges as for ordinary CREATE INDEX, then create it.
- If the name exists, do not compare or change table, column, index type, JSON path, or properties.
- The duplicate namespace is database + owner + index name. The same name in another database or owner is a different index.
- Without the option, CREATE INDEX returns the existing duplicate-name error.

{{< callout type="warning" >}}
IF NOT EXISTS does not reconcile index definitions. An existing name makes the statement a
successful no-op even if its target table/column is absent or its definition differs. After repeated
deployment, verify actual tables, columns, types, and properties with SHOW INDEX or the system
catalog.
{{< /callout >}}

```sql
CREATE LOG TABLE sensor_log_ifne (
    sensor_id INTEGER,
    value     DOUBLE
);

CREATE INDEX IF NOT EXISTS sensor_log_ifne_idx
    ON sensor_log_ifne(sensor_id);

-- Existing name: succeeds and retains the original SENSOR_ID mapping.
CREATE INDEX IF NOT EXISTS sensor_log_ifne_idx
    ON sensor_log_ifne(value);

SHOW INDEX sensor_log_ifne_idx;

DROP TABLE sensor_log_ifne;
```

### Supported Conditional Creation Forms

| Form | Support |
|---|---|
| Ordinary CREATE INDEX IF NOT EXISTS | Ordinary indexes supported by the table type |
| CREATE UNIQUE INDEX IF NOT EXISTS | Standard Edition TRANSACTION |
| CREATE PRIMARY KEY INDEX IF NOT EXISTS | Standard Edition TRANSACTION |
| TAG data JSON path / TAG METADATA index | Standard and Cluster Editions |
| INDEX_TYPE in ordinary syntax | Existing table/index-type support |

Deprecated CREATE BITMAP INDEX, CREATE KEYWORD INDEX, and CREATE REDBLACK INDEX forms do not accept
IF NOT EXISTS. Use ordinary syntax.

```sql
CREATE INDEX IF NOT EXISTS idx_message
    ON app_log(message) INDEX_TYPE KEYWORD;
```

## Support by Table Type

| Table type | Indexes | Main uses |
|------------|--------|-----------|
| LOG | LSM, KEYWORD, BITMAP | Range queries, text search, analytical predicates |
| TAG | TAG/KV secondary, JSON path | Value-column and JSON-member predicates |
| TAG METADATA | Automatic column indexes, JSON path | Tag-attribute predicates |
| TRANSACTION | PRIMARY KEY, UNIQUE, BTREE, BM25, HNSW, IVF | Relational keys, composite predicates, text and vector search |
| VOLATILE | REDBLACK | In-memory key/predicate queries |
| LOOKUP | REDBLACK | In-memory key/predicate queries |

The default internal index depends on table type. Specifying an index type from another table type
does not necessarily create the same structure.

## LOG Indexes

```sql
CREATE INDEX idx_ts ON sensor_log (ts);
CREATE INDEX idx_msg ON app_log (message) INDEX_TYPE KEYWORD;
CREATE INDEX idx_status ON sensor_log (status)
    INDEX_TYPE BITMAP BITMAP_ENCODE = RANGE;
```

| Type | Targets and characteristics |
|------|-------------|
| LSM | Default LOG range index |
| KEYWORD | SEARCH/ESEARCH on VARCHAR/TEXT |
| BITMAP | Repeated-value analysis; not for VARCHAR, TEXT, or BINARY |

Choose properties such as LSM MAX_LEVEL/PAGE_SIZE and BITMAP BITMAP_ENCODE through measurements of
data distribution and query predicates.

## TAG Indexes

Default access structures for TAG names and the time axis are managed automatically. Consider TAG/KV
secondary indexes when value columns are frequently used as standalone predicates.

```sql
CREATE INDEX idx_value ON sensor_tag (value) INDEX_TYPE TAG;
```

JSON value columns support indexes by path.

```sql
CREATE INDEX idx_sensor ON tag_json (value.sensor.name);
CREATE INDEX idx_metric ON tag_json (value->'$.metric');
CREATE INDEX idx_item ON tag_json (value.items[0]."product-id");
```

Ordinary TAG METADATA columns are indexed automatically. Use the following form to add a path from a
METADATA JSON column.

```sql
CREATE INDEX idx_ship_owner
ON ships METADATA (info->'$.owner');
```

For support scope and execution-plan examples, see
[TAG Indexes and Performance](/dbms/tag-table-usage/index-performance/).

## TRANSACTION Indexes

TRANSACTION supports PRIMARY KEY, UNIQUE INDEX, and ordinary single/composite indexes.

```sql
CREATE PRIMARY KEY INDEX idx_pk_order ON orders (order_id);
CREATE UNIQUE INDEX uidx_account_email ON account (email);
CREATE UNIQUE INDEX uidx_tenant_login ON account (tenant_id, login_name);
CREATE INDEX idx_category_name ON product (category, product_name);
```

A table can have one primary key. `PRIMARY KEY (B, A)` and `CREATE PRIMARY KEY INDEX` support up to 16 columns in the specified order. All key columns must be non-NULL and the key combination must be unique. Use either a column-level or table-level declaration. `AUTO_INCREMENT` requires a single-column key.

UNIQUE indexes support composite keys and treat keys containing NULL as distinct.

## VOLATILE and LOOKUP Indexes

VOLATILE and LOOKUP use REDBLACK in-memory indexes.

```sql
CREATE INDEX idx_status ON device_status (status) INDEX_TYPE REDBLACK;
```

For primary key and secondary-index design by type, see:

- [VOLATILE Indexes and Performance](/dbms/volatile-table-usage/index-performance/)
- [LOOKUP Indexes and Performance](/dbms/lookup-table-usage/index-performance/)

<a id="drop-index"></a>

## DROP INDEX

```sql
drop_index_stmt ::= 'DROP INDEX' index_name
```

```sql
DROP INDEX idx_status;
```

Deletion can fail while sessions use the target index. Check execution plans and production queries
using it before dropping it.

## Related Documentation

- [SEARCH / ESEARCH / REGEXP](../search-esearch-regexp-syntax/)
- [Query Performance Tuning](/dbms/performance-tuning/performance-query-tuning/)

<a id="transaction-search-indexes"></a>

## TRANSACTION Search Indexes {#transaction-search-indexes}

{{< dbms_since "v8.9.0" >}}

Create the following search indexes on a TRANSACTION table of the Standard Edition.
BM25 targets a text column, while HNSW and IVF target a VECTOR column.
In each syntax block the brackets mark optional items; do not type them in the actual SQL.

```text
CREATE INDEX [IF NOT EXISTS] index_name ON table_name(text_column)
 INDEX_TYPE BM25 ANALYZER=analyzer;

CREATE INDEX [IF NOT EXISTS] index_name ON table_name(vector_column)
 INDEX_TYPE HNSW [hnsw_property [,hnsw_property] ...];

hnsw_property ::= DISTANCE=COSINE|L2|INNER_PRODUCT
 | M=integer | EF_CONSTRUCTION=integer | EF_SEARCH=integer
 | STORAGE_PRECISION=FLOAT32|FLOAT16

CREATE INDEX [IF NOT EXISTS] index_name ON table_name(vector_column)
 INDEX_TYPE IVF [ivf_property [,ivf_property] ...];

ivf_property ::= DISTANCE=COSINE|L2|INNER_PRODUCT | LISTS=integer | PROBES=integer
```

| Option | Default and allowed range | Meaning |
|---|---|---|
| ANALYZER | Specify `CJK_EN` or `KO_EN` | The text analyzer |
| DISTANCE | COSINE | The vector search distance. Match it with the query's METRIC. |
| M | 16, 2~64 | The number of HNSW neighbor links |
| EF_CONSTRUCTION | 200, M~4096 | The HNSW build candidate width |
| EF_SEARCH | 100, 1~10000 | The HNSW search candidate width |
| STORAGE_PRECISION | FLOAT32 or FLOAT16, FLOAT32 by default | The HNSW index representation. The source VECTOR stays FLOAT32. |
| LISTS | Chosen automatically | The IVF list count. The automatic value starts from `min(1024,ceil(sqrt(vector row count)))` and is fitted to the memory budget. |
| PROBES | `min(32, actual LISTS)`, 1 to the actual LISTS | The number of lists probed during an IVF search |

An explicit LISTS is never reduced automatically because resources are short.
BM25 is used for keyword search and for the text branch of a Hybrid search. HNSW and IVF are
approximate search indexes, which does not mean MODE AUTO always chooses the approximate path.

### Creation and Completion Check

```sql
CREATE INDEX M89_DOCS_TEXT ON M89_DOCS(BODY)
 INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_DOCS_TEXT WAIT TIMEOUT 120;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V)
 INDEX_TYPE IVF DISTANCE=COSINE,LISTS=2,PROBES=2;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
```

The M89_DOCS in this example is the table from
[the first search exercise](/dbms/ai-search-graphrag/getting-started/).
Do not repeat the create command if an index of the same name already exists.
A successful CREATE is not the same as a completed build. Confirm READY through WAIT and the
state views.
`IF NOT EXISTS` keeps the definition of the existing name, so it is not changed to the requested
distance or options.

### Altering and Rebuilding

```text
ALTER INDEX index_name WAIT [TIMEOUT seconds];
ALTER INDEX index_name REBUILD;
ALTER INDEX index_name SET PROBES=integer;
```

The default time for WAIT is 60 seconds. TIMEOUT 0 checks the state immediately.
A wait timeout does not mean the build was canceled. REBUILD accepts a rebuild request, so check
whether it completed through WAIT and the state views again.

A PROBES change for IVF applies without a rebuild. To change LISTS, the analyzer, the distance, or
HNSW's fixed options, recreate the index. Do not change HNSW's M and EF options with ALTER SET.
While recreating, check whether that index remains usable and what the service impact is.

- [Search index state views](/dbms/reference/system-catalog/search-indexes/)
- [Search syntax](../search-syntax/)
- [Operations and performance management](/dbms/ai-search-graphrag/operations/)
