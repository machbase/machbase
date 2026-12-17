"""Extract JPEG and PNG payloads from the MCAP binary lab, one row at a time."""
import argparse
from getpass import getpass
from hashlib import sha256
from pathlib import Path

from machbaseAPI.connector import connect


def arguments(description):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=5656)
    parser.add_argument("--user", default="SYS")
    parser.add_argument("--root", default="/srv/dfq/binary", help="Directory on the DB server")
    return parser


def connection(args):
    return connect(host=args.host, port=args.port, user=args.user,
                   password=getpass("Machbase password: "), query_timeout=90)


def literal(value):
    return "'" + value.replace("'", "''") + "'"


def extension(data):
    if data.startswith(bytes.fromhex("FFD8FF")):
        return ".jpg"
    if data.startswith(bytes.fromhex("89504E470D0A1A0A")):
        return ".png"
    raise ValueError("Expected a JPEG or PNG signature")


def extract(cur, args):
    file = literal(args.file or args.root.rstrip("/") + "/robot.mcap")
    if args.source == "attachment":
        sql = (f"SELECT DATA, SIZE FROM READ({file}, 'format=mcap', "
               "'target=attachments', 'type.DATA=BINARY') "
               f"WHERE NAME = {literal(args.name)}")
        if args.log_time is not None:
            sql += f" AND LOG_TIME = {args.log_time}"
        sql += " ORDER BY LOG_TIME"
    else:
        sql = (f"SELECT image FROM READ({file}, 'format=mcap', "
               f"{literal('topic=' + args.topic)}, 'project.image=data', 'type.image=BINARY')")
    if args.limit > 0:
        sql += f" LIMIT {args.limit}"
    cur.execute(sql)
    args.out.mkdir(parents=True, exist_ok=True)
    index = 0
    while True:
        row = cur.fetchone()
        if row is None:
            break
        index += 1
        data = row[0]
        if data is None:
            raise ValueError(f"NULL payload in row {index}")
        if not data:
            raise ValueError(f"Empty payload in row {index}")
        if args.source == "attachment" and len(data) != row[1]:
            raise ValueError("Attachment size mismatch")
        path = args.out / f"{args.source}-{index:04d}{extension(data)}"
        with path.open("xb") as stream:
            stream.write(data)
        print(path, len(data), sha256(data).hexdigest())
    if not index:
        raise ValueError("No matching images")


if __name__ == "__main__":
    parser = arguments(__doc__)
    parser.add_argument("source", choices=["attachment", "topic"])
    parser.add_argument("--file", help="Absolute MCAP path on the DB server")
    parser.add_argument("--name", default="front.jpg")
    parser.add_argument("--log-time", type=int, help="Attachment timestamp in nanoseconds")
    parser.add_argument("--topic", default="/camera/image/compressed")
    parser.add_argument("--limit", type=int, default=1, help="0 reads every matching row")
    parser.add_argument("--out", type=Path, default=Path("images"))
    opts = parser.parse_args()
    if opts.limit < 0:
        parser.error("--limit must be non-negative")
    conn = connection(opts)
    try:
        extract(conn.cursor(dictionary=False, stream=True), opts)
    finally:
        conn.close()
