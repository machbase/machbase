# Machbase 9.0 Standard Edition · SPLICE JOIN

Use a fresh practice database. The scripts are independent of the shared time-series examples.
Check that the six names below are unused. If creation fails, stop. Never insert into or drop an existing table.

- Run 01 → 02 → 05. Script 01 creates `splice4719_a` and `splice4719_b`.
  Script 02 queries the two sensor states. Script 05 drops those two tables.
- Script 03 compares source IDs and times in `T4373_SPI_L` and `T4373_SPI_R`.
  Script 04 pairs simultaneous observations in `T4373_SPP_L` and `T4373_SPP_R`.
  Each includes setup and cleanup. Run them independently.
- Script 02 reads times of 10, 13, 20, and 23 ms and returns nanoseconds. Inputs to 03 and 04 are in ns.
  If `ordered` is false in `expected.json`, ignore order and compare all rows including duplicates.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-single-key.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 05-cleanup.sql
```
