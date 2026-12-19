# Machbase 9.0 Standard Edition · MCAP COUNT(*)

Extract the ZIP to the empty directory `/srv/dfq/mcap-count` on the database server.
If you change the path, update the absolute paths in SQL. Verify that the server process can
read the files and that the user has READ privileges on the directory. These SQL files only read data.

- `frame.mcap` is the same 811,715-byte sample supplied in `frame.zip`.
- `nullable.mcap` has JSON messages with readings of 10, NULL, and 30.
- `topics.mcap` has two messages each for the left and right motors.
- `invalid-length.mcap` is for the error exercise only. Its container and CRC are valid,
  but its CDR array's declared length differs from the data. Keep it separate from normal data.

Run 01–05 in order, then run 06 one statement at a time. The first statement in 06 should fail.
The last statement reads the valid file again.

| Script | Expected results in statement order |
|---|---|
| 01-count.sql | 201, 201, (3, 2) |
| 02-decode.sql | 201, 201, 201 |
| 03-filter.sql | 0, 200, 200, 201 |
| 04-explain.sql | Inspect READ_INPUT.source_bytes and decoded_bytes for each query. |
| 05-topic.sql | /motor/left = 2, /motor/right = 2 |
| 06-errors.sql | CORRUPT_DATA, 1, 1, 201 |

```bash
cd /srv/dfq/mcap-count
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-count.sql
```

SHA-256 (`frame.mcap`) `33185303cf80587836b003ac993d7ceecdacfc84e794f45a96fe9b62e1ad3eb7`
