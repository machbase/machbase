"""Compare DB bytes with the original local samples. Requires only READ access."""
import hashlib
import struct
from pathlib import Path

import h5py
import numpy as np
import pyarrow.parquet as pq
from mcap.reader import make_reader
from machbaseAPI.constants import CMD_BINARY_TYPE

from extract_images import arguments, connection, literal

HERE = Path(__file__).resolve().parent
SAMPLES = HERE / "samples"


def verify(cur, root, images):
    def read(name, fields, options, suffix=""):
        args = [root.rstrip("/") + "/" + name] + options
        sql = f"SELECT {fields} FROM READ(" + ", ".join(map(literal, args)) + ") " + suffix
        cur.execute(sql)
        if any(c.machbase_type != CMD_BINARY_TYPE for c in cur.column_metadata):
            raise TypeError(sql)
        return [tuple(row) for row in cur.fetchall()]

    def check(key, actual, expected):
        if actual != expected:
            raise ValueError(f"{key}: unexpected bytes or row order")
        print("OK", key, len(actual), "rows")

    with (HERE / "frame.mcap").open("rb") as stream:
        expected = []
        for _, _, msg in make_reader(stream).iter_messages(topics=["/frame"]):
            n = struct.unpack_from("<I", msg.data, 4)[0]
            expected.append((msg.data[8:8 + n],))
    if [len(r[0]) for r in expected] != [4] + [4000] * 200:
        raise ValueError("Unexpected frame.mcap fixture")
    for typ in ("BINARY", "VARBINARY"):
        values = read("frame.mcap", "d", ["format=mcap", "topic=/frame",
                                           "project.d=data", "type.d=" + typ])
        check(typ, values, expected)
        print(hashlib.sha256(b"".join(row[0] for row in values)).hexdigest())

    originals = [(SAMPLES / n).read_bytes() for n in ("front.jpg", "rear.png")]
    for typ in ("BINARY", "VARBINARY"):
        result = read("robot.mcap", "DATA", ["format=mcap", "target=attachments",
                                               "type.DATA=" + typ], "ORDER BY LOG_TIME")
        check("attachments " + typ, result, [(v,) for v in originals])
        result = read("robot.mcap", "image", ["format=mcap", "topic=/camera/image/compressed",
                                                "project.image=data", "type.image=" + typ])
        check("topic " + typ, result, [(v,) for v in originals])
    if images:
        for name, index in [("attachment-0001.jpg", 0), ("topic-0001.jpg", 0), ("topic-0002.png", 1)]:
            check(name, [(images / name).read_bytes()], [originals[index]])

    for fmt in ("csv", "tsv"):
        sep = b"," if fmt == "csv" else b"\t"
        fields = (SAMPLES / ("tokens." + fmt)).read_bytes().splitlines()[1].split(sep)
        rows = read("samples/tokens." + fmt, "id, s",
                    ["format=" + fmt, "header=true", "type.id=BINARY", "type.s=VARBINARY"])
        check(fmt, rows, [tuple(fields)])
    for fmt in ("json", "jsonl"):
        rows = read("samples/tokens." + fmt, "n, s, v",
                    ["format=" + fmt, "type.n=BINARY", "type.s=BINARY", "type.v=BINARY"])
        check(fmt, rows, [(b"1.20e+3", b'""', b"[1, 2]"), (None, None, b"[]")])
    with np.load(SAMPLES / "sensor.npz", allow_pickle=False) as archive:
        for fmt, arr in [("npy", np.load(SAMPLES / "sensor.npy", allow_pickle=False)),
                         ("npz", archive["data"])]:
            rows = read("samples/sensor." + fmt, "id, v",
                        ["format=" + fmt, "type.id=BINARY", "type.v=VARBINARY"])
            check(fmt, rows, [(arr["id"].tobytes(), arr["v"].tobytes())])
    with h5py.File(SAMPLES / "sensor.h5", "r") as h:
        for name in ("num", "fixed"):
            rows = read("samples/sensor.h5", "value",
                        ["format=hdf5", "dataset=/" + name, "type.VALUE=BINARY"])
            check("hdf5 " + name, rows, [(h[name][:].tobytes(),)])
    value = pq.read_table(SAMPLES / "sensor.parquet")["id"][0].as_py()
    check("parquet", read("samples/sensor.parquet", "id", ["format=parquet", "type.id=BINARY"]),
          [(struct.pack("<i", value),)])
    episode = sorted((SAMPLES / "lerobot/v21/data").glob("*/*.parquet"))[0]
    indices = pq.read_table(episode)["frame_index"].to_pylist()[:2]
    check("lerobot", read("samples/lerobot/v21", "frame_index",
                           ["format=lerobot", "type.frame_index=BINARY"], "LIMIT 2"),
          [(struct.pack("<q", i),) for i in indices])


if __name__ == "__main__":
    parser = arguments(__doc__)
    parser.add_argument("--images", type=Path, help="Directory created by both extraction commands")
    args = parser.parse_args()
    conn = connection(args)
    try:
        verify(conn.cursor(dictionary=False), args.root, args.images)
    finally:
        conn.close()
