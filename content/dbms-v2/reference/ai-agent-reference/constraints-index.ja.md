---
type: dbms-v2
title: "機能別の制約の調べ方"
weight: 50
toc: true
original: /ja/dbms/reference/ai-agent-reference/constraints-index/
description: "対応の可否を判断するには、サーバーのバージョン、対象テーブル、実際の実行場所を確認します。"
nextstep: reference/ai-agent-reference/terminology-disambiguation
---

{{< dbms_since >}}

> 再帰 SQL で建物内の装置を探し、その使用量を TAG テーブルから読み取れますか。

同じ文でも **どの部分でテーブルを読むか** によって答えが変わります。9.0 Standard では、`WITH RECURSIVE` で開始行を作る部分と次の段階の行を作る部分に TRANSACTION テーブルを使います。探索が終わったあと、その結果を TAG と結合できます。[建物別集計の実習](/ja/dbms-v2/cookbook/building/)では建物と装置の関係を `BIM_NODE` に、実際の測定値を `BIM_USAGE` に格納します。

| エラーの発生箇所 | 確認する内容 |
|---|---|
| 最初のノードを選ぶ部分、または次のノードを探す部分 | TAG を直接、またはビューや別の CTE を介して読んでいないか確認します。[ERR-02392](/ja/dbms-v2/reference/error-codes/#recursive-input) のメッセージに表示された入力を探します。 |
| 関係の探索が終わったあとの SELECT | 計器名の重複と期間条件を確認します。1 台の計器が複数の設備に属する場合があります。 |

## 制約ごとの確認事項 {#questions-by-restriction}

| 区分 | 確認範囲を絞るための質問 |
|---|---|
| [エディションとテーブルの種類](/ja/dbms-v2/reference/support-scope-constraints/) | Standard のテーブルで使った機能は、Cluster の同じ種類のテーブルにもありますか。 |
| [SQL の条件と SET の対象](/ja/dbms-v2/sql/syntax/) | 検索条件に使える列は `SET` でも変更できますか。 |
| [TAG](/ja/dbms-v2/tables/tag/constraints-errors-troubleshooting/) | タグ名を指定するだけでよいですか。測定時刻にはどの範囲の条件が必要ですか。 |
| [ROLLUP](/ja/dbms-v2/troubleshooting/rollup/) | 遅れて到着したデータの追跡処理と、処理済みの過去の区間の訂正は同じですか。 |
| [LOG](/ja/dbms-v2/tables/log/constraints-errors-troubleshooting/) | 保存済みのログを 1 行修正する必要がある場合も、このテーブルを使い続けられますか。 |
| [TRANSACTION](/ja/dbms-v2/tables/transaction/constraints-errors-troubleshooting/) | 2 番目の UPDATE が 0 行でも、最初の変更がコミットされることはありますか。 |
| [LOOKUP](/ja/dbms-v2/tables/lookup/constraints-errors-troubleshooting/) | コード 1 件の更新と、条件に合う複数の基準値の更新では、変更範囲がどう違いますか。 |
| [VOLATILE](/ja/dbms-v2/tables/volatile/constraints-errors-troubleshooting/) | 再起動後に値を再投入できますか。1 行を変更するときに主キーを指定しましたか。 |

エラーが発生したら、バージョン、エディション、テーブル定義、元の SQL、エラー全文をまとめて保管してください。サポートを依頼するときは認証情報を取り除き、関連する列名、型、条件の関係は残します。

## 9.0 SQL の検証 {#9-0-sql-checks}

{{< dbms_since "v9.0.0" >}}

- **文の境界** を確認します。1 回の SQL リクエストで送る文は 1 つです。再帰 CTE とその結果を使う最後の SELECT は 1 文なので、途中で分割しません。
- **コミットのタイミング** を確認します。データ変更のあとに DDL がある場合は、[DDL 前のコミット](/ja/dbms-v2/tables/transaction/transaction/#ddl90)まで処理が進んだかを個別に確認します。
- **列の役割と型** を確認します。TAG の `BASETIME` には `DATETIME` を使います。パラメーターの型を推論できない場合は[型を指定した NULL](/ja/dbms-v2/connect/concepts-common/#bind90) として渡します。

旧バージョンの文を移行する場合は、[9.0 の変更点](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)も照合してください。
