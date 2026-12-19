---
type: dbms
title: Extract nested fields and original bytes
weight: 50
toc: true
description: Calculate with selected fields or extract a single image and a complete message in their respective formats.
nextstep: files/read/clients
aliases:
  - /dbms/dfq/extract/
  - /dbms-9.0/dfq/extract/
---

{{< dbms_since "v9.0.0" >}}

An image field and the whole camera message have different byte lengths. For aggregates, select
only the required columns. When recreating a file, decide whether you need the image field or the
full message.

{{< dbms-path "From field to original bytes" "File" "One message" "data field" "Bytes or array" >}}

## Select individual values in nested JSON {#projection}

In the [sensor sample](/assets/dbms/en/9.0/dfq/samples.zip), `sensor.json` contains an ID, the `pose`
position object, and the `items` array. `columns=native` returns regular SQL columns. `columns=envelope`
also returns the structure and source references.

| Selection method | Result |
|---|---|
| columns=native | Regular SQL columns |
| columns=envelope | Structure and references such as _ROW, DATA, _META, and _REFS |
| project.key=id | Select the source id as key in the output payload |
| column.copy=data.id | Appends the original id after the existing output |
| column.pos=meta.row | Adds the original parent row ordinal |

```sql
SELECT key,x FROM READ('/srv/dfq/sensor.json',
 'project.key=id','project.x=pose.x','type.key=LONG');
SELECT key,pos FROM READ('/srv/dfq/sensor.json',
 'project.key=id','column.pos=meta.row');
SELECT DATA FROM READ('/srv/dfq/sensor.json','columns=envelope',
 'target=rows','row=0','field=pose');
SELECT * FROM READ('/srv/dfq/sensor.json','mode=elements',
 'target=rows','row=0','field=items');
```

| Example above | Unit of data read |
|---|---|
| `project.key=id` and `project.x=pose.x` | ID and x coordinate for each source object |
| `column.pos=meta.row` | Selected ID and source row number |
| `columns=envelope` and `field=pose` | Position object from the first row |
| `mode=elements` and `field=items` | One result per array element in the first row |

Both project and column use paths in the original logical row. A column cannot refer to another
project alias. Metadata column types are fixed. Use CAST in the outer SELECT to convert them. Check
whether the selected reader supports meta.source, meta.row, meta.csv.start_line and the MCAP log
and publish times.

## Read one message four ways {#binary-or-raw}

