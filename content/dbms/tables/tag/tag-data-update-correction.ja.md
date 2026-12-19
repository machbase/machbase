---
type: dbms
title: TAG の値の補正と元データの保持
weight: 110
toc: true
description: 値の上書きと補正値の別保存を比べ、NULL への補正、集計の再構築、変更履歴を管理します。
nextstep: tables/rollup/rollup-rebuild
aliases:
  - /dbms/tag-table-usage/tag-data-update-correction/
  - /dbms-9.0/tag-table-usage/tag-data-update-correction/
---

{{< dbms_since "v8.7.0" >}}

温度計に 99.0 が記録されました。基準計で再確認した値が 25.0 の場合と、測定自体が無効な場合では、レポートに示すべき結果が異なります。後から元データを確認する必要があるかも決めてください。

| 目的 | 補正方法 | 集計への影響 |
|---|---|---|
| 誤った測定値を確定値に変更 | [DATA を直接変更](#correction-performance-bulk-considerations-tag-data-update) | 既存の ROLLUP は対象区間を再構築 |
| 元の 99.0 を保持し、有効な値だけ適用 | [補正フラグと別の値](#design-correction-tag) | クエリで選択した有効な値を別途集計 |
| 測定を無効化 | フラグを 1、補正値を NULL に設定 | 数値の 0 と区別して件数と平均を確認 |

以下の `UPDATE` 実習には Machbase 9.0 Standard Edition を使います。

<a id="correction-performance-bulk-considerations-tag-data-update"></a>

## 値を直接補正する {#correct-values-directly}

タグ名と BASETIME の条件をともに指定します。SET の右辺では既存行の列を参照できないため、 `SET value = value + 1`のような式ではなく、計算済みの値またはバインドパラメーターを渡します。
次のテーブルを、名前が重複しないことを確認して準備します。ROLLUP の訂正も確認できるように、デフォルトの ROLLUP も作成します。

```sql
CREATE TAG TABLE ch5_correction (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED,
    status INTEGER
) WITH ROLLUP;
INSERT INTO ch5_correction VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 0);
INSERT INTO ch5_correction VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:30:00', 'YYYY-MM-DD HH24:MI:SS'), 99.0, 0);
INSERT INTO ch5_correction VALUES
    ('TEMP-02', TO_DATE('2026-01-01 12:30:00', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 0);
EXEC TABLE_FLUSH(ch5_correction);
```

{{< callout type="warning" >}}
この実習では **12 時から 13 時直前までの 2 行とも** 25.0 に変更します。12 時 30 分の誤り 1 件だけを修正したい場合に同じ条件を使わないでください。
タグ名とその時刻を指定し、先に一致する行が 1 件かを確認します。
{{< /callout >}}

### 範囲の確認、更新、再検索 {#check-scope-update-and-query-again}

**1. 修正する行を確認します。** この実習では `TABLE_FLUSH` で入力バッファを処理します。運用中に行を書き込むたびに実行する必要はありません。
すべてのクエリに結果が反映される時点を保証するものでもありません。

```sql
SELECT COUNT(*), MIN(value), MAX(value)
  FROM ch5_correction
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time < TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

| 件数 | 最小値 | 最大値 |
|---:|---:|---:|
| 2 | 10.0 | 99.0 |

**上の結果と一致した場合だけ次に進んでください。** 入力直後に同じ区間を読むと `0, NULL, NULL` が表示されることがあります。この状態でも後の `UPDATE` は 2 行を変える可能性があります。
データを再入力したり修正したりせず、しばらく待って同じ `SELECT` だけを再実行してください。それでも異なる場合は[入力直後の照会](/ja/dbms/architecture/visibility/)でセッション、測定時刻、範囲を照合します。

**2. 確認した条件のまま修正し、全体の結果を読み直します。**

```sql
UPDATE ch5_correction SET value = 25.0, status = 1
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time < TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS');
SELECT name, time, value, status
  FROM ch5_correction ORDER BY name, time;
```

`TEMP-01` の 2 行は `value=25.0` と `status=1` に変わり、`TEMP-02` は `20.0` と `0` を維持します。
事前の `COUNT` は対象行をロックしないため、同時入力がある処理では基準時刻と範囲を別途管理します。

### 複数タグとエラー処理 {#multiple-tags-and-error-handling}

タグの選択には`=`、`IN`、`LIKE`を使用できます。広いパターンや長い時間範囲を変更する前に、対象名と件数を確認し、小さな範囲に分割します。複数タグは順番に処理される場合があるため、失敗時に文全体がアトミックに取り消されたと考えないでください。
変更済みの値と残りの対象を再検索してから再試行します。

連続した時間区間は `>= 開始 AND < 終了` で定義すると、境界の行を二重に処理せずに済みます。1 日の終わりを `23:59:59` にすると、その後の小数秒のデータを見落とすことがあります。
許可される正確な条件とバインド方法は [TAG UPDATE](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/) を参照してください。

### ROLLUP の再構築 {#rebuild-rollup}

元データを補正しても計算済みの ROLLUP は自動的に変わりません。この実習の `WITH ROLLUP` 階層では補正した範囲を次のように再構築し、[ROLLUP の再構築](/ja/dbms/tables/rollup/rollup-rebuild/)に従って進行状況とクエリ結果を確認します。

`ROLLUP_REBUILD` は終了時刻を含むバケットまで再計算します。上の `UPDATE` では 13 時ちょうどの行は修正対象外ですが、次のコマンドは 13 時を含む区間も処理する場合があります。
運用環境では[バケットの境界](/ja/dbms/tables/rollup/rollup-rebuild/#time-arguments-and-bucket-boundaries)と上位集計に必要な元データが残っているかを確認してください。

```sql
EXEC ROLLUP_REBUILD(ch5_correction, 'TEMP-01',
    TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS'));
```

<a id="design-correction-tag"></a>

## 元データの保持と NULL への補正 {#preserve-original-readings-and-apply-null-corrections}

元の値と補正値を別列に保存すると、最初の値を保持できます。補正値自体が NULL の場合もあるため、 `corrected_value IS NOT NULL`だけで補正の有無を判定せず、フラグを使用します。

```sql
CREATE TAG TABLE ch5_correction_overlay (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    raw_value DOUBLE,
    corrected_value DOUBLE,
    is_corrected SHORT
);
INSERT INTO ch5_correction_overlay VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 99.0, NULL, 0);
UPDATE ch5_correction_overlay
   SET corrected_value = NULL, is_corrected = 1
 WHERE name = 'TEMP-01'
   AND time = TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS');
SELECT name, raw_value, is_corrected,
       CASE WHEN is_corrected = 1 THEN corrected_value ELSE raw_value END AS effective_value
  FROM ch5_correction_overlay;
```

raw_value は 99.0、is_corrected は 1、effective_value は NULL です。フラグが 0 なら元の値を使用します。
この方法は検索式で値を選択し、raw_value は変更しません。デフォルト ROLLUP がこの CASE 式を自動集計したり、raw_value の再構築だけで補正を反映したりすると考えず、有効値を集計する別の検索・集計モデルを定めます。

| 入力元 | 補正の有無 | 補正値 | レポートに使う値 |
|---|---|---|---|
| 99.0 | 0 | NULL | 99.0、元の値を採用 |
| 99.0 | 1 | NULL | NULL、無効な測定 |
| 99.0 | 1 | 0.0 | 0.0、有効なゼロの測定値 |
| 99.0 | 1 | 25.0 | 25.0、確認した測定値 |

補正値が NULL なら常に元の値を使う式では、2 番目のケースを区別できません。

## 補正履歴と検証 {#correction-history-and-validation}

複数回の変更理由と担当者を残す場合は、別途履歴を記録します。

```sql
CREATE LOG TABLE ch5_correction_log (
    sensor_name VARCHAR(64),
    target_time DATETIME,
    old_value DOUBLE,
    new_value DOUBLE,
    reason VARCHAR(256),
    corrected_by VARCHAR(64)
);
```

TAG の補正と LOG への履歴記録を TRANSACTION テーブルのように 1 つのトランザクションにまとめることはできません。処理順、部分的な失敗への対応、再試行で同じ操作を識別する番号をアプリケーションで設計します。
テーブルを作成しただけでは監査履歴は自動記録されません。

訂正後に元の値・有効値、影響行数、区間統計、レポートを確認します。完了後は今回の実習で作成したオブジェクトのみ削除します。以下の CASCADE は ch5_correction の ROLLUP もまとめて削除します。

```sql
DROP TABLE ch5_correction CASCADE;
DROP TABLE ch5_correction_overlay;
DROP TABLE ch5_correction_log;
```
