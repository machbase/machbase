---
type: dbms
title: ROLLUP の定義と保存済み集計の検索
weight: 180
toc: true
description: 元の TAG と下位ロールアップのどちらから集計するか、またはカスタムクエリの結果を別の TAG テーブルに保存するかを選びます。
aliases:
  - /dbms/reference/sql/syntax/rollup-syntax/
  - /dbms-9.0/reference/sql/syntax/rollup-syntax/
---

{{< dbms_since >}}

秒単位で届く測定値を毎回分単位で検索する場合は、時間軸を持つ TAG テーブルに集計結果をあらかじめ保存できます。必要な列、間隔、条件を先に決めます。

| 作成する集計 | 定義方法 | 結果の確認 |
|---|---|---|
| 元の測定値の分平均 | `ON source_tag(value) INTERVAL 1 MIN` | `rollup('min', 1, time)` でグループ化 |
| 分集計から時間集計を作成 | `FROM source_rollup INTERVAL 1 HOUR` | 上位の間隔が下位の間隔の倍数か確認 |
| 指定条件に合う行だけを集計 | 通常の定義の末尾に `WHERE` を追加 | 同じ条件で集計と元データを比較 |
| 最初と最後の値も保存 | `EXTENSION` と必要な並べ替え条件を追加 | `FIRST` と `LAST` のソートキーを照合 |
| 独自の集約式の結果を保存 | `INTO (destination_tag) AS (SELECT ...)` | 対象 TAG を直接検索し、必要に応じて再集計 |

