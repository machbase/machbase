---
title: SQL エディター
type: docs
weight: 16
toc: true
---

構文と関数は [DBMS 統合版の SQL リファレンス](/ja/dbms/sql/)を参照してください。ここでは Neo の Web UI でクエリを実行し、結果をグラフに表示して CSV で保存する方法を説明します。

## エディターを開いて実行する {#run}

[Web UI](/ja/neo/getting-started/webui/) にログインし、新しいタブで **SQL** カードを選びます。

{{< figure src="/images/web-sql-pick.png" alt="新しいタブの SQL カード" width="600" >}}

1. エディター上部の接続先を確認します。下の画面では `MACHBASEDB` を選択しています。
2. 左側のエディターにセミコロンで終わる SQL 文を入力します。
3. 左上の <img src="/images/neo/sql-editor/sql_run_icon.png" alt="実行" style="display:inline-block;height:1.6em;width:auto;vertical-align:middle"> ボタンをクリックするか、`Ctrl+Enter`（macOS では `Cmd+Enter`）を押します。
4. 右側の **RESULT** タブに結果が表示されます。実行ログとエラーは下部のコンソールで確認できます。

{{< figure src="/images/web-select.png" alt="SQL エディターと検索結果" >}}

## Named Args で入力値を変更する {#named-args}

エディターでは `-- env:` コメントで名前付き引数に値を設定します。この例は `EXAMPLE` テーブルで `my-car` タグを選びます。[CSV のインポート例](/ja/neo/import-export/#例)のデータを使う場合は、`my-car` を `name-0` に変更してください。

```sql
-- env: named.name='my-car'
SELECT * FROM example WHERE name = :name;
-- env: reset
```

値は後続の文でも有効です。別の引数を追加しても前の値は残るため、使い終わったら `-- env: reset` で初期化してください。

## 結果をグラフで見る {#chart}

結果パネルの **CHART** タブを選ぶと、1 列目が X 軸、2 列目が Y 軸になります。列の順序が異なるときは **X Axis** で時刻の列、**Y Axis** で測定値の列を選び、▶ ボタンを押します。

{{< figure src="/images/web-select-chart.jpg" alt="折れ線グラフと軸の選択" width="560" >}}

## CSV のダウンロード {#csv}

結果パネル右上の <img src="/images/neo/sql-editor/sql_download_icon.png" alt="CSV をダウンロード" style="display:inline-block;height:1.6em;width:auto;vertical-align:middle"> ボタンを押します。画面は 50 行ずつ表示しますが、CSV にはヘッダーとクエリが返した全行が含まれます。時刻の書式とタイムゾーンはエディターの設定に従います。

{{< figure src="/images/neo/sql-editor/web-select-download.png" alt="CSV ダウンロードボタンの位置" width="570" >}}

## エディターのショートカットコマンド {#commands}

次のコマンドは Neo の SQL エディターで使用できます。他のクライアントでは各ツールのコマンドを確認してください。

### テーブル一覧 {#show-tables}

```text
show tables;
```

{{< figure src="/images/neo/sql-editor/web-show-tables.png" alt="テーブル一覧" >}}

### 列とインデックス {#desc}

```text
desc example;
```

{{< figure src="/images/neo/sql-editor/web-desc-table.png" alt="列とインデックス" >}}

### TAG テーブルのタグ一覧 {#show-tags}

```text
show tags example;
```

{{< figure src="/images/neo/sql-editor/web-show-tags.png" alt="TAG テーブルのタグ一覧" >}}

## DBMS 統合版の関連ページ {#dbms}

- [TAG テーブル](/ja/dbms/tables/tag/)
- [タグごとの統計](/ja/dbms/tables/tag/query-analysis/#per-tag-statistics-in-v-table-stat)
- [ROLLUP による集計](/ja/dbms/tables/rollup/)
- [重複の自動排除](/ja/dbms/tables/tag/operations-lifecycle/#automatic-deduplication)
- [LSL と USL で範囲外の入力を拒否](/ja/dbms/tables/tag/table-structure-schema/#design-lsl-and-usl-limits)
- [データ保持ポリシー](/ja/dbms/operations/admin/policy-data-retention/)
- [バックアップ・復元・マウント](/ja/dbms/operations/admin/backup-restore-mount/)
