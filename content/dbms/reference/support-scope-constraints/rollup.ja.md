---
type: dbms
title: "ROLLUP の種類別対応表"
weight: 60
toc: true
description: "分単位の平均と最大値、並べ替え順に基づく最初と最後の値、カスタム集計について、作成・検索・再集計の対応範囲を比較します。"
aliases:
  - /dbms/tag-rollup-usage/support-scope-rollup/
  - /dbms-9.0/reference/support-scope-constraints/rollup/
  - /dbms-9.0/tag-rollup-usage/support-scope-rollup/
---

最初に[元テーブルと作成条件](/ja/dbms/tables/rollup/target-tag-table-design/)で時間軸と対象列を確認します。次にレポートが繰り返し読む値を決めてください。

| レポートに必要な値 | 最初に検討する方法 | 確認する制約 |
|---|---|---|
| 1 か月分の分ごとの平均と最大値 | 通常の数値 ROLLUP | 実際に集計する列と区間を指定 |
| 品質基準を満たす行だけを集計 | [条件付き ROLLUP](/ja/dbms/tables/rollup/conditional-rollup/) | 元データとの照合にも同じ条件を適用 |
| 区間の開始・終了時の測定値 | [拡張 ROLLUP](/ja/dbms/tables/rollup/extension-rollup/) | 同じ時刻に複数の測定があれば、連番とソート方向を照合 |
| 自分で定義した集計結果を別の TAG に記録 | Custom | Standard 専用。対象 TAG を事前に作成 |
| あとで過去の測定値を修正する必要がある | [再集計可能な範囲](/ja/dbms/tables/rollup/rollup-rebuild/) | 保存した集計の種類と元データの残存期間を確認 |

{{< dbms_since >}}

<a id="support-scope-rollup-rebuild-cluster"></a>

## Edition とテーブルの範囲 {#edition-and-table-scope}

| 機能 | Standard | Cluster |
|---|:---:|:---:|
| 時間軸 TAG の通常・条件付き・拡張 ROLLUP の作成・参照・制御 | O | O |
| WITH ROLLUP による自動作成 | O | O |
| 対応する JSON パス・ドキュメント全体の集計 | O | O |
| Custom INTO...AS | O | X |
| ROLLUP_REBUILD | 限定された対象・引数でサポート | X |

距離軸 TAG、LOG、TRANSACTION、VOLATILE、LOOKUP には時間軸 ROLLUP を適用しません。 Cluster の状態は、関連するノードと階層ごとに確認します。

## 作成タイプと列 {#creation-types-and-columns}

| タイプ | 必要な条件 |
|---|---|
| 通常の数値 | 対応する数値データ列を直接指定する場合は SUMMARIZED を省略可能 |
| JSON パス | JSON DATA 列と集計対象の数値パス |
| JSON ドキュメント全体 | JSON SUMMARIZED 列 |
| WITH ROLLUP | 時間軸 TAG の 3 列目で、SUMMARIZED を指定した列 |
| FROM による階層 | 元の間隔の整数倍となる大きな間隔と、同じ拡張・モード条件 |
| Custom | 時間軸を持つ元 TAG 1 つと事前に作成した互換性のある対象 TAG |

## 集計と選択 {#aggregation-and-selection}

たとえば、最初の区間で有効な測定 2 件の平均が 10、次の区間で 8 件の平均が 20 なら、全体の平均は `(2 × 10 + 8 × 20) ÷ 10 = 18` です。区間平均 2 つの単純平均では 15 になります。Custom の結果をまとめる場合は、区間ごとの合計と有効件数を残してください。

通常の数値 ROLLUP は MIN/MAX/SUM/COUNT/AVG/SUMSQ を提供し、拡張 ROLLUP は FIRST/LAST も提供します。 Custom の部分結果はユーザーが再集計します。平均は合計と有効件数を使い、FIRST/LAST は対応する元時刻と補助キーを保持して統合します。JSON ドキュメント全体の COUNT は保存された集計件数であり、元の COUNT(value)と常に一致するわけではありません。

候補の選択は条件・列・パス・モード・間隔に依存します。通常/拡張だけで優先順位を断定したり、日単位のバケットに 24 HOUR ROLLUP が自動適用されると仮定したりしないでください。 [クエリ規則](/ja/dbms/tables/rollup/query-syntax-rollup/)を確認してください。

## 再構築できる ROLLUP の範囲 {#which-rollups-can-you-rebuild}

新しい入力がまだ反映されていないときは、[実行状態と未処理区間](/ja/dbms/tables/rollup/ingestion-control-rollup/)を最初に確認してください。集計済みの元データを修正した場合は `FORCE` だけでは解決できないことがあります。`ROLLUP_REBUILD` は開始・終了時刻を含む **区間全体** を再計算します。1 分集計で 00:00:30～00:01:00 を指定すると 2 分間が対象です。同じ区間のほかの元データが保持期間を過ぎて削除済みの場合は中止し、バックアップを確認してください。

Standard では完全な自動 SEC/MIN/HOUR 階層と、対応する Custom 構成が対象です。任意の手動名、自動階層の一部、10 MIN Custom など、作成はできても再構築できない構成があります。現在 Custom の時間境界処理に対応する間隔は 1 SEC、1 MIN、1 HOUR で、SELECT のバケットとも一致する必要があります。時刻定数の引数、バケット全体への拡張、状態遷移、エラー後の確認は [REBUILD リファレンス](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)に従います。

## 権限 {#privileges}

作業用アカウントに、対象データベースへの接続と作成・削除・参照などの必要な権限を付与します。次は既存の作業用アカウントに作成・削除権限を付与する例であり、必要な権限をすべて一括設定するスクリプトではありません。

```sql
GRANT CREATE, DROP ON DATABASE MACHBASEDB TO rollup_user;
```

[権限管理](/ja/dbms/operations/security/privileges/)で所有者と作業範囲を確認してください。

## 複合キー FIRST/LAST の対応範囲 {#composite-first-last-support}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 複合キーの FIRST/LAST とソート付き EXTENSION ROLLUP は、8.5 系では 8.5.13 から、8.7 系では 8.7.3 から対応します。以下のエディション別制約を確認してください。

上記の最小バージョン以降、Standard と Cluster は複合キーでの元データ照会と数値対象のソート付き EXTENSION ROLLUP に対応します。Custom ROLLUP の作成とワーカーは Standard 専用で、Cluster では `ERR-02837` が返ります。通常の TAG にすでに保存した要約行を複合 FIRST/LAST で再集計する SELECT は、Cluster でも通常の TAG の分散クエリとして使用できます。ソート付き ROLLUP の定義の先頭キーは BASETIME ですが、通常の TAG の再集計で使う元候補の時刻にはこの制限は適用されません。

公開 ROWID 補助キーは Standard 専用で、明示的に指定します。元の行識別子を保持しますが、入力順序を意味せず、既存の ROWID 制限も維持します。Cluster は非対応です。 DECIMAL ソートキーにも対応します。照会キー・方向は保存定義と一致する必要があります。 Cluster の全ノードに同じ対応ビルドを配備し、異なるバイナリの混在は避けてください。

ソート付き ROLLUP の DB を非対応の旧バイナリで開く、または MOUNT する運用は、メタバージョン検査を通過しても非対応です。戻す場合は導入前のバックアップを復元します。ソート付きオブジェクトの DROP だけでは互換性を保証しません。 [移行・ロールバック制約](/ja/dbms/tables/rollup/extension-rollup/#ordered-rollup-compatibility)を確認してください。

[完全なデータとソート付き ROLLUP の例](/ja/dbms/tables/rollup/extension-rollup/#composite-first-last)。
