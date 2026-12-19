---
type: dbms
title: ROLLUP の作成・変更・削除
weight: 30
toc: true
description: 既存の TAG に集計を追加する方法と WITH ROLLUP で自動作成する方法を比べ、名前の重複と上位の依存関係を確認します。
nextstep: tables/rollup/query-syntax-rollup
aliases:
  - /dbms/tag-rollup-usage/create-delete-rollup/
  - /dbms-9.0/tag-rollup-usage/create-delete-rollup/
---

{{< dbms_since >}}

既存のセンサーテーブルに必要な集計だけを追加するか、新しい TAG を作成するときに既定の階層も用意するかを選びます。後で過去の値を補正する必要があるなら、作成前に[再構築の対応範囲](/ja/dbms/tables/rollup/rollup-rebuild/)を確認します。

| 操作 | 使用する構文 |
|---|---|
| 既存の TAG で数値列を 1 つ集計 | `CREATE ROLLUP … ON` と対象列を指定 |
| 秒ごとの集計を分ごとに統合 | `CREATE ROLLUP … FROM` と下位集計名を指定 |
| TAG の作成時に既定の階層も用意 | [WITH ROLLUP](#rollup-auto) と `SUMMARIZED` を指定 |
| 同名の集計の間隔を変更 | [依存オブジェクト](#rollup-drop)を確認し、新しい定義に切り替え |

<a id="create-delete-rollup"></a>

## 作成構文 {#creation-syntax}

```text
CREATE ROLLUP [IF NOT EXISTS] name
  ON source_tag [(column_or_json_path)]
  INTERVAL n (SEC|MIN|HOUR)
  [WAKEUP INTERVAL m (SEC|MIN|HOUR)]
  [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
  [WHERE predicate];

CREATE ROLLUP [IF NOT EXISTS] name
  FROM source_rollup
  INTERVAL n (SEC|MIN|HOUR)
  [WAKEUP INTERVAL m (SEC|MIN|HOUR)]
  [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
  [WHERE predicate];
```

EXTENSION の ORDER BY は 8.5 系では 8.5.13 から、8.7 系では 8.7.3 から対応しています。最初のキーは元の BASETIME です。
FROM 階層でキーを省略すると下位の定義を継承し、明示する場合は下位の定義と一致する必要があります。WITH ROLLUP による自動作成に ORDER BY は付けられません。
キーとエディションの制約は[並べ替え付き FIRST/LAST](/ja/dbms/tables/rollup/extension-rollup/#composite-first-last)を確認してください。

EXTENSION の後に別の拡張名は指定しません。CREATE の単位は SEC/MIN/HOUR であり、クエリ関数の DAY/MONTH などとは区別します。
間隔は正数で、現在の検証上限は 365 日に相当する間隔です。ソース・階層・集計モードの条件も満たす必要があります。

| 対象 | 条件 |
|---|---|
| 通常の数値列 | 対応する数値型を指定。SUMMARIZED は任意 |
| JSON パス | 対象の JSON 列と有効なパスを指定 |
| JSON ドキュメント全体 | JSON SUMMARIZED 列が必要 |
| WITH ROLLUP による自動作成 | 3 列目に SUMMARIZED が必要 |
| METADATA、距離軸の TAG、TAG 以外のテーブル | 通常の ROLLUP の対象外 |

<a id="creation-duplicate-name-checks-and-queries-ref"></a>

## 作成・重複確認・検索の実習 {#creation-duplicate-name-checks-and-queries}

```sql
CREATE TAG TABLE ch6_create (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP IF NOT EXISTS ch6_create_ru ON ch6_create(value) INTERVAL 1 MIN;
CREATE ROLLUP IF NOT EXISTS ch6_create_ru ON ch6_create(value) INTERVAL 1 MIN;
INSERT INTO ch6_create VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_create VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_create VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_create VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_create);
ALTER ROLLUP ch6_create_ru FORCE;
SELECT DISTINCT ROLLUP_NAME, COLUMN_NAME, INTERVAL_TIME, WAKEUP_INTERVAL
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CREATE_RU';
SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_create WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

同じ名前で再作成しても既存の定義を維持します。IF NOT EXISTS には定義を変更したり同一性を確認したりする機能はありません。不正な SQL やソースの検証をすべて省略するわけでもありません。
2 つの間隔列はともに 60000 ms、平均は 00:00 が 15、00:01 が 30 です。

次はエラーを確認するための文です。`IF NOT EXISTS` なしで先ほどの `ch6_create_ru` と同じ名前を使うため、`ERR-02024` が発生します。正常な実習ではスキップしてください。

```sql
CREATE ROLLUP ch6_create_ru ON ch6_create(value) INTERVAL 1 MIN;
```

<a id="rollup-auto"></a>

## WITH ROLLUP による自動作成 {#automatic-creation-using-with-rollup}

次は別のテーブルです。SEC から MIN・HOUR までの基本階層を自動作成します。

```sql
CREATE TAG TABLE ch6_auto (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
) WITH ROLLUP (SEC);
SELECT DISTINCT ROLLUP_NAME, ROOT_TABLE, INTERVAL_TIME, EXT_TYPE
  FROM V$ROLLUP WHERE ROOT_TABLE = 'CH6_AUTO'
 ORDER BY INTERVAL_TIME;
```

INTERVAL_TIME が 1000、60000、3600000 の 3 行が返ります。

EXTENSION の自動作成は`WITH ROLLUP (SEC) EXTENSION`形式です。実際の作成名は V$ROLLUP で確認し、名前の競合が自動的に解消されるとは考えないでください。

引数によって作成される階層が変わります。`(SEC)` は SEC、MIN、HOUR の 3 階層、`(MIN)` は MIN と HOUR の 2 階層、`(HOUR)` は HOUR だけを作成します。
省略時は `(SEC)` と同じです。最初の階層だけが元の TAG を読み込み、その後は直前の ROLLUP をソースとする階層でつながります。引数は SEC、MIN、HOUR に限られます。
クエリ関数が受け付ける DAY などの単位を指定するとここではエラーになります。

<a id="rollup-drop"></a>

## 削除と定義変更 {#deleting-and-changing-definitions}

他の ROLLUP が参照するソースは、上位の依存オブジェクトから削除します。Custom の出力先 TAG は、ジョブを削除するまで DROP できません。
定義を変更する場合は、読み取り側アプリケーションと再集計時間を考慮し、新しいオブジェクトへ切り替えるか、既存の定義を削除して再作成します。

```sql
DROP ROLLUP ch6_create_ru;
DROP TABLE ch6_create;
DROP TABLE ch6_auto CASCADE;
```

最後の CASCADE は、この実習で自動作成した ROLLUP も削除します。通常の運用での削除方法のデフォルトにはしないでください。Custom ソースの CASCADE が関連ジョブを削除しても、ユーザーの出力先 TAG まで自動削除するという意味ではありません。

条件付き・拡張・JSON・Custom の実習は各節で独立して提供します。完全な構文は[SQL リファレンス](/ja/dbms/sql/syntax/rollup-syntax/)を参照してください。
