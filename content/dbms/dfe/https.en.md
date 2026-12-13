---
type: docs
title: '13.7 HTTPS PUT'
weight: 70
toc: true
aliases:
  - /dbms-8.9/dfe/https/
---

{{< dbms_since "v8.9.0" >}}

Use the final HTTPS URL of a server that stores the PUT body. Replace the example URL with your
upload URL. Prepare `dfe_events` and grant COPY on the origin without PROFILE or USING
ENVIRONMENT.

[13.9 Exporting table data and aggregates](../table-export/) · [13.11 Privileges and operations](../operations/) · [07-https.sql](/assets/dbms-8.9/dfe/sql/07-https.sql)

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 'https://upload.example/archive/events.jsonl'
FORMAT JSONL MODE CREATE;
```

CREATE sends `If-None-Match: *`. Existing content is protected only if the receiver enforces this
condition. REPLACE sends an unconditional PUT. For a presigned URL, check the PUT method,
expiration and signed headers against the chosen mode.

Machbase completes a file under `DBS_PATH`, then sends Content-Length. It verifies the certificate
and host, follows no redirects and accepts HTTP 200, 201 or 204. For a private CA set
`READ_REMOTE_CA_FILE` to a server-side PEM bundle.

[13.12 Troubleshooting and limits](../troubleshooting/)
