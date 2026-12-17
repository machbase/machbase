---
type: docs
title: '12.5 Extracting Structured Values and Raw Text'
weight: 50
toc: true
aliases:
  - /dbms-9.0/dfq/extract/
---

{{< dbms_since "v9.0.0" >}}

Composing the output columns and preserving the original structure and bytes are separate tasks.

| Selection method | Result |
|---|---|
| columns=native | Ordinary columns in SQL types |
| columns=envelope | Structure and references such as _ROW, DATA, _META, and _REFS |
| project.key=id | Selects the original id as key and composes the body output |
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

project and column use paths into the original logical row. A column is never read as referencing
another project alias. The types of metadata columns are fixed, so CAST in the outer SELECT to
change them. Check whether the reader supports meta.source, meta.row, meta.csv.start_line, and
MCAP's log and publish times.

## Read the same message four ways {#binary-or-raw}

The first message in [the lab](../#binary-lab) file `frame.mcap` has one `uint8[] data` field.
Choose a numeric array for calculations or BINARY to save the bytes.

| Purpose | Option | First row |
|---|---|---|
| Inspect values | Omit type | TEXT `[255,216,255,224]` |
| Compute on elements | `type.d=DOUBLE[16]` | 4 elements |
| Save the field | `type.d=BINARY` or `VARBINARY` | `FFD8FFE0` (4 bytes) |
| Inspect serialization | `mode=raw`, `raw.representation=message_bytes` | 12 bytes |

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

In `00010000 04000000 FFD8FFE0` the first four bytes form the CDR header, the next four encode the
element count and the last four are `data`. Use `stored` chunks below for the complete file.

## Choosing a Raw Representation

| Representation | Bytes returned |
|---|---|
| stored | The original bytes of the stored file, before external decompression |
| canonical_json | The canonical JSON UTF-8 of the selected logical value |
| utf8_text | The decoded UTF-8 of a supported string |
| numpy_bytes | The source array representation of a supported NumPy selection |
| hdf5_bytes | The bytes of a supported HDF5 selection |
| message_bytes | The serialized payload of a selected MCAP message |
| payload_bytes | The raw data of an MCAP schema, attachment, and the like |

A representation does not apply to every target and field. Check the per-format capabilities and
examples.

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.csv','mode=raw','raw.chunk_bytes=16')
ORDER BY _OFFSET;
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.mcap','target=messages','row=0','mode=raw',
 'raw.representation=message_bytes','raw.chunk_bytes=16') ORDER BY _OFFSET;
```

_CONTENT is BINARY; distinguish the hex shown on screen from the original bytes. Partition by
source, target, snapshot, mapping, and _META.identity.parent_key, then assemble in _OFFSET order.
Do not mix chunks from different parents. _OFFSET is a position within the returned byte stream;
do not assume it equals a physical offset in the source file. Even if the chunk boundaries change,
the roles of the parent key and the chunk position remain distinct.

## References and Re-Querying Large Metadata

Check a large value's _REFS and inspect's references, ref_operations, and ref_arguments, and use the
re-query arguments or SQL they provide. Do not construct a token yourself or reuse one across files
or users. A read-context address is not a download URL and is bound to the server, the DB, and the
source.
Re-querying a reference may apply source revision and mapping checks, and the SYS-only boundary
still holds.

In native, NULL, a genuinely empty value, MISSING, and REFERENCE mean different things. Check DATA
together with the value nodes and the type metadata. A value converted to canonical JSON is not the
same as the file's original quoting, whitespace, array padding, or numeric bit representation, so use
a supported raw representation when you need byte preservation.
