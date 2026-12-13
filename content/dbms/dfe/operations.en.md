---
type: docs
title: '13.11 Privileges and operations'
weight: 110
toc: true
aliases:
  - /dbms-9.0/dfe/operations/
---

{{< dbms_since "v9.0.0" >}}

In the current database, SYS grants COPY on the destination to an existing user. Table and view
inputs require query privileges. READ sources need their own READ grant. Each execution checks the
grant again, even for prepared statements.

DIRECTORY covers the absolute directory and its descendants. ENDPOINT matches the HTTPS scheme,
host, effective port and credential source. The default port is 443. Omit paths, queries and host
patterns. Enforce object key restrictions at the storage service.

## Grant only the required access

Use 08 as a statement reference. Running the entire file immediately revokes the grants.

[08-privileges.sql](/assets/dbms-9.0/dfe/sql/08-privileges.sql)

Run only the statements for the intended destinations. For S3, match PROFILE or USING ENVIRONMENT
to the server configuration. HTTPS PUT uses neither clause.

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;
```

## Revoke the grants used in the exercise

```sql
REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

## Temporary storage and cancellation

`READ_REMOTE_MAX_SPOOL_BYTES` limits concurrent temporary storage per statement (default
1,000,000,000,000 bytes). Add together remote READ inputs, NPY/NPZ/HDF5 work files and HTTPS
output under `DBS_PATH`. Check free space on the destination filesystem too.

On failure or cancellation, the server cleans up temporary files and requests cancellation of any
multipart upload in progress. If completion is uncertain, inspect the remote object before
retrying.

[13.6 Saving objects to S3](../s3/) · [13.7 HTTPS PUT](../https/) · [13.12 Troubleshooting and limits](../troubleshooting/)
