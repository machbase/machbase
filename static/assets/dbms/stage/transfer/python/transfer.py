import os
import sys
from contextlib import closing
from io import BytesIO
from pathlib import Path

import machbaseAPI

host, port, user, password = (os.environ[k] for k in
    ("MACH_HOST", "MACH_PORT", "MACH_USER", "MACHBASE_PASSWORD"))
legacy = sys.argv[1:] == ["legacy"]
if legacy:
    conn = machbaseAPI.machbase()
    if not conn.open(host, user, password, int(port)):
        raise ConnectionError("Cannot connect")
else:
    conn = machbaseAPI.connect(host=host, port=int(port), user=user, password=password)

with closing(conn):
    if legacy:
        put, get = conn.putFile, conn.getFile
        upload, download = conn.putStream, conn.getStream
    else:
        put, get = conn.put_file, conn.get_file
        upload, download = conn.put_stream, conn.get_stream
    name = "legacy" if legacy else "python"
    target = f"@~/{name}.csv"
    copy = f"{name}-copy.csv"
    sent = put("sensor.csv", target)
    received = get(target, copy)
    if sent != received or Path(copy).read_bytes() != Path("sensor.csv").read_bytes():
        raise ValueError("File mismatch")
    data = b"abc\x00def"
    with BytesIO(data) as src, BytesIO() as dst:
        n = upload(src, f"@~/{name}.bin")
        m = download(f"@~/{name}.bin", dst)
        if n != len(data) or m != n or dst.getvalue() != data:
            raise ValueError("Stream mismatch")
    print("OK", sent, n)
