---
type: dbms
title: 新機能
weight: 20
toc: true
description: Machbase V9 で可能になった操作を機能別に紹介します。既存システムを移行する場合は、物理データの互換性と SQL の動作変更を先に確認してください。
nextstep: whats-new/upgrade
---

{{< dbms_since "v9.0.0" >}}

**Machbase 9.0** ではテーブルの観測値、外部ファイル、保守文書を一連の調査に利用できます。設備の警報なら、時刻で測定値を絞り、関連する保守記録を検索して結果をファイルに出力できます。

移行時は利用する機能の対応エディション、保存形式、SQL の動作、ドライバーの互換性を確認します。各項目のバージョン表示で利用開始時期を確認できます。

## 今の作業から探す {#start-with-your-current-task}

{{< dbms-cards >}}
whats-new/upgrade|8.7 から 9.0 へ移行する|ファイルの互換性、アプリの変更点、移行前後のデータを確認します。
ingestion/validate-load|エラー行を探して再処理する|ファイルを検査し、正常行を取り込んでからエラー行を修正します。
cookbook/building|設備階層とセンサーを結び付ける|二重計上を防ぎながら建物ごとの使用量を求めます。
query/joins|時刻の異なる記録を比較する|直前の状態、補間値、変化の時点、区間統計を区別します。
stage|ファイルの共有と管理 · STAGE|保存先を共有し、ファイルとフォルダーの一覧取得、コピー、移動、削除を行います。
files|ファイルの直接照会と出力 · DFQ/DFE|READ でファイルを照会し、COPY TO FILE で結果を保存します。
ai-search|技術文書を検索する|キーワード、ベクトル、関係の探索で保守作業の根拠を探します。
{{< /dbms-cards >}}

## SQL とデータ型 {#sql-and-data-types}

| 解決したい課題 | 9.0 で使う機能 | 先に確認する点 |
|---|---|---|
| 機器名と長い接頭辞を共有するトピックの区別 | [TEXT によるパーティション分割](/ja/dbms/sql/syntax/window-function-over-syntax/#text-partition) | 名前は省略せず、時刻と連番で並べ替える |
| センサーごとの直前の測定値からの変化量 | [ウィンドウ関数の結果を使う算術式](/ja/dbms/cookbook/temperature-delta/) | SELECT リストと WHERE の評価順 |
| 1 つの結合条件で複数の先行テーブルを参照 | [複数の INNER JOIN](/ja/dbms/sql/syntax/select-syntax/#multi-inner-join) | 後続の入力はまだ参照できない |
| 日付、現地の予定、絶対時刻の区別 | [DATE](/ja/dbms/sql/types/date/) · [TIME](/ja/dbms/sql/types/time/) · [現地時刻](/ja/dbms/sql/types/local-timestamp/) | DATETIME および従来の単独の TIMESTAMP との違い |
| 観測の順序が決まらない場合の処理 | [ERR-02391 と TIE](/ja/dbms/troubleshooting/tie-conflict/) | 同順位を区別する補助キー |
| 階層をたどった後に TAG ・ LOG と結合 | [再帰 CTE](/ja/dbms/sql/syntax/cte-syntax/) | 初期項と再帰項の入力制約 |
| 長さの異なる波形を同じテーブルに保存 | [数値配列](/ja/dbms/sql/types/array/) | 宣言した上限、実際の長さ、NULL 要素の違い |

## ファイルの照会、取込、出力 {#query-load-and-export-files}

- **保存先の共有** [ステージ](/ja/dbms/stage/)を登録し、利用者ごとに読み書きを許可します。`@SYS.PLC_DATA/part-01.csv` のように所有者と名前でファイルを指定します。
- [ALTER STAGE](/ja/dbms/sql/syntax/stage-syntax/#file-actions) でファイルやフォルダーのコピー・移動・削除とフォルダー作成ができます。[バックアップ実習](/ja/dbms/stage/backup/)で確認します。
- 一般アカウントで[個人領域 `@~`](/ja/dbms/stage/first/)と [Internal](/ja/dbms/stage/internal/) を使えます。ステージと権限はインスタンス全体で共通です。[一覧と復元の変更点](/ja/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)
- [PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/)
- [第 16 章 バックアップと復元](/ja/dbms/backup/) · DB が 1 個でも名前省略はインスタンス全体です。マウントやオンライン復元には `BACKUP DATABASE MACHBASEDB` のように名前を明記します。 [旧形式からの移行](/ja/dbms/backup/migration/)
- [ファイル一覧の操作](/ja/dbms/stage/listing/)では SELECT でステージのフォルダーを開き、ファイル名検索やサイズ集計ができます。
- **ファイル照会**　[READ](/ja/dbms/files/read/) で取込前にファイルの構造を確認します。同じ方式の[複数の URI](/ja/dbms/files/read/multiple-files/) をまとめて読み取れます。
- **元のバイト列**　[MCAP の画像](/ja/dbms/cookbook/mcap-image/)を文字列に変換せずに読み取ります。
- **データの取込**　[COPY FROM FILE](/ja/dbms/ingestion/copy/) と [INSERT SELECT](/ja/dbms/ingestion/transform/) の入力を `VALIDATE` で検査します。
- **拒否行の診断**　[V$INSERT_RESULT とエラービュー](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors)で読み取りエラーと格納先の制約違反を区別します。
- **データの出力**　[COPY TO FILE](/ja/dbms/files/export/) で測定値や[配列](/ja/dbms/cookbook/array-export/)をファイルに保存します。

## 運用と開発 {#operations-and-development}

| 確認する変更点 | 詳細 |
|---|---|
| DDL 前のコミットと取り消し範囲 | [トランザクション](/ja/dbms/tables/transaction/transaction/#ddl90) |
| ライセンスの上限と照会制限 | [Express のストレージ管理](/ja/dbms/operations/license/) |
| サーバーとクライアントの組み合わせ | [プロトコルと SDK の互換性](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/) |
| 実行単位とエラー位置 | [1 リクエスト 1 文](/ja/dbms/sql/syntax/#one-statement) · [SQLSTATE](/ja/dbms/reference/sqlstate/) |
| 検索と連続収集 | [ベクトル・文書検索](/ja/dbms/ai-search/) · [SDK の選択](/ja/dbms/connect/) |

時系列拡張、ファイル照会、検索の実習は 9.0 Standard が対象です。導入前に[エディション別対応表](/ja/dbms/reference/support-scope-constraints/edition/)と[バージョン別の変更](/ja/dbms/release-notes/)を確認してください。
