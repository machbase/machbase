---
type: dbms-v2
toc: true
title: Distinguish Express warnings from a SELECT block
weight: 240
description: Database storage on an on-site PC exceeds 64 GiB. Check whether users can still run queries.
nextstep: cookbook/check-restore
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Connect to [base Express](/dbms-v2/operations/license/) and check the status while queries are allowed. Use the simulator below to examine the limits. Do not fill up a production server to reproduce the example.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/storage-limit.sql)

```sql
SELECT TYPE, VIOLATE_STATUS, VIOLATE_MSG FROM V$LICENSE_INFO;
```

## Reading the result {#reading-the-result}

For example, `TYPE` may be `EXPRESS` and `VIOLATE_STATUS` may be 0 while `VIOLATE_MSG` reads `Valid : DBS storage (65.10/64.00 GiB), limit 80.00 GiB`. You can still query, but usage is 65.10 GiB, above the base capacity of 64 GiB. Plan to free space.

The table shows how usage affects the decision. The Neo warning range includes both 64 and 80 GiB.

| Base Express example | Warning and result | New SELECT |
|---|---|---|
| 49 GiB | MM-WARN | Allowed |
| 65 GiB | MM-WARN, Neo warning range | Allowed |
| Exactly 80 GiB | MM-WARN, Neo warning range | Allowed |
| 80 GiB + 1 byte | SELECT=blocked | Blocked, including SYS |

A query block also prevents you from reading `V$LICENSE_INFO`. For error 3038, start with the last successful check in the server log.

{{< v2-lab "license" "Test the exact storage boundary" "" >}}

## Apply this to your data {#apply-this-to-your-data}

After a successful check at or below the limit, queries work again on existing connections. A failed measurement leaves the last decision in effect. Do not delete files from the DBS directory directly through the operating system.

[Inspect logs and free space safely](/dbms-v2/troubleshooting/express-3038/)
