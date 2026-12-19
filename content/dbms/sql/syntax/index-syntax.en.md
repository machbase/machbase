---
type: dbms
title: CREATE INDEX and DROP INDEX
weight: 150
toc: true
description: Select an index for the table and query. Check whether it exists, which columns it covers, and whether it is ready for searches.
aliases:
  - /dbms/reference/sql/syntax/index-syntax/
  - /dbms-9.0/reference/sql/syntax/index-syntax/
---

{{< dbms_since >}}

Choose an index for repeated lookups or a key to prevent duplicates according to the task. Inserts and changes also update indexes. Use the [execution plan](/dbms/operations/tuning/performance-query-tuning/) to identify the required columns and operators.

| Purpose | See |
|---|---|
| Find logs by time or by words in a message | [LOG indexes](#log-indexes) |
| Query TAG values, metadata, or JSON paths | [TAG indexes](#tag-indexes) |
| Enforce unique keys and query with multiple conditions | [TRANSACTION indexes](#transaction-indexes) |
| Check state in memory tables | [VOLATILE and LOOKUP](#volatile-and-lookup-indexes) |
| Rank results by text relevance or vector similarity | [BM25, HNSW, IVF](#transaction-search-indexes) |

## CREATE INDEX {#create-index}

{{< sql_syntax name="create-index" >}}

The general index syntax is as follows. For the DBMS 9.0 search index options, see
[TRANSACTION Search Indexes](#transaction-search-indexes-ref).

```text
create_index_stmt ::=
    'CREATE' [ index_modifier ] 'INDEX' [ 'IF NOT EXISTS' ] index_name
    'ON' index_target '(' index_column_list ')'
    [ 'INDEX_TYPE' ( 'LSM' | 'KEYWORD' | 'BITMAP' | 'REDBLACK' | 'TAG' | 'BTREE' ) ]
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

### IF NOT EXISTS {#if-not-exists}

{{< dbms_since "v8.7.0" >}}

`IF NOT EXISTS` keeps an existing index when the **current database, owner, and index name** match. The same name in a different database or under a different owner refers to a separate index.

- If the name is available, the server checks the table, columns, index type, properties, and privileges before creating the index.
- If the name exists, the operation succeeds and leaves the existing definition intact, even if the requested table or column is missing or the JSON path or properties differ.
- Without this option, the server reports a duplicate name error.

{{< callout type="warning" >}}
Immediately after redeployment, use `SHOW INDEX` or the system catalog to check the actual table, column, type, and properties. In this example, even though the second creation command names `value`, the index remains on `sensor_id`.
{{< /callout >}}

```sql
CREATE LOG TABLE sensor_log_ifne (
    sensor_id INTEGER,
    value     DOUBLE
);

CREATE INDEX IF NOT EXISTS sensor_log_ifne_idx
    ON sensor_log_ifne(sensor_id);

-- The existing SENSOR_ID index keeps its definition because the name matches.
CREATE INDEX IF NOT EXISTS sensor_log_ifne_idx
    ON sensor_log_ifne(value);

SHOW INDEX sensor_log_ifne_idx;
```

Check `SENSOR_ID`, then drop only the table created for this exercise.

```sql
DROP TABLE sensor_log_ifne;
```

### Supported conditional creation forms {#supported-conditional-creation-forms}

| Form | Support |
|---|---|
| Regular `CREATE INDEX IF NOT EXISTS` syntax | Ordinary indexes for the table type |
| `CREATE UNIQUE INDEX IF NOT EXISTS` | Standard Edition TRANSACTION table |
| `CREATE PRIMARY KEY INDEX IF NOT EXISTS` | Standard Edition TRANSACTION table |
| TAG data JSON path / TAG METADATA index | Standard Edition, Cluster Edition |
| The `INDEX_TYPE` clause in the general syntax | Supported combinations of table and index type |

The older forms `CREATE BITMAP INDEX`, `CREATE KEYWORD INDEX`, and `CREATE REDBLACK INDEX` do not accept `IF NOT EXISTS`. Use the general syntax.

```sql
CREATE INDEX IF NOT EXISTS idx_message
    ON app_log(message) INDEX_TYPE KEYWORD;
```

## Support by table type {#support-by-table-type}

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

## LOG indexes {#log-indexes}

Here `sensor_log` has a timestamp column `ts` and a **numeric** status code `status`. The third example cannot create a BITMAP index on a string `status` column. The `app_log.message` column must be VARCHAR or TEXT.

```sql
CREATE INDEX idx_ts ON sensor_log (ts);
CREATE INDEX idx_msg ON app_log (message) INDEX_TYPE KEYWORD;
CREATE INDEX idx_status ON sensor_log (status)
    INDEX_TYPE BITMAP BITMAP_ENCODE = RANGE;
```

| Type | Targets and characteristics |
|------|-------------|
| LSM | Default LOG range index |
| KEYWORD | `SEARCH` and `ESEARCH` on VARCHAR or TEXT |
| BITMAP | Analyze repeated values. Unavailable for VARCHAR, TEXT, and BINARY. |

Choose properties such as `MAX_LEVEL` and `PAGE_SIZE` for LSM and `BITMAP_ENCODE` for BITMAP after testing with your data distribution and query predicates.

## TAG indexes {#tag-indexes}

Machbase automatically manages the primary access structures for tag names and the time axis. If you frequently filter on a value column alone, you can create a secondary index on that column.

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
[TAG Indexes and Performance](/dbms/tables/tag/index-performance/).

## TRANSACTION indexes {#transaction-indexes}

TRANSACTION supports PRIMARY KEY, UNIQUE INDEX, and ordinary single/composite indexes.

```sql
CREATE PRIMARY KEY INDEX idx_pk_order ON orders (order_id);
CREATE UNIQUE INDEX uidx_account_email ON account (email);
CREATE UNIQUE INDEX uidx_tenant_login ON account (tenant_id, login_name);
CREATE INDEX idx_category_name ON product (category, product_name);
```

A table can have one primary key. `PRIMARY KEY (B, A)` and `CREATE PRIMARY KEY INDEX` support up to 16 columns in the specified order. All key columns must be non-NULL and the key combination must be unique. Use either a column-level or table-level declaration. `AUTO_INCREMENT` requires a single-column key.

UNIQUE indexes support composite keys and treat keys containing NULL as distinct.

## VOLATILE and LOOKUP indexes {#volatile-and-lookup-indexes}

VOLATILE and LOOKUP use REDBLACK indexes in memory. If you use the database and account from the LOG example, choose a different name to avoid a conflict with `idx_status`.

```sql
CREATE INDEX idx_status ON device_status (status) INDEX_TYPE REDBLACK;
```

These guides cover primary key and secondary index design for each table type.

- [VOLATILE Indexes and Performance](/dbms/tables/volatile/index-performance/)
- [LOOKUP Indexes and Performance](/dbms/tables/lookup/index-performance/)

## DROP INDEX {#drop-index}

{{< sql_syntax name="drop-index" >}}

```text
drop_index_stmt ::= 'DROP INDEX' index_name [ 'ON' table_name 'METADATA' ]
```

Specify `ON table_name METADATA` to target TAG metadata. Before dropping the ordinary index below, check its actual table and column with `SHOW INDEX idx_status;`.

```sql
DROP INDEX idx_status;
```

Deletion can fail while sessions use the target index. Check execution plans and production queries
using it before dropping it.

## Related documentation {#related-documentation}

- [SEARCH / ESEARCH / REGEXP](/dbms/sql/syntax/search-esearch-regexp-syntax/)
- [Query Performance Tuning](/dbms/operations/tuning/performance-query-tuning/)

<a id="transaction-search-indexes-ref"></a>

## TRANSACTION search indexes {#transaction-search-indexes}

{{< dbms_since "v9.0.0" >}}

Create the following search indexes on a TRANSACTION table of the Standard Edition.
BM25 targets a text column, while HNSW and IVF target a VECTOR column.
In each syntax block the brackets mark optional items. Do not type them in the actual SQL.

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
| LISTS | Automatic selection | Number of IVF lists. The automatic value starts at `min(1024,ceil(sqrt(vector row count)))` and is adjusted to the memory budget. |
| PROBES | `min(32,actual LISTS)`, from 1 through the actual LISTS count | Number of lists to probe during an IVF search |

An explicit LISTS is never reduced automatically because resources are short.
BM25 is used for keyword search and for the text branch of a Hybrid search. HNSW and IVF are
approximate search indexes, which does not mean MODE AUTO always chooses the approximate path.

### Create an index and check completion {#create-an-index-and-check-completion}

Use `M89_DOCS` from the [first search exercise](/dbms/ai-search/getting-started/). If you completed the exercise, the same index already exists and you can run just `ALTER INDEX ... WAIT` below.

```sql
CREATE INDEX M89_DOCS_TEXT ON M89_DOCS(BODY)
 INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_DOCS_TEXT WAIT TIMEOUT 120;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V)
 INDEX_TYPE IVF DISTANCE=COSINE,LISTS=2,PROBES=2;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
```

An index may still be building after the create command succeeds. Use `WAIT` and the status view to confirm `READY`. With `IF NOT EXISTS`, an existing index retains its original distance and options even if the requested definition differs.

### Altering and rebuilding {#altering-and-rebuilding}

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
- [Search syntax](/dbms/sql/syntax/search-syntax/)
- [Operations and performance management](/dbms/ai-search/operations/)