例えば最初の分の値が 10 と 20 で、次の分には 30 しかない場合、分平均は 15 と 30 です。[作成から検索までの実習](/ja/dbms/tables/rollup/create-delete-rollup/#creation-duplicate-name-checks-and-queries-ref)でこの例に使うテーブルとデータを準備します。

<a id="create-rollup"></a>

## 作成 {#creation}

{{< sql_syntax name="rollup" >}}

{{< sql_syntax name="custom-rollup" >}}

次は構文の表記です。角括弧や波括弧をそのまま実行しないでください。

```text
CREATE ROLLUP [IF NOT EXISTS] name
    ON source_tag [(column_name | json_path_expression)]
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
    [WHERE predicate];

CREATE ROLLUP [IF NOT EXISTS] name
    FROM source_rollup
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
    [WHERE predicate];

CREATE ROLLUP [IF NOT EXISTS] name
    INTO (destination_tag)
    AS (SELECT ...)
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }];
```

- EXTENSION には任意で ORDER BY ソートキーを指定できます。extension_name は付けません。
- CREATE の時間単位は SEC/MIN/HOUR です。DAY などのクエリ単位とは区別します。
- 通常の数値列は SUMMARIZED なしで明示できます。JSON パス集計とドキュメント全体の集計は異なり、ドキュメント全体と WITH ROLLUP による自動作成には SUMMARIZED 条件があります。
- FROM の間隔はソースより大きな整数倍であり、拡張属性と集計モードが一致する必要があります。
- WAKEUP は正数で、集計間隔以下であり、その間隔を割り切れる必要があります。
- Custom は Standard 専用です。入力元の TAG を 1 つと、作成済みの出力先 TAG を用意します。WHERE は SELECT 内に書き、BASETIME の直接条件、JOIN、FROM のサブクエリは使えません。
- `IF NOT EXISTS` は同じ名前がすでにあれば既存の定義を維持します。SQL 構文と元データの確認は引き続き必要です。`V$ROLLUP` で元テーブル、集計間隔、実行周期が意図どおりか確認します。

<a id="drop-rollup"></a>

## 削除 {#deletion}

```text
DROP ROLLUP rollup_name;
```

参照元となる上位 ROLLUP から削除します。Custom 出力先 TAG は、関連ジョブが残っていると DROP が拒否されます。元の TAG の CASCADE は関連 ROLLUP の削除範囲を確認してから使用し、ユーザーの Custom 出力先テーブルは別のライフサイクルで管理します。

<a id="alter-rollup"></a>

## 制御 {#control}

以下の `rollup_name` を実際の名前に置き換え、必要な文だけを実行してください。階層の集計を強制する場合は、元データに近い下位のジョブから処理します。

```text
ALTER ROLLUP rollup_name STOP;
ALTER ROLLUP rollup_name START;
ALTER ROLLUP rollup_name WAKEUP;
ALTER ROLLUP rollup_name FORCE;
ALTER ROLLUP rollup_name SET WAKEUP INTERVAL 10 SEC;
```

これらのコマンドは、既存ジョブと有効な間隔条件を前提とします。作成時に自動開始し、すでに開始・停止済みの状態を繰り返し指定するとエラーになる場合があります。WAKEUP は完了を待たず、FORCE は対象がソースの処理範囲に追いつくまで待機します。過去のソースの補正では、[REBUILD 固有のサポート範囲](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)を確認します。

## クエリと候補の選択 {#queries-and-candidate-selection}

```text
rollup(time_unit, period, basetime_column [, origin])
```

`rollup('min', 1, time)` のように単位を一重引用符で囲み、周期は正の整数で指定します。結果は区間の基準時刻を示す DATETIME です。保存した集計を使用するには `rollup()` を明示します。`DATE_TRUNC` と `GROUP BY` を使う元のクエリは元データとの照合用に残します。適用できる集計がなければ元データを直接検索します。

自動選択では、列・パス・モードと FIRST/LAST のソートキー・方向に一致する候補のうち、条件なしの候補を先に探します。両方を使える通常の集約では、同じ条件区分で値カラムが NULL を許容する場合、ソート定義のない候補を優先し、NOT NULL が確認できれば同等に扱います。`COUNT(*)` は値カラムの NOT NULL を推定しません。その後、照会周期を割り切れる最大の有効間隔を選び、同じ間隔では登録順に従います。特定のデータ集合に固定するには ROLLUP_TABLE ヒントを使用します。
[詳しい選択規則](/ja/dbms/tables/rollup/extension-rollup/#ordered-rollup-selection)を確認してください。

SEC/MIN の候補間隔は period 秒/分を基準に確認します。HOUR・DAY・WEEK・MONTH・YEAR は候補選択時に
period 時間を基準に確認します。これは結果バケットの暦計算とは別の規則です。月・年の origin では、月の 1 日であるという条件を確認してください。

タグ別の集計で SELECT に name を返す場合は、GROUP BY にも name を含めます。時間範囲、origin、NULL の扱い、候補条件をそろえてから元の結果と比較します。通常の数値 ROLLUP は MIN、MAX、SUM、COUNT、AVG、SUMSQ に対応し、拡張版では FIRST と LAST も使えます。元データでの FIRST と LAST の利用と、保存済み ROLLUP での拡張要件を区別します。JSON 文書の総数と特定のパスに値がある行数も区別してください。

作成・検索・エラーの実行例は[ROLLUP の活用](/ja/dbms/tables/rollup/)と[検索構文](/ja/dbms/tables/rollup/query-syntax-rollup/)を参照してください。

## ソート付き EXTENSION の定義 {#ordered-extension-definition}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 複合キーの FIRST/LAST とソート付き EXTENSION ROLLUP は、8.5 系では 8.5.13 から、8.7 系では 8.7.3 から対応します。以下のエディション別制約を確認してください。

```text
CREATE ROLLUP [IF NOT EXISTS] name
    ON source_tag (numeric_column)
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    EXTENSION ORDER BY basetime_column [ASC | DESC],
                       data_column [ASC | DESC] [, ...]
    [WHERE predicate];
```

ON 定義の EXTENSION の後に ORDER BY を指定します。ORDER BY のない EXTENSION も有効です。
FROM 階層は ORDER BY 省略時に下位のキーと方向を継承します。明示する場合は下位と同じキー・方向でなければなりません。
Custom INTO...AS ではこの句を使わず、SELECT 内に複合キー FIRST/LAST を指定します。

[完全なデータとソート付き ROLLUP の例](/ja/dbms/tables/rollup/extension-rollup/#composite-first-last).
