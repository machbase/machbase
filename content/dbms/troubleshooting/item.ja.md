---
type: dbms
title: "入力・取り込みの失敗と行の欠落"
weight: 30
toc: true
description: "ツールごとにファイルを読み込む場所と失敗の記録先が異なります。保存済みの行を確認し、欠落した行だけを再度入力してください。"
aliases:
  - /dbms-9.0/troubleshooting/item/
---

{{< dbms_since >}}

| 実行した作業 | 入力元を読む場所 | 先に確保する資料 |
|---|---|---|
| `INSERT` または APPEND | アプリケーション | [要求のエラーと反映結果](#failure)、入力順、バッチの境界 |
| `machloader -i` | machloader を実行したホスト | [実行ログと失敗行ファイル](#failure-csv-import) |
| `VALIDATE COPY` または `COPY FROM FILE` | DB サーバー | [同じ物理接続の診断ビュー](#check-insert) |
| `COPY TO FILE` | DB サーバーからファイルへ出力 | [対象ファイルやリモートオブジェクトの最終状態](/ja/dbms/files/export/troubleshooting/) |

<a id="failure"></a>

## 入力が失敗する場合 {#ingestion-fails}

まずクライアントが報告したエラー全文、対象データベースとテーブル、入力方式、最後に成功した行を記録します。[エラーコード一覧](/ja/dbms/reference/error-codes/)でメッセージ全文とコードを照合します。以下の `target_table` は実際のテーブル名に置き換えてください。`DESC` は machsql のコマンドです。

```sql
DESC target_table;
SELECT NAME, TYPE, COLCOUNT
  FROM M$SYS_TABLES
 WHERE NAME = 'TARGET_TABLE';
```

次を確認します。

- 入力列数・順序・型と NULL 許可
- 現在のデータベースとテーブル所有者
- ユーザーの `CONNECT` とテーブルの `INSERT` 権限
- 時刻文字列の形式と接続タイムゾーン
- ファイルシステムの空き容量と `V$STORAGE_USAGE`
- Append API の戻り値、失敗行、flush 結果

時刻が逆順の入力や UPDATE・DELETE の条件はテーブルの種類によって異なるため、該当テーブルの利用ガイドで制約を確認します。

<a id="failure-csv-import"></a>

<a id="when-a-csv-import-with-machloader-fails-ref"></a>

## machloader で CSV のインポートに失敗する場合 {#when-a-csv-import-with-machloader-fails}

現在の配布版のオプションは `machloader -h` で確認します。`-i` は入力モードで、実際のファイルは `-d` で指定します。例はヘッダーのないファイルを想定しています。最初の行が列名なら `-H` も使います。`MACH_SAMPLE_PASSWORD` にはテスト用アカウントのパスワードを設定しておく必要があります。

```bash
machloader -h
machloader -s 127.0.0.1 -P 5656 -u app_user -p "$MACH_SAMPLE_PASSWORD" \
  -t target_table -i -d /data/input.csv \
  -b /data/input.bad -l /data/input.log
```

小さいファイルから、次の順に再現します。

1. machloader を実行したホストでファイルの絶対パスと読み取り権限を確認します。
2. CSV 1 行の列数と `DESC target_table` の結果を比較します。
3. エンコーディング名を現行ヘルプと比較します。配布版には `UTF8`、`MS949`、`KSC5601`、`EUCJP` などがあります。
4. 区切り文字と引用符のオプションを実ファイルに合わせます。
5. 日時形式オプションには対象列名と形式を併せて指定します。
6. bad ファイルの最初の失敗行を修正し、別の検証テーブルへロードします。

正確な `-F` 構文とオプションは [machloader コマンド・オプションリファレンス](/ja/dbms/reference/command-line-tools/machloader/)を使ってください。部分成功後の再試行では、入力済み範囲を確認して重複を防ぎます。

## COPY または INSERT SELECT で一部の行だけが入った場合 {#check-insert}

`FROM FILE '@SYS.PLC_DATA/…'` でファイルを開く前に拒否されたら、[ステージの有効状態と READ](/ja/dbms/files/stage/operations/) および取り込み先の INSERT を確認します。ファイルが開いた場合は同じ接続で以下の結果を確認します。

{{< dbms_since "v9.0.0" >}}

Standard Edition では **検査・ロードに使用した物理接続** を維持します。プールに返したり、別の `VALIDATE` や `ON ERROR IGNORE` を実行したりすると、以前のエラー詳細を読めなくなる場合があります。

1. [V$INSERT_RESULT](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors) の `EXECUTION_ID`、`TARGET_TABLE`、`EXECUTION_MODE` を照合します。既定のロード、`ON ERROR STOP`、実行前の失敗のあとには、前の検査結果が残る場合があります。
2. [STATUS と APPLY_STATUS](/ja/dbms/sql/syntax/validate/#apply) を一緒に確認します。`NOT_APPLIED` は検査で終了した場合です。`PENDING_COMMIT` はまだ確定前です。`PARTIAL` または `UNKNOWN` の場合は、まず対象の行とキーを照合します。
3. `V$INSERT_ERROR_SUMMARY` で原因別の件数を確認し、`V$INSERT_ERRORS` の `SOURCE` と `START_LINE` で元レコードを探します。詳細は最初の 1,000 件までなので、拒否総数は `V$INSERT_RESULT.REJECTED_ROWS` で確認します。
4. 入力内の重複と既存キーとの競合を区別し、実際に欠けた行だけを修正して再検査します。[エラー原因別の対処](/ja/dbms/files/read/troubleshooting/#load-errors)で修正基準を確認してください。

### ファイル 5 件のうち 2 件だけが保存された場合 {#only-2-of-the-files-5-rows-were-stored}

{{< dbms-lab "validate" "検査だけの結果と正常行を先に保存した結果を比較" >}}

実行方式を切り替え、同じ正常 2 行がいつ保存されるか確認してください。`VALIDATE COPY` と `COPY とエラー収集` の合格件数は同じでも、挿入件数はそれぞれ 0 件と 2 件です。

[ロード前の検証とエラー行の再処理](/ja/dbms/ingestion/validate-load/)の例では、ID の数値変換が 1 件失敗すると、対象に渡された `SELECT_ROWS` は 4 です。そのうち長さ超過と ID 重複が各 1 件拒否され、正常行は 2 行です。欠けた 2 つの値だけを直して挿入し、重複行は除きます。対象の ID が 1、2、3、4 であることを確認します。元の 5 件をそのまま再投入しないでください。

### 空文字列のために拒否された場合 {#rows-rejected-because-of-empty-strings}

`EMPTY_UNSUPPORTED` は対象の空値の格納制約を示します。`NOT_NULL_VIOLATION` は NULL を許可しない列に SQL NULL を渡した場合です。業務上、空文字列と欠損値が異なる場合は、一括変換の前に[空フィールドの保存方法](/ja/dbms/files/read/formats/csv/#empty-load)を選んでください。

### エラーとなった値自体が必要な場合 {#when-you-need-the-offending-value}

既定の設定でも診断は収集されます。実際の入力値の確認が不可欠な場合だけ、次の検査の直前に[プレビュー](/ja/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)を有効にします。診断結果を確認したら、接続をプールに戻す前に初期化します。
