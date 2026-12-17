---
type: docs
title: 'VALIDATE'
weight: 232
toc: true
---

{{< dbms_since "v9.0.0" >}}

[ファイル検証から拒否行の再処理までの実習](../../../../dfq/validate-load/)

Standard Edition で対象に書き込まずにファイルや SELECT 結果を検証します。
直接取り込む場合は [COPY FROM FILE](../copy-syntax/#copy-from)、変換、絞り込み、結合、集計には [INSERT SELECT](../dml-syntax/#insert-select) を使います。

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

対象の INSERT 権限と入力の読み取り権限が必要です。
`INSERT ... VALUES` には適用できません。
対象の検査範囲は WHERE、JOIN、GROUP BY、LIMIT 適用後の SELECT 結果です。
キーは予約されず、入力や対象の変更でロード結果が変わる場合があります。

## エラー処理を選ぶ {#policy}

CSV・TSV の読み取りと対象行の処理は別に設定します。— は省略を示します。

| 実行 | READ | ON ERROR | 動作 |
|---|---|---|---|
| VALIDATE | — | — | 両方のエラーを収集し、書き込みなし |
| VALIDATE | `on_error=error` | STOP | 最初のエラーで中断 |
| LOAD | — | — | 最初のエラーで中断 |
| LOAD | `on_error=skip` | — | 読み取りエラーだけをスキップ。新しい診断なし |
| LOAD | — | IGNORE | 対象エラーを収集し、読み取りエラーで中断 |
| LOAD | `on_error=skip` | IGNORE | 両方を収集し、正常行を保存 |

LOAD は `VALIDATE` を付けない実際のロードです。
`ON ERROR STOP` は対象エラーに適用されます。
レコード境界が不明な引用符、ファイルアクセス失敗、式の評価失敗、メモリ不足、キャンセルでは文全体が中断する場合があります。
他の形式は各 READ の規則に従います。

## 列の順序または名前で対応付ける {#mapping}

温度と湿度がどちらも DOUBLE なら、逆順でも型検査を通る場合があります。温度が先の対象に湿度 65、温度 23 の順で渡すと温度は 65 になります。`BY NAME` では 23 になります。

[修正 CSV](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv) を `/srv/dfq/` に置きます。
空の実習用スキーマで次の 3 通りを実行すると、すべて 2 件が通ります。
[実習 SQL](/assets/dbms-9.0/dfq/validation/mapping.sql) にはトランザクションとプレビューの例も含まれます。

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

最初の行は正常、2 行目は ID の重複、3 行目は LABEL の長さ超過です。各行の最初のエラーだけを記録するため、修正後に再検証します。

## 対象別の検査範囲 {#targets}

- TRANSACTION は主キー、複合 UNIQUE、JSON パスの一意性を検査します。省略した自動採番値は予測しません。
- LOOKUP、VOLATILE は既存キーと入力内の重複を検査します。IGNORE は既存値を上書きしません。
- LOG は型、長さ、保存可能な値を検査します。再投入前に重複を確認します。
- TAG は同名の複数の測定を許可します。上下限と新規タグ条件を検査し、タグは登録しません。`METADATA` では名前の重複と上下限を検査します。

## 反映状態を確認する {#apply}

検証が完了すると次の 14 列を 1 行で返します。

```text
EXECUTION_ID, EXECUTION_MODE, OPERATION, TARGET_TABLE, STATUS, APPLY_STATUS,
SELECT_ROWS, VALID_ROWS, READ_REJECTED, TARGET_REJECTED, REJECTED_ROWS,
INSERTED_ROWS, STORED_ERRORS, OMITTED_ERRORS
```

検証は要約 1 行を返します。
ロード時は挿入件数を確認し、`ON ERROR IGNORE` では同じ接続で[診断ビュー](../../../system-catalog/virtual-table-full/#insert-errors)も確認します。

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

上の ZZ_MAP と ZZ_SOURCE を使います。1 件が確定待ち、2 件が拒否されます。取り消し後の ZZ_MAP は 0 行です。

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

診断は文の終了時点の記録で、後続の COMMIT や ROLLBACK では更新されません。
中断時の INSERTED_ROWS が 1 でも TRANSACTION の ROLLED_BACK では追加 0 件、LOG の PARTIAL では 1 件が残ります。
再実行前に対象を確認します。

[CSV](../../../../dfq/validate-load/) · [ALTER SESSION](../system-session-alter-syntax/#insert-preview)
