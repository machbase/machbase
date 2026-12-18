# DBMS 9.0 READ · Local URIs and remote files

Use a dedicated Machbase DBMS 9.0 Standard Edition installation and practice database.
Make sure no other service uses this installation. Machbase resolves addresses on the server,
so run this lab **on the same host as the Machbase server**. The local services require Linux,
Python 3.10 or later, the packages listed in the ZIP, and the OpenSSL command.

## 1. Start the local services

In the extracted directory, install the dependencies in a separate environment.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python lab.py --example-ports /tmp/dfq-read-lab
```

The directory `/tmp/dfq-read-lab` must not exist yet. Wait for `DFQ lab ready` and keep the terminal
open. The script listens only on loopback. It creates CSV, Parquet, and supporting files in
`/tmp/dfq-read-lab/files` and puts the generated test authentication files under `/tmp/dfq-read-lab`.
The runnable SQL in `/tmp/dfq-read-lab/sql` uses the actual ports and paths. The ZIP's `sql/`
directory contains templates. Use presigned URLs within 30 minutes of starting the service.

To match the paths and ports in the manual, keep the directory name and `--example-ports`.
If any of 18069, 18080–18081, 18210–18211, 18443, 18990, or 19000 are busy, omit
`--example-ports` to allocate free ports and use the generated SQL under `/tmp/dfq-read-lab/sql/`.

## 2. Configure the practice DBMS server

In a second terminal, select the practice installation. Set these paths in `conf/machbase.conf`.
Use the actual directory on your server. Replace existing values for the same keys.

```ini
READ_REMOTE_CA_FILE = /tmp/dfq-read-lab/ca.pem
READ_REMOTE_NETRC_FILE = /tmp/dfq-read-lab/ftp.netrc
```

In the terminal that will start the server, set MACHBASE_HOME and PATH for the practice
installation before running the following commands. Connect on the port configured for this instance.

```bash
source /tmp/dfq-read-lab/server.env
machadmin -u
```

Use `server.env` and the account in the scripts only in this practice installation. The file sets the
simulator's AWS file paths and test keys. All exercises use the default database. You can run them
without an AWS account or a remote object store.

## 3. Run the SQL and compare the results

The commands use port 5656. Adjust the port and account for your practice instance.
Enter the practice SYS password at the prompt.

```bash
read -rsp 'Practice SYS password  ' DFQ_SYS_PASSWORD
printf '\n'
DFQ_PORT=5656
for topic in file http ftp s3 multi; do
  machsql -s 127.0.0.1 -P "$DFQ_PORT" -u SYS -p "$DFQ_SYS_PASSWORD" \
    -f "/tmp/dfq-read-lab/sql/$topic.sql"
done
```

The two columns in the main CSV and Parquet samples are LONG. Expect (1,10) first,
(100,1000) last, and a sum of 50500. JSONL returns two rows. LIMIT returns one. In RAW,
TOTAL_BYTES equals the file size in bytes of `measurements.parquet`. Blank CSV headers give
id,c2,unit,c4. A TSV name conflict gives id,c2_2,c2. The presigned URL example displays MASKED = 1.

Run each statement in `errors.sql` individually after the successful cases. On servers with Internet
access and an appropriate system or public CA, `public.sql` can also read the Vega Barley JSON
and NOAA public S3 sample. Expect 120 and 730 rows respectively.

### Read two files together

Run `multi.sql` on the practice server. `multi-1.csv` has (1, 10) and (2, 20).
`multi-2.csv` has (3, 30) and (4, 40). The JSON files contain the same data.

| Input | Expected result |
|---|---|
| Path, glob, file URI, HTTP(S), FTP(S), TFTP, S3 | CSV and JSON have IDs 1–4 and a v sum of 100. |
| Identical data in multi-repeat.csv and multi-1.csv | 4 rows, sum of v = 60 |
| Two Parquet files via positional arguments, sources, or UNION ALL | 24,000 rows, episode_index sum = 287,988,000 |
| Two presigned URLs | 4 CSV rows within 30 minutes of issue |

Run `multi-errors.sql` one statement at a time. Check mixed schemes, repeated paths, duplicate
options, incompatible schemas, a missing second file, mixed formats, an unknown format, and
corrupt Parquet. See `expected` and `diagnostic` in `cases.json`. Keep generated SQL and
logs containing temporary presigned URLs private.

## 4. Check user privileges

`multi-analyst.sql` reads two rows from each of two HTTP endpoints. With access to both, the
result has four rows. After revoking only the second endpoint's privilege, expect ACCESS_DENIED.

Run `grant.sql` as SYS to create the practice user DFQ_REMOTE_LAB and a view. Check both names
are free first. Each query in `analyst.sql` returns the same 100 rows as the practice user.
After SYS runs `revoke-http.sql`, reading the same view gives ACCESS_DENIED.
Use `cleanup.sql` to remove the practice view and account.

```bash
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u SYS -p "$DFQ_SYS_PASSWORD" \
  -f /tmp/dfq-read-lab/sql/grant.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u DFQ_REMOTE_LAB -p dfq_loopback_lab_only \
  -f /tmp/dfq-read-lab/sql/analyst.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u DFQ_REMOTE_LAB -p dfq_loopback_lab_only \
  -f /tmp/dfq-read-lab/sql/multi-analyst.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u SYS -p "$DFQ_SYS_PASSWORD" \
  -f /tmp/dfq-read-lab/sql/revoke-http.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u DFQ_REMOTE_LAB -p dfq_loopback_lab_only \
  -f /tmp/dfq-read-lab/sql/multi-analyst.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u SYS -p "$DFQ_SYS_PASSWORD" \
  -f /tmp/dfq-read-lab/sql/cleanup.sql
unset DFQ_SYS_PASSWORD
```

Shut down the practice Machbase server normally, then press Ctrl+C in the service terminal.
`/tmp/dfq-read-lab` still contains inputs, request path logs, and test authentication files.
Keep that directory private and remove the practice files when you are done.
