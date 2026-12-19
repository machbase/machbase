---
type: dbms
title: "ROLLUP の集計遅延と原データとの不一致"
weight: 70
toc: true
description: "入力の遅れ、集計条件の違い、過去の行の訂正を切り分け、原因に応じて対処します。"
aliases:
  - /dbms/tag-rollup-usage/constraints-errors-troubleshooting/rollup-troubleshooting/
  - /dbms-9.0/troubleshooting/rollup/
  - /dbms-9.0/tag-rollup-usage/constraints-errors-troubleshooting/rollup-troubleshooting/
---

{{< dbms_since >}}

| 最初に観測した症状 | 確認内容 | 次のステップ |
|---|---|---|
| 直前に入力した測定値がまだ見えない | ジョブが有効か、未処理区間が減っているか | [状態確認](#1-check-state-and-scope)後に新しい入力を処理 |
| 件数や平均が異なる | 条件、時刻境界、集計基準 | [同一入力と集計の比較](#2-compare-the-same-dataset) |
| 過去データの補正後も集計値が同じ | 元データの有無と再構築の対応範囲 | [補正と再構築の判断](#4-historical-corrections-and-rebuilding) |

例の名前は診断するテーブルとジョブの名前に置き換えます。原因がわかるまで既存の集計を削除したり再作成したりしないでください。

## 1. 状態と範囲の確認 {#1-check-state-and-scope}

```sql
SELECT ROLLUP_NAME, ROLLUP_TABLE, ROOT_TABLE, EXT_TYPE,
       INTERVAL_TIME, WAKEUP_INTERVAL, ENABLED, RUN_STATE, LAST_ELAPSED_MSEC
  FROM V$ROLLUP ORDER BY ROLLUP_NAME;
SHOW ROLLUPGAP;
```

SHOW ROLLUPGAP は machsql コマンドであり、SDK の SQL API へ送信しません。gap は RID の処理差で、時間遅延や元データ補正の完了を直接表す値ではありません。各階層・Cluster ノードの状態、サーバービルド、データベース、所有者を併せて記録します。

## 2. 同じデータセットを比較 {#2-compare-the-same-dataset}

| 症状 | 確認対象 |
|---|---|
| 一部サンプルがない | 条件付き ROLLUP 候補と元データのフィルターが一致するか |
| FIRST/LAST エラー | 候補が EXTENSION か、複合キー・方向が一致するか（`ERR-02813`） |
| 月・日クエリに候補がない | 保存間隔の選択規則とクエリバケットを混同していないか |
| 平均が異なる | NULL、有効件数、部分平均の再集計、タグ単位が同じか |
| 元データ修正後も値が変わらない | FORCE で過去に戻そうとしていないか、REBUILD の対象か |
| JSON 件数が異なる | 元文書、SQL NULL、パス別件数、文書集計件数を区別したか |

たとえば最初の区間の観測が 10 と 14、次の区間が 30 の 1 件なら、区間平均は 12 と 30 です。2 つの平均値をそのまま平均すると 21 ですが、3 件全体の平均は 18 です。各区間の合計と NULL を除く有効件数で再計算し、同じタグの元データと比較してください。

元データは DATE_TRUNC/DATE_BIN と GROUP BY、保存集計は rollup() で取得し、比較します。タグ、時刻、origin、終了境界、集計関数を固定します。対応 ROLLUP がない場合に、 rollup() が元データのスキャンへ自動で切り替わるとは考えないでください。

複合 FIRST/LAST は EXTENSION であるだけでなく、キー・方向も一致する必要があります。存在するが不一致の ROLLUP_TABLE 対象は `ERR-02813` （`Token = ROLLUP ordering mismatch, Unit = 0`）、存在しない対象は `ERR-02025` です。先行する ROLLUP 検証のエラーが優先される場合もあります。

## 3. 新しい入力への追従 {#3-catch-up-with-new-input}

手順 1 の `V$ROLLUP` で `ROOT_TABLE` が調査対象テーブルの行を探し、該当ジョブの `ENABLED` と `RUN_STATE` を確認してください。以下の `rollup_name` はその行の **`ROLLUP_NAME` の値** に置き換えます。元テーブル名や `ROLLUP_TABLE` は指定しません。該当ジョブがなければこの手順を飛ばし、現在の DB、所有者、集計を作成済みかを確認してください。

```sql
ALTER ROLLUP rollup_name FORCE;
SHOW ROLLUPGAP;
```

`ALTER ROLLUP` で `ERR-02654` が発生したら、指定したジョブ名が見つかっていません。`V$ROLLUP` で実際の名前を確認してください。続く `SHOW ROLLUPGAP` は `machsql` だけで実行します。

WAKEUP はジョブを起こすだけで、FORCE は処理が追い付くまで待機します。停止中のジョブは状態を確認してから START し、複数階層は下位から処理します。完了したら同じ時点までの元の行数と集計結果を再度比較します。`ALTER SYSTEM FLUSH ROLLUP` はサポートされていません。

## 4. 過去データの補正と再構築 {#4-historical-corrections-and-rebuilding}

Standard Edition でも、すべての ROLLUP 構成が REBUILD 対象ではありません。完全な自動階層か、 Custom 間隔・バケットが対応するか、元データが残っているかを先に確認します。時間引数には対応する定数文字列または TO_DATE を使います。指定時刻を含むバケット全体が再計算されます。

関連ジョブの停止・再起動と部分失敗を考慮します。成功・失敗の後も結果と実際の有効状態を確認し、 [REBUILD 演習](/ja/dbms/tables/rollup/rollup-rebuild/)と [引数の仕様](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)に従います。

## 5. サポート依頼の資料 {#5-information-for-support}

- サーバービルド、Edition、クライアント、接続先
- TAG スキーマ、ROLLUP 定義、条件、依存関係
- 状態・gap と観測時刻
- 比較した元データ/ROLLUP SQL、タイムゾーン・origin、期待値・実測値
- 最初のエラーと直近の元データ補正・削除・大量入力・設定変更
