---
type: docs
title: '12.12.2 FTP, FTPS, TFTP'
weight: 20
toc: true
aliases:
  - /dbms-9.0/dfq/remote-read/ftp-tftp/
---

{{< dbms_since "v9.0.0" >}}

Check which transfer method the file server offers and choose the `READ` address accordingly. For how
to use the CA and account files installed on the server, see
[TLS and the account file](../../operations/#remote-read-auth).

| Method | Address and options | Account and privileges |
|---|---|---|
| Anonymous FTP | `ftp://host/path.csv` | Endpoint privilege with the authentication clause omitted |
| Authenticated FTP | `ftp://host/path.csv` | A .netrc account matching the host and the `USING NETRC` privilege |
| Explicit TLS | `ftp://host/path.csv`, `source.ftp.tls=required` | The FTP endpoint, a trusted CA, and the privilege for the credential source used |
| Implicit FTPS | `ftps://host/path.csv` | The FTPS endpoint, a trusted CA, and the privilege for the credential source used |
| TFTP | `tftp://host/path.csv` | Endpoint privilege with the authentication clause omitted |

`source.ftp.tls` is `none` or `required`. The FTP default is `none`.
`required` demands a TLS upgrade on the control connection and protection of the data connection. If
the upgrade fails, an error is raised. FTPS uses TLS from the start of the connection and so needs no
separate upgrade option. Specifying `none` with `ftps://`, or an FTP option with TFTP, is an error.

## Runnable Examples

Prepare the CA and .netrc in the configuration files of a dedicated exercise server. The per-call
options in the SYS examples below select the server files created for the exercise. The anonymous FTP
example uses a `localhost` address with no account specified. The credentials and data of plain FTP
are not encrypted in transit.

**Reading a CSV over anonymous FTP**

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

**Reading over FTP with a .netrc account**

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

**Reading a CSV with explicit FTP TLS**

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

**FTPS, which uses TLS from the start of the connection**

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

**Reading a small CSV over TFTP**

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

Each query returns the same 100 rows of `ID` and `V`. For how file formats are handled over FTP, see
[the per-format documents](../../formats/).
For all the queries, run `/tmp/dfq-read-lab/sql/ftp.sql`.

## Multiple files and authentication {#multi-ftp}

Read two CSV files from the [lab](../#multi-lab). Each statement returns four rows with IDs 1–4. Use the same scheme in a call and verify access to every endpoint.

### Anonymous and authenticated FTP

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

### Explicit FTP TLS and FTPS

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

The first statement requires a TLS upgrade on FTP. The second uses TLS from connection start. TFTP
rejects FTP credentials and TLS options.

### TFTP

```sql
SELECT id, v
FROM READ(
    'tftp://127.0.0.1:18069/multi-1.csv',
    'tftp://127.0.0.1:18069/multi-2.csv',
    'header=true'
)
ORDER BY id;
```
