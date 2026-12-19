# Machbase 9.0 Standard Edition · TEXT partition keys

Run each script independently in a dedicated database. Scripts 01–06 and 08 create and drop their own tables.
Check for `DOC_TOPIC`, `DOC_MQTT`, `DOC_DEVICE`, `DOC_RANK`, and `DOC_BAD_KEY` before starting.
If a name is taken, use an unused name throughout that script. Stop on any CREATE error.
Script 07 reads files only.

| Script | Result to check |
|---|---|
| 01-basic.sql | Previous IDs in ID order are NULL, NULL, 1, 2. Changing only the final sort gives IDs 1, 3, 2, 4. |
| 02-cast-comparison.sql | VARCHAR(4) → NULL, 1, 2, 3. VARCHAR(5) and TEXT → NULL, NULL, 1, 2 |
| 03-mqtt.sql | Temperature deltas by line are NULL, NULL, 2, 5. |
| 04-composite.sql | Reversing the keys preserves results. After TRIM, row 3 refers to row 1. |
| 05-window-functions.sql | Row 5 has row number 3, RANK 3, DENSE_RANK 2. |
| 06-rows.sql | Moving averages are 25, 80, 26, 82.5. |
| 07-dfq.sql | CSV and JSON previous values are NULL, NULL, 25, 80. File row numbers are 1, 1, 2, 2. The left and right gaps are 5 ms, 8 ms. |
| 08-errors.sql | Run statements individually. Check ERR-02353 for each of the four SELECTs before the final DROP. |

For 07, extract the ZIP into the empty directory `/srv/dfq/text-partition` on the DB server,
or update the paths in the SQL. Check server file access and the database user's READ privileges.
For other scripts, run the SQL file on the client from the extracted directory.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-basic.sql
```
