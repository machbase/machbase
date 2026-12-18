---
type: dbms-v2
toc: true
title: Identify which lines to fix in a CSV file
weight: 160
description: Of five sensor records, distinguish rows rejected during reading from rows that violate the target table’s constraints.
nextstep: cookbook/null-count
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Put [sensors.csv](/assets/dbms-9.0/dfq/validation/sensors.csv) on the server and update the path in the [validation script](/assets/dbms-9.0/dfq/validation/validate.sql). Create `ZZ_SENSOR` in an empty practice database and run through `VALIDATE COPY`. **Run the following queries on the same physical connection.** Each `machsql -f` invocation closes its connection on exit, so run one statement at a time in an interactive session.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/validate-csv.sql)

```sql
SELECT SELECT_ROWS, READ_REJECTED, TARGET_REJECTED, VALID_ROWS
FROM V$INSERT_RESULT;
SELECT START_LINE, REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

## Reading the result {#reading-the-result}

| Starting line in file | Error | Next steps |
|---:|---|---|
| 3 | VALUE_TOO_LONG | Compare LABEL with the original. It exceeds four bytes. |
| 4 | INVALID_NUMBER | Correct the invalid ID. |
| 5 | DUPLICATE_KEY | Exclude the key already present in an earlier valid row. |

SELECT_ROWS is 4. The row that cannot be read as a number never reaches the target check. Of the four remaining rows, two are rejected and two pass. Validation alone stores no data.

{{< v2-lab "validate" "Compare validation with loading" "" >}}

## Apply this to your data {#apply-this-to-your-data}

If you already loaded the valid rows, prepare only the changed rows. Recheck and store the two corrected rows, then confirm that the IDs are 1, 2, 3, and 4.

## After validation {#after-validation}

- To verify the actual load, keep `ZZ_SENSOR`. Continue on the same connection with [step 4, load valid rows](/dbms-v2/ingestion/validate-load/#load). Place the corrected file where the server can read it too.
- If you only need validation, stop here. Run cleanup only if you created the practice table and no longer need it.

```sql
DROP TABLE ZZ_SENSOR;
```
