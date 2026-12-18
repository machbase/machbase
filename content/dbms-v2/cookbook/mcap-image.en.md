---
type: dbms-v2
toc: true
title: Inspect the first bytes of a robot camera record
weight: 190
description: Check the length and format of the first record before sending the image array to an application.
nextstep: cookbook/array-export
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Extract [the frame.mcap archive](/assets/dbms-9.0/dfq/frame.zip) into `/tmp/` on the server. Select the `data` field from the `/frame` topic.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/mcap-image.sql)

```sql
SELECT LENGTH(d) AS bytes, TO_HEX(d) AS first_frame
FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
          'project.d=data', 'type.d=VARBINARY')
LIMIT 1;
```

## Reading the result {#reading-the-result}

| Source bytes | Hexadecimal |
|---:|---|
| 4 | FFD8FFE0 |

The first record contains a **four-byte sample** that starts with a JPEG signature. It is too short to open as an image. Use `robot.mcap` in the detailed tutorial to extract complete camera images.

## Apply this to your data {#apply-this-to-your-data}

TO_HEX gives you a readable representation for comparison. To save the image, write the bytes you read as BINARY or VARBINARY directly to a file.

[Extract JPEG and PNG images](/dbms-v2/files/read/formats/mcap/#mcap-images)
