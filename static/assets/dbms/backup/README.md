# Machbase Standard 9.0 · Backup lab

[한국어](https://docs.machbase.com/kr/dbms/backup/) · [English](https://docs.machbase.com/dbms/backup/) · [日本語](https://docs.machbase.com/ja/dbms/backup/)

Use SYS on an isolated Standard server with unused names and fresh paths.
Create /backup/{sales,sensor,server,schedules} as separate server directories.
Use the same replacement for /backup throughout if needed. Run one file at a time,
checking for errors before advancing. Never start overlapping jobs on SALES.

1. 01-first.sql creates SALES.SYS.SENSOR and full (two rows totaling 42).
2. 02-restore.sql checks the read-only mount and writes only to SALES_COPY (3, 43).
3. 03-incremental.sql appends one row in SALES, then verifies inc1 (3, 66).
4. 04-range.sql mounts the last two readings (2, 46).
5. 05-mount-table.sql compares full (2 rows) to the current table (3).
6. 06-instance.sql creates server recovery images. Use machadmin -r only in a
   separate, stopped home with no physical database and no overlapping paths.
7. 07-policy.sql creates a real schedule, executes it once and disables it.
   Confirm DISABLED. Remove only the lab schedule with DROP BACKUP POLICY SALES_DAILY.
8. 08-s3.sql and 09-vault.sql are optional. Replace my-bucket, configure the server
   profile and use fresh prefixes. The latter requires HTTPS.
9. 12-instance-s3.sql is optional after 09-vault.sql. Use the resolved URI for offline restore.
10. 11-monitor.sql checks the six backup views. Run it before deleting any point.
11. 10-cleanup.sql leaves destructive commands commented. Verify an independent
    copy and finish all reads first. Do not delete individual files in the OS or S3.

Run from the extracted directory, for example:

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-first.sql
```
