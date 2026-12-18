from contextlib import closing
from getpass import getpass
import os
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MB_HOST", "127.0.0.1"),
    port=int(os.getenv("MB_PORT", "5656")),
    user=os.getenv("MB_USER", "SYS"),
    password=getpass("Machbase password: "),
)) as con:
    with closing(con.cursor(dictionary=False)) as cur:
        cur.execute("""
            SELECT name, COUNT(*), MIN(value), MAX(value)
            FROM V2_TEMPS
            GROUP BY name ORDER BY name
        """)
        for name, count, low, high in cur.fetchall():
            print(name, count, low, high)
