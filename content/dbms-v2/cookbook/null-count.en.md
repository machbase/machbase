---
type: dbms-v2
toc: true
title: Distinguish empty CSV strings from missing readings
weight: 170
description: The count depends on whether a blank field is an actual empty string or a missing value that the sensor did not send.
nextstep: cookbook/remote-files
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Place [empty.csv](/assets/dbms-9.0/dfq/validation/empty.csv) in `/srv/dfq/` on the server. The two rows with blank fields are `1,` and `2,""`. The last row has LABEL abc.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/null-count.sql)

```sql
SELECT COUNT(*) AS n, COUNT(label) AS labels
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');
SELECT COUNT(*) AS n, COUNT(label) AS labels
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true',
          'null_values=""', 'allow_quoted_nulls=true');
```

## Reading the result {#reading-the-result}

| Read policy | Total rows | COUNT(label) |
|---|---:|---:|
| Default settings | 3 | 3 |
| Treat both quoted and unquoted blanks as NULL | 3 | 1 |

`COUNT(*)` counts three rows in both cases. When both blanks become NULL, only abc counts toward the column total. The interactive example below uses four rows to compare numeric zero with the character 0 as well.

{{< v2-lab "nulls" "Compare zero, an empty string, and NULL" "" >}}

## Apply this to your data {#apply-this-to-your-data}

Check how newly created TRANSACTION tables differ from those using the older storage format. LOG cannot preserve empty strings. Choose a substitute or correct the input according to your business rules.

[Tables that preserve empty values and how to convert them](/dbms-v2/files/read/formats/csv/#empty-load)
