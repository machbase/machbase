# Machbase 9.0 Standard Edition · INNER JOIN

In a practice database, check that `P169U_H`, `P169U_S`, and `P169U_A` are unused.
Stop on CREATE errors. Never insert into or drop existing tables. Run each statement once in order.

1. Script 01 creates three tables and adds one row to each.
2. Scripts 02 and 03 reference earlier inputs. Script 04 uses comma-separated tables
   with the same conditions as 02. Compare the results.
3. Script 05 adds two rows to H and changes the input for 02–04. Finish those scripts first.
4. Script 06 drops all three practice tables and their data.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-multiple-join.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 03-composite.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-compatibility.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 05-self-join.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 06-cleanup.sql
```

| Script | Expected result (expected.json) |
|---|---|
| 02 | ID = 1 |
| 03 | ID = 1, S_KEY = 10, A_KEY = 9 |
| 04 | ID = 1 |
| 05 | 7 rows including both ends of each interval |
