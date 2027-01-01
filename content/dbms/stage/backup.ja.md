---
type: dbms
title: "ファイルの搬入・搬出とバックアップ"
weight: 80
toc: true
description: "サーバーのセンサー CSV を取り込み、別のステージに複製して確認します。"
nextstep: stage/sdk
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` は [machsql の PUT・GET](/ja/dbms/reference/command-line-tools/machsql/#transfer-paths) では**クライアント**、[ALTER STAGE … COPY FILE](/ja/dbms/stage/file-actions/#paths) では **DB サーバー**のパスです。

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/)

センサーファイルを保管し、分析用のコピーを準備します。手順 1～3 を終えると、09 章で同じファイルからレポートを作成できます。

## 1. サーバーのフォルダーを準備する {#prepare}

SYS と既存の B を使います。インスタンスに SYS 所有の DATA、LAB_BACKUP、REPORTS がないことを確認します。DB を切り替えても名前の競合は解消しません。[part-01.csv](/assets/dbms/stage/part-01.csv) をダウンロードします。

DB サーバーで新しいパスを使います。サーバープロセスに import の読み取りと、ほかの 4 フォルダーの読み書きを許可します。

```bash
mkdir -p /data/lab/{import,input,backup,export,reports}
cp -n part-01.csv /data/lab/import/
```

## 2. SYS で場所を登録し権限を付与する {#register}

> **削除に注意**　`WRITE` だけでもパスが分かればファイルを削除できます。ファイルの変更は `ROLLBACK` で元に戻せません。

[06-register.sql](/assets/dbms/stage/06-register.sql)

```sql
CREATE STAGE DATA LOCATION '/data/lab/input' READ WRITE;
CREATE STAGE LAB_BACKUP LOCATION '/data/lab/backup' READ WRITE;
CREATE STAGE REPORTS LOCATION '/data/lab/reports' READ WRITE;
GRANT READ, WRITE ON STAGE DATA TO B;
GRANT READ, WRITE ON STAGE LAB_BACKUP TO B;
GRANT READ, WRITE ON STAGE REPORTS TO B;
GRANT READ ON DIRECTORY '/data/lab/import' TO B;
GRANT COPY ON DIRECTORY '/data/lab/export' TO B;
```

| ステージ | サーバーパス | 用途 |
|---|---|---|
| `@SYS.DATA` | `/data/lab/input` | 分析する作業ファイル |
| `@SYS.LAB_BACKUP` | `/data/lab/backup` | 元の内容を保持するコピー |
| `@SYS.REPORTS` | `/data/lab/reports` | センサー別の平均レポート |

import と export は `file://` で直接アクセスするため DIRECTORY 権限を別途付与します。実習では同一サーバー内でコピーします。サーバー障害に備えるには LAB_BACKUP を独立した保存先に登録してください。

## 3. B で取り込みとバックアップを行う {#backup}

B で再接続します。3 つのステージで両方の値が 1 であることを確認し、1 文ずつ実行します。変更ごとに `SUCCESS` を確認してください。

[07-backup.sql](/assets/dbms/stage/07-backup.sql)

```sql
SELECT OWNER_NAME, NAME, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES WHERE OWNER_NAME = 'SYS' ORDER BY NAME;
ALTER STAGE SYS.DATA ADD DIRECTORY '2026';
ALTER STAGE SYS.DATA COPY FILE 'file:///data/lab/import/part-01.csv' TO '2026/a.csv';
ALTER STAGE SYS.DATA RENAME FILE '2026/a.csv' TO '2026/sensor.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.DATA/2026/';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'file:///data/lab/export/sensor.csv';
ALTER STAGE SYS.DATA COPY DIRECTORY '2026' TO '@SYS.LAB_BACKUP/2026';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.LAB_BACKUP/2026/';
```

ディレクトリのコピーでは次の 1 行が返ります。

| OPERATION | SOURCE | TARGET | STATUS | MESSAGE |
|---|---|---|---|---|
| COPY DIRECTORY | `@SYS.DATA/2026` | `@SYS.LAB_BACKUP/2026` | SUCCESS | NULL |

古い `machsql` では `Altered successfully.` だけが表示される場合があります。サーバーと同じバージョンの `machsql` で結果を確認します。再試行する前に両方の一覧を比較してください。

両方の一覧で `2026/sensor.csv` のサイズが一致します。サーバーで元ファイルと 3 つのコピーを比較します。一致すると何も表示されません。

```bash
cd /data/lab && cmp import/part-01.csv input/2026/sensor.csv &&
  cmp import/part-01.csv backup/2026/sensor.csv &&
  cmp import/part-01.csv export/sensor.csv
```

ここで[ファイルの移動](/ja/dbms/stage/file-actions/)と[フォルダーの複製](/ja/dbms/stage/directory-actions/)も試せます。いずれも `2026/sensor.csv` を保持します。

**次の手順**　[09 章でセンサー別の平均を Parquet に保存](/ja/dbms/files/stage-analysis/)してから戻ります。既存の宛先は上書きできないため、最初から再実行しないでください。

## 4. 実習後に作業フォルダーだけを削除する {#cleanup}

バックアップとレポートを確認し、読み取りを終了します。B で 1 文ずつ実行し、エラー時は直ちに中止します。LAB_BACKUP と REPORTS は残ります。

> **削除に注意**　以下の SQL は実際の作業ファイルを削除します。ROLLBACK で復元できません。

[09-cleanup.sql](/assets/dbms/stage/09-cleanup.sql)

```sql
ALTER STAGE SYS.DATA RENAME DIRECTORY '2026' TO 'archive';
ALTER STAGE SYS.DATA DROP FILE 'archive/sensor.csv';
ALTER STAGE SYS.DATA DROP DIRECTORY 'archive' RESTRICT;
```

## 個人領域への搬入と搬出 {#personal}

`file://` は DB サーバーを指します。サーバーに `/data/import/sensor.csv` と空の `/data/export` を用意します。SYS は実習で追加した権限だけを最後に取り消します。

```sql
-- SYS
GRANT READ ON DIRECTORY '/data/import' TO USER1;
GRANT COPY ON DIRECTORY '/data/export' TO USER1;

-- USER1
ALTER STAGE @~ COPY FILE 'file:///data/import/sensor.csv' TO 'sensor.csv';
ALTER STAGE @~ COPY FILE 'sensor.csv' TO 'file:///data/export/sensor-copy.csv';

-- SYS
REVOKE READ ON DIRECTORY '/data/import' FROM USER1;
REVOKE COPY ON DIRECTORY '/data/export' FROM USER1;
```

サーバーで両ファイルを比較し、USER1 が `ALTER STAGE @~ DROP FILE 'sensor.csv';` で実習のコピーだけを削除します。
