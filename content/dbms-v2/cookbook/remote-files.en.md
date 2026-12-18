---
type: dbms-v2
toc: true
title: Aggregate two remote Parquet files in one query
weight: 180
description: Combine morning and afternoon data without loading the files into tables. Both files in the example have the same structure.
nextstep: cookbook/mcap-image
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Set up the HTTPS server and CA file using [the remote file exercise](/dbms-v2/files/read/remote-read/#setup). The query below uses the example ports. If you chose automatic port allocation, substitute the actual port and the CA path on the server.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/remote-files.sql)

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ('https://127.0.0.1:18443/multi-1.parquet',
          'https://127.0.0.1:18443/multi-2.parquet',
          'format=parquet',
          'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem');
```

## Reading the result {#reading-the-result}

| Files | Total rows | Sum of episode_index |
|---:|---:|---:|
| 2 | 24,000 | 287,988,000 |

List both files with the same schema in one call. If the result appears to cover just one file, check the paths you supplied and count each file’s rows separately.

## Apply this to your data {#apply-this-to-your-data}

For different protocols such as HTTP and HTTPS or different per-file options, use a separate SELECT for each source and combine them with UNION ALL. Remove duplicates stored under different paths separately.

Compare with [the example using several HTTPS URLs](/dbms-v2/files/read/remote-read/#https-union). When finished, follow [the last setup instruction](/dbms-v2/files/read/remote-read/#setup) to stop only the dedicated database and file services you started for the exercise.
