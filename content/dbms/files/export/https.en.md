---
type: dbms
title: Upload a file with HTTPS PUT
weight: 70
toc: true
description: Send query results to an HTTPS upload URL and decide when to use conditional creation or retry.
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/https/
  - /dbms-9.0/dfe/https/
---

{{< dbms_since "v9.0.0" >}}

Use HTTPS PUT if a reporting service accepts files that way. Replace the example address with the **final URL**
that actually stores the PUT request body. This query uses `dfe_events` from the [device export exercise](/dbms/files/export/table-export/).

{{< dbms-path "HTTPS export steps" "SELECT result" "Finish file in DBS_PATH" "HTTPS PUT" "Check response and file" >}}

Grant COPY on the actual endpoint without `PROFILE` or `USING ENVIRONMENT`. Check the request method
the receiver supports, the certificate, and how it treats existing files.

[Export table data and analysis results](/dbms/files/export/table-export/) · [Privileges and operations](/dbms/files/export/operations/)
· [07-https.sql](/assets/dbms-9.0/dfe/sql/07-https.sql)

## Upload three rows in time order as JSONL {#upload-three-rows-in-time-order-as-jsonl}

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 'https://upload.example/archive/events.jsonl'
FORMAT JSONL MODE CREATE;
```

The example sends two observations from A and one from B in time order. Verify that the received
file has three JSON lines and that the final reading is 0.

## Upload responses and retries {#upload-responses-and-retries}

CREATE sends `If-None-Match: *`. Existing content is protected only if the receiver enforces this
condition. REPLACE sends an unconditional PUT. For a presigned URL, check the PUT method, expiration
and signed headers against the chosen mode.

Machbase creates the complete file under `DBS_PATH` before sending it with Content-Length. It checks
the certificate and host name and does not follow redirects. HTTP 200, 201, and 204 indicate success.
For a private CA, set `READ_REMOTE_CA_FILE` to the server’s PEM bundle path.

If the connection closes before a response arrives, [check the destination](/dbms/files/export/troubleshooting/#remote-completion)
first. Plain HTTP and FTP-family URLs cannot be remote destinations for `COPY TO FILE`.
