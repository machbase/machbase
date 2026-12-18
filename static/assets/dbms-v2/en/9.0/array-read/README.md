# DBMS 9.0 · Numeric arrays and READ joins

Use a dedicated Standard Edition practice database.

1. Put `anchors.csv`, `payload.jsonl`, `bad-payload.jsonl`, and `ticks.csv` in
   `/srv/dfq/array-read/` on the server. Update SQL paths if you choose another directory.
   The database user needs READ privileges for that directory.
2. Check that none of the practice table names are in use. Each example drops its own tables.
   `M89_ARRAY_LAB`, `M89_READ_HISTORY`, `M89_READ_TAG`, `M89_READ_TICKS`, `M89_ARRAY_PY`
3. Run `machsql -f array.sql` and `machsql -f read-join.sql`. For the host, user, and port,
   use `-s`, `-u`, and `-P` respectively.

In `array.sql`, compare the ID, length, and mask. Expect (1, 3, 05), (2, 0, empty BINARY),
(3, NULL, NULL), and (4, 1, 00). CAST gives length 2. The sparse array has length 65,536
and ends in −3. The second value of the slice at stride 2 is 30.

Both joins in `read-join.sql` give (1, 1, 3), (2, 2, 0), (3, NULL, NULL) in the order
observation ID, stored ID, length. ASOF includes a provenance JSON column. The JSONL lengths
are 3, 0, and NULL.

`relative-join.sql` converts integer ticks to nanoseconds in a view and joins with TAG timestamps.
Both TARGET_NS values are 1700000000000000001. The stored IDs are 101 and NULL.

All statements in `array-errors.sql` deliberately fail. Run each separately and check the declared
limit, index, stride, READ list length, and READ element conversion diagnostics.

With a Machbase Python SDK that supports array extension negotiation, run the following to
test binding and fetching NULL arrays and arrays of length 0, 1, 1,024, 1,025, and 65,536.

```bash
export M89_HOST=127.0.0.1 M89_PORT=5656 M89_USER=SYS
read -rsp 'Practice database password  ' M89_PASSWORD
export M89_PASSWORD
python3 python-array.py
unset M89_PASSWORD
```
