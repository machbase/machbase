# Time-series SQL exercises

These exercises use Machbase DBMS 9.0 Standard Edition. There are 163 successful queries
and 51 deliberate errors. Choose a dedicated practice database with no existing tables
that match the `TS13_` names in `setup.sql`.

## Run individual statements

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER --timezone +0900 -f setup.sql
machsql -s 127.0.0.1 -u SYS -p MANAGER --timezone +0900 -f joins/asof/01.sql
machsql -s 127.0.0.1 -u SYS -p MANAGER --timezone +0900 -f cleanup.sql
```

Use `-P` for a different port, and `-u` and `-p` for your practice account. Run `setup.sql` once.
If creation fails, check for existing objects and start with a fresh database.
Run `cleanup.sql` only when finished. It drops the practice tables. Never run it on a database
containing data you need to keep.

On a fresh database, `all-normal.sql` can run setup, all successful queries, and cleanup in one pass.
Skip this route if you ran `setup.sql`. Deliberate errors are separate. They have a nonempty
`error` in `examples.json`.

## Files

- `setup.sql` creates and populates tables. `cleanup.sql` removes them.
- Each topic's `NN.sql` contains the full query from the manual.
- The adjacent `NN.json` contains column names and all results or the expected diagnostic.
- `fixtures.json` records the reference time, source readings, and row count of each table.
- `examples.json` defines expected values and validation rules independently of the recorded output.
- `plots/` contains SVG comparisons of original and selected points.

The reference time is 2027-01-01 00:00:00 +09:00, or 1798729200000000000 ns.
S, EVENT_S, and MOTOR_S are seconds since then. Check TIME_NS if clients display DATETIME
in different zones. The provenance examples distinguish a recorded NULL from a missing match in JSON.

## Verify automatically

Use Python 3 and Machbase Python API 2.4 or later for your product.

```bash
python3 -m pip install 'machbaseapi>=2.4'
read -rsp 'Practice database password  ' TS_SQL_PASSWORD
export TS_SQL_PASSWORD
python3 verify_samples.py --host 127.0.0.1 --port 5656 --user SYS --output verification-results.json
unset TS_SQL_PASSWORD
```

Adjust the account and port for your server. Start with a fresh database. The script runs setup
and cleans up only the tables it successfully created. Do not create them manually first.
It checks results, source IDs, absolute times, interpolation endpoints, and error diagnostics.
Prepared statements test rebinding of tolerances, SAMPLE ranges and ROWS widths as well as changes
to dynamic PIVOT columns. Numbers are compared within tolerances. Each error must match its expected diagnostic.

## Tie diagnostics on older servers

With Machbase 9.0 Standard and an up-to-date SDK, the default checks require ERR-02391,
SQLSTATE 21000, and E_TIE_CONFLICT together. Only for servers returning the older diagnostic,
pass `--legacy-tie` to `verify_samples.py`. That mode requires E_TIE_CONFLICT with error 2010
for LATEST and 2037 for ASOF, LT, NEAREST, or ROWS.
