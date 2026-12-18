---
type: dbms-v2
toc: true
title: Empty values, duplicates, and late data
weight: 50
description: Distinguish blank fields, numeric zero, and SQL NULL. Decide how to recognize a row sent twice.
---

{{< dbms_since "v9.0.0" >}} Standard

## Zero stock or unknown stock? {#zero-stock-or-unknown-stock}

If a stock count finds no units, the quantity is zero. If the stock has not been checked, it is NULL. The character '0' is a string of length one. Each row below contains an ID, a quantity, and a LABEL. Compare an unquoted blank in the last field with a quoted empty string. Use the meaning of the data to decide whether to preserve both as empty strings or mark them as missing.

{{< v2-lab "nulls" "Four rows with two kinds of blank and a numeric zero" >}}

Both a quantity of 0 and the character '0' count as values. The [blank field exercise](/dbms-v2/cookbook/null-count/) compares `COUNT(*)` and `COUNT(label)` using a different CSV with three rows and just two columns, ID and LABEL.

 CSV empty string preservation applies to [TRANSACTION tables created in 9.0](/dbms-v2/tables/transaction/table-structure-schema/#empty-values). Use the [CSV and SQL examples](/dbms-v2/files/read/formats/csv/#empty-load) to compare this behavior with the SQL literal `''`.

## Choose a key for identifying duplicates {#choose-a-key-for-identifying-duplicates}

| Situation | What to check |
|---|---|
| Two distinct values recorded by one device at the same time | Check for a measurement sequence number in addition to the sensor name and time. |
| File retransmitted after a network outage | Compare the input version and the source row keys with the previous load. |
| Status change for an existing job ID | Choose a transaction and an [update rule on key conflicts](/dbms-v2/tables/transaction/insert-on-duplicate-key-update/). |
| An older reading arrives late | Distinguish device time from arrival time. [Recheck the affected aggregation interval](/dbms-v2/tables/rollup/rollup-rebuild/). |

`ON ERROR IGNORE` leaves existing values unchanged. Repeated measurements for the same tag can be valid. Consider the key policy of the table and the event that each source record represents.
