---
type: dbms
title: VALIDATE
weight: 233
toc: true
description: テーブルに書き込む前に、ファイルや SELECT 結果から読み取れない値と対象テーブルの制約違反を見つけます。
aliases:
  - /dbms/reference/sql/syntax/validate/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition で検証する**入力形式**を先に決めます。どちらの構文もテーブルには書き込まず、要約を 1 行返します。実行前に対象テーブルと入力元へのアクセス権限を確認してください。

| 入力 | 使用する文 | 列名で対応付ける場合 |
|---|---|---|
| ファイルの元データをそのまま使用 | [VALIDATE COPY](#rail-validate-copy) | 最後のファイルオプションの後に `BY NAME` |
| SELECT 結果、フィルター、列変換、結合、集計 | [VALIDATE INSERT](#rail-validate-select) | 対象テーブルの後、SELECT の前に `BY NAME` |

{{< sql_syntax name="validate-copy" >}}

`VALIDATE COPY` でも[共有ファイル](/ja/dbms/files/stage/quick-start/#load)の READ と取り込み先の INSERT 権限が必要です。検証では行を追加せず、実際の COPY で入力と権限を再確認します。

{{< sql_syntax name="validate-select" >}}

```text
VALIDATE COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]

VALIDATE INSERT INTO table_name [METADATA] [(column_list) | BY NAME]
SELECT ...
[ON ERROR STOP | ON ERROR IGNORE]
```

[対象への INSERT 権限と入力元の読み取り権限](/ja/dbms/operations/security/privileges/#load-permissions)が必要です。構文、列の対応付け、権限のエラーは実行前に失敗する場合があり、行ごとのエラーとしては収集されません。`INSERT ... VALUES` には適用されません。WHERE、JOIN、GROUP BY、LIMIT を適用した後の SELECT 出力だけを対象に検査します。検証ではキーを予約しないため、ファイルや対象が変われば実際の取り込み結果も変わることがあります。

## エラー処理を選ぶ {#policy}

例えば CSV の `bad` を LONG として読めない場合は読み取りエラー、入力 ID が対象に存在する場合は取り込み先のエラーです。両方の段階で方針をそれぞれ選びます。表の「—」はオプションの省略を表します。

{{< dbms-lab "validate" "センサーファイルのエラー行を修正して再度取り込む" >}}

[ファイル検証から拒否行の再処理までの実習](/ja/dbms/ingestion/validate-load/)

| 実行 | READ | ON ERROR | 動作 |
|---|---|---|---|
| VALIDATE | — | — | 両方のエラーを収集し、保存は 0 件 |
| VALIDATE | `on_error=error` | STOP | 最初のエラーで中断 |
| LOAD | — | — | 最初のエラーで中断 |
| LOAD | `on_error=skip` | — | 読み取りエラーだけをスキップ。新しい診断なし |
| LOAD | — | IGNORE | 対象エラーを収集し、読み取りエラーで中断 |
| LOAD | `on_error=skip` | IGNORE | 両方を収集し、正常行を保存 |

LOAD は `VALIDATE` を省略して実際にデータを取り込むことを表します。`ON ERROR STOP` は格納先のエラーに適用されます。引用符の誤りでレコード境界が不明な場合、ファイルアクセスや SELECT 式の評価に失敗した場合、メモリ不足やキャンセルが発生した場合は、文が中断されることがあります。他の形式はそれぞれの READ の規則に従います。

## 列の順序または名前で対応付ける {#mapping}

温度と湿度がどちらも DOUBLE なら、逆順でも型検査を通る場合があります。温度が先の対象に湿度 65、温度 23 の順で渡すと温度は 65 になります。`BY NAME` では 23 になります。

[修正済み CSV](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv)を `/srv/dfq/` に置きます。空の実習スキーマでは次の 3 つの検証のいずれも 2 件が通ります。[実習用 SQL](/assets/dbms-9.0/dfq/validation/mapping.sql)には後述のトランザクションとプレビューの例も含まれています。

```sql
CREATE TRANSACTION TABLE ZZ_MAP (ID LONG PRIMARY KEY, LABEL VARCHAR(4));

VALIDATE COPY ZZ_MAP(LABEL, ID)
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true');

VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true') BY NAME;

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT * FROM READ('/srv/dfq/sensors-fixed.csv', 'format=csv', 'header=true');
```

- 既定は位置順です。対象列リストと `BY NAME` は併用できません。省略した列には INSERT の既定値、NULL、自動採番の規則が適用されます。
- ヘッダーがない場合や計算式には `AS` で別名を付けます。自動生成名、重複名、対象にない名前による対応付けの失敗は IGNORE で回避できません。

```sql
CREATE TRANSACTION TABLE ZZ_SOURCE (
    SEQ INTEGER PRIMARY KEY,
    DEVICE_NO LONG,
    NOTE VARCHAR(16)
);

INSERT INTO ZZ_SOURCE VALUES (1, 10, 'ok');
INSERT INTO ZZ_SOURCE VALUES (2, 10, 'new');
INSERT INTO ZZ_SOURCE VALUES (3, 11, 'longer');

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE
ORDER BY SEQ;

SELECT SELECT_ROW, COLUMN_NAME, REASON,
       DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

1 行目は正常で、2 行目は ID 重複、3 行目は LABEL の長さ超過です。1 行につき最初に見つかったエラーだけを記録するため、修正後に再検証します。

## 対象別の検査範囲 {#targets}

- TRANSACTION は主キー、複合 UNIQUE、JSON パスの一意性を検査します。省略した自動採番値は予測しません。
- LOOKUP、VOLATILE は既存キーと入力内の重複を検査します。IGNORE は既存値を上書きしません。
- LOG は型、長さ、保存可能な値を検査します。再投入前に重複を確認します。
- TAG は同名の複数の測定を許可します。上下限と新規タグ条件を検査し、タグは登録しません。`METADATA` では名前の重複と上下限を検査します。

## 反映状態を確認する {#apply}

検証が終わると、次の 14 列を 1 行で返します。

```text
EXECUTION_ID, EXECUTION_MODE, OPERATION, TARGET_TABLE, STATUS, APPLY_STATUS,
SELECT_ROWS, VALID_ROWS, READ_REJECTED, TARGET_REJECTED, REJECTED_ROWS,
INSERTED_ROWS, STORED_ERRORS, OMITTED_ERRORS
```

`SELECT_ROWS` は読み取りに成功して対象に渡された出力行数です。`REJECTED_ROWS` は読み取り時と入力先で拒否された行数の合計です。`VALID_ROWS` が正でも、`VALIDATE` では `INSERTED_ROWS` は 0 です。

実際の取り込みでは挿入件数を確認し、`ON ERROR IGNORE` を使ったときは同じ接続で[診断ビュー](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors)を確認します。

| STATUS | 処理結果 |
|---|---|
| VALID / INVALID | 検証完了、拒否なし / あり。0 件でも VALID の場合あり |
| SUCCESS / PARTIAL_SUCCESS / ALL_REJECTED | 全件成功 / 一部成功 / 全件拒否 |
| FAILED | 中断。SQL エラーと FATAL_MESSAGE を確認 |

| APPLY_STATUS | 保存状態 |
|---|---|
| NOT_APPLIED | 検証のみ |
| COMMITTED / PENDING_COMMIT / ROLLED_BACK | 確定 / 明示的トランザクションで確定待ち / 取り消し |
| APPLIED / PARTIAL / UNKNOWN | 正常行反映 / 中断前に一部反映 / 対象を要確認 |

### 検証後に実際の取り込みと取り消しを比較する {#compare-loading-and-rolling-back-after-validation}

上の例の空の ZZ_MAP とデータを入れた ZZ_SOURCE を使います。ここからは `VALIDATE` を省くため実際の変更が発生します。実習用の同じ接続で 1 文ずつ実行し、最後にロールバックします。結果は確定待ち 1 件、拒否 2 件で、取り消し後の ZZ_MAP は 0 行です。

```sql
BEGIN;

INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE
ORDER BY SEQ
ON ERROR IGNORE;

SELECT STATUS, APPLY_STATUS, INSERTED_ROWS, REJECTED_ROWS
FROM V$INSERT_RESULT;
SELECT ID, LABEL FROM ZZ_MAP ORDER BY ID;

ROLLBACK;

SELECT COUNT(*) FROM ZZ_MAP;
```

診断は文の終了時点の記録で、後続の COMMIT や ROLLBACK では更新されません。中断時の `INSERTED_ROWS` が 1 でも TRANSACTION の ROLLED_BACK では追加 0 件、LOG の PARTIAL では 1 件が残ります。再実行前に対象を確認します。

通常の取り込みや `ON ERROR STOP` の後には前回の検証情報が残っている場合があります。対象、実行モード、実行番号を確認してください。[アプリの接続管理](/ja/dbms/files/read/clients/#validate-client)・[エラー値のプレビューと初期化](/ja/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)