The first message in the [sample file](/dbms/files/read/#binary-lab) `frame.mcap` has one `uint8[] data`
field. Read it as a numeric array to calculate with the elements, or as BINARY to write the bytes to a file.

| Purpose | Option | First row |
|---|---|---|
| Inspect values | Omit type | TEXT `[255,216,255,224]` |
| Calculate with individual elements | `type.d=DOUBLE[16]` | 4 elements |
| Save the field | `type.d=BINARY` or `VARBINARY` | `FFD8FFE0` (4 bytes) |
| Analyze the message | `mode=raw`, `raw.representation=message_bytes` | 12 bytes |

```sql
SELECT LENGTH(d) AS bytes, TO_HEX(d) AS hex_value
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=VARBINARY'
)
LIMIT 1;

SELECT _OFFSET, _LENGTH, TO_HEX(_CONTENT) AS hex_value
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'target=messages', 'row=0', 'mode=raw',
    'raw.representation=message_bytes', 'raw.chunk_bytes=16'
)
ORDER BY _OFFSET;
```

Here is the layout of the first message. `message_bytes` contains all three sections, totaling 12 bytes.

| Offset | Hexadecimal | Meaning |
|---:|---|---|
| 0 | `00010000` | CDR header |
| 4 | `04000000` | Element count of 4 |
| 8 | `FFD8FFE0` | Result of reading only `data` as BINARY |

These four bytes are sample data. To save a viewable image, see [extract real JPEG and PNG images from `robot.mcap`](/dbms/files/read/clients/#save-images).
For the complete file, use the `stored` chunks in the next section.

## Choose a raw representation {#choose-a-raw-representation}

| Representation | Bytes returned |
|---|---|
| stored | The original bytes of the stored file, before external decompression |
| canonical_json | Canonical JSON for the selected logical value encoded in UTF-8 |
| utf8_text | The decoded UTF-8 of a supported string |
| numpy_bytes | The source array representation of a supported NumPy selection |
| hdf5_bytes | The bytes of a supported HDF5 selection |
| message_bytes | The serialized payload of a selected MCAP message |
| payload_bytes | Raw bytes of MCAP schemas, attachments and similar data |

Each representation supports specific targets and fields. Check the capabilities and examples for
that file format.

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.csv','mode=raw','raw.chunk_bytes=16')
ORDER BY _OFFSET;
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.mcap','target=messages','row=0','mode=raw',
 'raw.representation=message_bytes','raw.chunk_bytes=16') ORDER BY _OFFSET;
```

_CONTENT is BINARY. Distinguish the on-screen hexadecimal display from the original bytes. Group
chunks by source, target, snapshot, mapping and _META.identity.parent_key, then concatenate in
_OFFSET order. Keep different parents separate. _OFFSET gives the position in the returned byte
stream, which may differ from the physical offset in the source file. A parent key and a chunk
position serve distinct roles even when chunk boundaries change.

## Read two files of unknown format as bytes {#raw-list}

Suppose one sensor wrote two binary fragments. Count the final chunks from each source. READ cannot
identify a known format for these two files, so the default query returns RAW even when the format
is omitted. An explicit format or other options can cause parsing to fail. Specify `mode=raw` if
you need the physical bytes on disk.

This exercise uses only local server paths or `file` URIs. Use the same scheme for every entry
in a list. For remote physical RAW data, request each file separately.

### Prepare the files {#prepare-the-files}

Run the Python code once in an empty directory on the exercise server. It does not overwrite existing files.

```python
from pathlib import Path

for name in ("part-a.bin", "part-b.bin"):
    with Path(name).open("xb") as out:
        out.write(bytes(range(256)) * 31)
```

Replace `/srv/dfq/` with the directory where you created the files. Both statements return the same result.

```sql
SELECT COUNT(*), SUM(_LENGTH), SUM(_LAST)
FROM READ('/srv/dfq/part-a.bin', '/srv/dfq/part-b.bin');

SELECT COUNT(*), SUM(_LENGTH), SUM(_LAST)
FROM READ('sources=file:///srv/dfq/part-a.bin,file:///srv/dfq/part-b.bin',
          'mode=raw');
```

| Chunks | Total bytes | Total final chunks across files |
|---:|---:|---:|
| 2 | 15,872 | 2 |

Each file is 256 × 31 = 7,936 bytes and returns one chunk in this example. Larger files or a smaller `raw.chunk_bytes`
can split one file across multiple rows. Each file has a final chunk, so `SUM(_LAST)` counts the
two ends. `_OFFSET` restarts at 0 in each file. To concatenate bytes, group by `_SOURCE` and join
the chunks in `_OFFSET` order within each file.

## Use references to retrieve large metadata {#use-references-to-retrieve-large-metadata}

For large values, check _REFS and the inspect views references, ref_operations and ref_arguments.
Use the supplied arguments or SQL to retrieve the value. Never construct tokens yourself or reuse
them for other files or users. A read-context address is tied to the server, database and source
and cannot be used as a download URL. Reading a reference may require source revision and mapping
checks. SYS-only restrictions still apply.

Native NULL, an actual empty value, MISSING and REFERENCE have distinct meanings. Check DATA, value
nodes and type metadata together. Canonical JSON does not preserve the file’s original quoting,
whitespace, array padding or numeric bit patterns. Use a supported raw representation when exact
bytes matter.
