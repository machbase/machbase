"""Build translated DBMS practice bundles without changing the shared Korean files."""
from __future__ import annotations

import argparse
import hashlib
import io
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[2] / "static/assets"
SOURCE = ROOT / "dbms-9.0"
LOCAL = ROOT / "dbms"
TASKS = {
    "en": ["pick red block", "place blue block"],
    "ja": ["赤いブロックを取る", "青いブロックを置く"],
}
OLD = ["pick red block", "place blue block 한글"]


def replace_values(value, locale):
    if isinstance(value, list):
        return [replace_values(item, locale) for item in value]
    if isinstance(value, dict):
        return {k: replace_values(v, locale) for k, v in value.items()}
    if isinstance(value, str) and value in OLD:
        return TASKS[locale][OLD.index(value)]
    return value


def translate_robot(locale, name, raw):
    if name.endswith(("tasks.jsonl", "episodes.jsonl")):
        text = raw.decode("utf-8")
        for k, translated in zip(OLD, TASKS[locale]):
            text = text.replace(k, translated)
        return text.encode("utf-8")
    if name.endswith(".parquet") and "/meta/" in name:
        import pyarrow as pa
        import pyarrow.parquet as pq
        table = pq.read_table(io.BytesIO(raw))
        changed = replace_values(table.to_pylist(), locale)
        if changed == table.to_pylist():
            return raw
        buf = io.BytesIO()
        pq.write_table(pa.Table.from_pylist(changed, schema=table.schema), buf,
                       compression="zstd", store_schema=False)
        return buf.getvalue()
    return raw


def samples(locale, source):
    base = LOCAL / locale / "9.0"
    directory = base / source.parent.relative_to(SOURCE)
    values = {}
    with zipfile.ZipFile(source) as z:
        for name in z.namelist():
            override = directory / name
            raw = z.read(name)
            if "lerobot/" in name:
                values[name] = translate_robot(locale, name, raw)
            elif override.is_file():
                values[name] = override.read_bytes()
            elif source.parent.name == "dfq" and name == "README.txt" and locale == "ja":
                values[name] = ("実習用のセンサー値。id は 1～5、v は id×10。"
                                "件数 5、SUM(id) = 15、SUM(v) = 150。\n").encode()
            else:
                values[name] = raw
        if "SHA256SUMS" in values:
            manifest = "".join(f"{hashlib.sha256(v).hexdigest()}  {k}\n"
                               for k, v in values.items() if k != "SHA256SUMS")
            values["SHA256SUMS"] = manifest.encode()
        if not any(v != z.read(k) for k, v in values.items()):
            return {}
    return values


def check_bundle(target, contents):
    if not target.exists():
        raise ValueError(f"missing sample file {target}")
    with zipfile.ZipFile(target) as actual:
        if set(actual.namelist()) != set(contents) or actual.testzip():
            raise ValueError(f"{target}: unexpected or corrupt entries")
        for name, expected in contents.items():
            raw = actual.read(name)
            if name.endswith(".parquet") and "/meta/" in name and "lerobot/" in name:
                # Encoders can emit different binary metadata for the same rows.
                import pyarrow.parquet as pq
                a, b = [pq.read_table(io.BytesIO(buf)) for buf in (raw, expected)]
                if not a.equals(b):
                    raise ValueError(f"wrong rows in {target}/{name}")
            elif name == "SHA256SUMS":
                entries = {s.split("  ", 1)[1]: s.split("  ", 1)[0]
                           for s in raw.decode().splitlines()}
                if set(entries) != set(contents) - {name}:
                    raise ValueError(f"{target}: incomplete manifest")
                for item, h in entries.items():
                    if hashlib.sha256(actual.read(item)).hexdigest() != h:
                        raise ValueError(f"checksum mismatch in {target}/{item}")
            elif raw != expected:
                raise ValueError(f"stale translation in {target}/{name}")


def stage_bundle(write=False):
    directory = LOCAL / 'stage/transfer'
    target = directory / 'stage-transfer-examples.zip'
    names = ['sensor.csv', '01-put-get.msql', '02-validate.sql', '02-load.sql',
             '03-convert.msql', '04-share.sql', '05-shared.msql', '06-cleanup.sql',
             'c/transfer.c', 'java/StageRoundTrip.java', 'python/transfer.py',
             'node/transfer.js', 'node/transfer.ts', 'dotnet/Stage.csproj',
             'dotnet/Program.cs', 'go/main.go', 'README.md']
    contents = {name: (directory / name).read_bytes() for name in names}
    if len(contents['sensor.csv']) != 38:
        raise ValueError('sensor.csv must be 38 bytes including the final LF')
    if write:
        with zipfile.ZipFile(target, 'w') as archive:
            for name, data in contents.items():
                archive.writestr(zipfile.ZipInfo(name), data, zipfile.ZIP_DEFLATED)
    check_bundle(target, contents)


def backup_bundle(write=False):
    directory = LOCAL / 'backup'
    target = directory / 'backup-lab.zip'
    files = [directory / 'README.md', *sorted(directory.glob('[0-9][0-9]-*.sql'))]
    contents = {file.name: file.read_bytes() for file in files}
    if write:
        with zipfile.ZipFile(target, 'w') as archive:
            for name, data in contents.items():
                archive.writestr(zipfile.ZipInfo(name), data, zipfile.ZIP_DEFLATED)
    check_bundle(target, contents)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="rebuild archives")
    parser.add_argument('--stage', action='store_true', help='only check the Stage transfer bundle')
    parser.add_argument('--backup', action='store_true', help='check the backup lab archive')
    options = parser.parse_args()
    if options.backup or not options.stage:
        backup_bundle(options.write)
    if options.backup and not options.stage:
        return
    stage_bundle(options.write)
    if options.stage:
        return
    for locale in ('kr', *TASKS):
        localized = LOCAL / locale / "9.0"
        count = 0
        for source in sorted(SOURCE.rglob("*.zip")):
            if locale == 'kr' and source != SOURCE / 'time-series-sql/samples.zip':
                continue
            # The GraphRAG demonstration has its own source and citation checks.
            if source.name == "graph-rag-example.zip":
                continue
            contents = samples(locale, source)
            if not contents:
                continue
            target = localized / source.relative_to(SOURCE)
            if options.write:
                target.parent.mkdir(parents=True, exist_ok=True)
                with zipfile.ZipFile(target, "w") as z:
                    for name, payload in contents.items():
                        z.writestr(zipfile.ZipInfo(name), payload, zipfile.ZIP_DEFLATED)
            check_bundle(target, contents)
            count += 1
        print(f"{locale}: {count} translated bundles")


if __name__ == "__main__":
    main()
