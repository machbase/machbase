---
type: dbms
title: Query FTP, FTPS, and TFTP files
weight: 20
toc: true
description: Distinguish FTP with a TLS upgrade, FTPS, and TFTP. Choose a URL and account that match the authentication settings.
nextstep: files/read/operations
aliases:
  - /dbms/dfq/remote-read/ftp-tftp/
  - /dbms-9.0/dfq/remote-read/ftp-tftp/
---

{{< dbms_since "v9.0.0" >}}

First find out whether the transfer server uses TLS from the start or upgrades an established FTP
connection to TLS. The URI scheme determines the required privileges and options. To use CA and
account files installed on the server, see [TLS and account files](/dbms/files/read/operations/#remote-read-auth).

| Method | Address and options | Account and privileges |
|---|---|---|
| Anonymous FTP | `ftp://host/path.csv` | Endpoint privilege without an authentication clause |
| Authenticated FTP | `ftp://host/path.csv` | A host-specific .netrc account and the `USING NETRC` privilege |
| Explicit TLS | `ftp://host/path.csv`, `source.ftp.tls=required` | FTP endpoint, trusted CA and privileges for the selected credential source |
| Implicit FTPS | `ftps://host/path.csv` | FTPS endpoint, trusted CA and privileges for the selected credential source |
| TFTP | `tftp://host/path.csv` | Endpoint privilege without an authentication clause |

Set `source.ftp.tls` to `none` or `required`. FTP defaults to `none`. Specifying `required` requires
a TLS upgrade on the control connection and protection of the data connection. An unsuccessful
upgrade raises an error. FTPS starts with TLS and needs no separate upgrade option. Using `none`
with `ftps://` or an FTP option with TFTP raises an error.

## Runnable examples {#runnable-examples}

Use `ftp.sql` from the [practice service](/dbms/files/read/remote-read/#setup). In the valid
CSV, IDs range from 1 through 100 and `v` sums to 50,500. Configure the CA and `.netrc` in the
dedicated practice server settings. The per-call SYS options below select the server files created
for the exercise. The anonymous FTP example uses `localhost`, which has no configured account.
Plain FTP sends credentials and data without encryption. For TFTP, use a small file requiring no
separate account, as in this exercise.

**Read CSV over anonymous FTP**

```sql
SELECT id, v
FROM READ(
    'source=ftp://localhost:18210/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**Read over FTP with a .netrc account**

```sql
SELECT id, v
FROM READ(
    'source=ftp://127.0.0.1:18210/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

**Read CSV with explicit TLS over FTP**

```sql
SELECT id, v
FROM READ(
    'source=ftp://127.0.0.1:18211/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.ftp.tls=required',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

**Use FTPS with TLS from the start**

```sql
SELECT id, v
FROM READ(
    'source=ftps://127.0.0.1:18990/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

**Read a small CSV file over TFTP**

```sql
SELECT id, v
FROM READ(
    'source=tftp://127.0.0.1:18069/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

Each query returns the same 100 rows of `ID` and `V`. For FTP file handling, see the [format guides](/dbms/files/read/formats/).
Run `/tmp/dfq-read-lab/sql/ftp.sql` for all queries.

## Multiple files and authentication {#multi-ftp}

Explicit TLS with `ftp://` and TLS from the start with `ftps://` are separate input methods. Use
just one scheme per list and check [privileges for every address](/dbms/files/read/operations/#list-privileges).

Read two CSV files from the [practice service](/dbms/files/read/remote-read/#multi-lab).
Each SQL statement returns four rows with IDs 1–4. Use a single URI scheme within a call and verify
access to every endpoint.

### Anonymous and authenticated FTP {#anonymous-and-authenticated-ftp}

```sql
SELECT id, v
FROM READ(
    'ftp://localhost:18210/multi-1.csv',
    'ftp://localhost:18210/multi-2.csv',
    'header=true'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=ftp://127.0.0.1:18210/multi-1.csv,ftp://127.0.0.1:18210/multi-2.csv',
    'header=true',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

With a netrc file, check the entries for each host. Keep usernames and passwords out of URLs.

### Explicit TLS over FTP and FTPS {#explicit-tls-over-ftp-and-ftps}

```sql
SELECT id, v
FROM READ(
    'ftp://127.0.0.1:18211/multi-1.csv',
    'ftp://127.0.0.1:18211/multi-2.csv',
    'header=true',
    'source.ftp.tls=required',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=ftps://127.0.0.1:18990/multi-1.csv,ftps://127.0.0.1:18990/multi-2.csv',
    'header=true',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

The first statement requires FTP to upgrade to TLS. The second uses TLS from the start. TFTP does
not allow FTP credentials or TLS options.

### TFTP {#tftp}

```sql
SELECT id, v
FROM READ(
    'tftp://127.0.0.1:18069/multi-1.csv',
    'tftp://127.0.0.1:18069/multi-2.csv',
    'header=true'
)
ORDER BY id;
```
