"""Verify the eight DOC_SENSOR exports and three conversions.

Run python verify_arrays.py /srv/export after SQL scripts 10, 11 and 12.
The NumPy field names below apply to this example (second column, upper bound 3).
"""
import csv
import json
import sys
from pathlib import Path

import h5py
import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq

EXPECTED = [(1, [1, None, 3]), (2, []), (3, None), (4, [1, 2])]


def unpack(values, mask):
    bits = np.unpackbits(mask, bitorder="little")
    return [x if valid else None for x, valid in zip(values.tolist(), bits, strict=False)]


def hdf5_rows(path):
    with h5py.File(path, "r") as f:
        a = f["a"]
        assert a.shape == (4,) and h5py.check_dtype(vlen=a.dtype) == np.dtype("f8")
        assert int(a.attrs["machbase.cardinality"]) == 3
        mask_path = a.attrs["machbase.validity"]
        for i, values in enumerate(a):
            if mask_path == b"all":
                row = values.tolist()
            else:
                mask = f[mask_path][i]
                row = unpack(values, mask[1:]) if mask[0] else None
            yield int(f["id"][i]), row


def numpy_rows(path):
    prefix = "__machbase_arrays0_v1_1_3"
    if path.suffix == ".npy":
        data = np.load(path, allow_pickle=False)
        assert data["a"].dtype == np.dtype("f8")
        for row in data:
            n = row[prefix]
            values = None if n == -1 else unpack(row["a"][:n], row["__machbase_arrays0_bits_1"])
            yield int(row["id"]), values
        return
    with np.load(path, allow_pickle=False) as data:
        meta = json.loads(data[prefix + "_schema"].tobytes())
        assert meta["version"] == 1 and meta["type"].endswith("[3]")
        values = data[data.files[meta["values_index"]]]
        offsets = data[prefix + "_offsets"]
        assert values.dtype == np.dtype("f8") and offsets.tolist() == [0, 3, 3, 3, 5]
        bits = np.unpackbits(data[prefix + "_validity"], bitorder="little")
        for i, key in enumerate(data["id"]):
            lo, hi = map(int, offsets[i:i + 2])
            row = None
            if bits[i + lo]:
                row = [float(values[j]) if bits[i + j + 1] else None for j in range(lo, hi)]
            yield int(key), row


def rows(path):
    ext = path.suffix
    if ext == ".h5":
        return list(hdf5_rows(path))
    if ext in (".npy", ".npz"):
        return list(numpy_rows(path))
    if ext == ".parquet":
        table = pq.read_table(path)
        field = table.schema.field("a")
        assert field.type.value_type == pa.float64()
        assert field.metadata[b"machbase.cardinality"] == b"3"
        return [(r["id"], r["a"]) for r in table.to_pylist()]
    with path.open(encoding="utf-8", newline="") as f:
        if ext in (".csv", ".tsv"):
            reader = csv.DictReader(f, delimiter="," if ext == ".csv" else "\t")
            return [(int(r["id"]), None if r["a"] == "NULL" else json.loads(r["a"]))
                    for r in reader]
        source = json.load(f) if ext == ".json" else map(json.loads, f)
        return [(r["id"], r["a"]) for r in source]


if __name__ == "__main__":
    if not __debug__:
        sys.exit("Run without python -O to enable checks.")
    directory = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
    files = ["sensor." + ext for ext in "csv tsv json jsonl parquet h5 npy npz".split()]
    for name in files + ["from_csv.parquet", "from_hdf5.npz", "from_parquet.csv"]:
        result = rows(directory / name)
        assert result == EXPECTED, (name, result)
        print("OK", name)
