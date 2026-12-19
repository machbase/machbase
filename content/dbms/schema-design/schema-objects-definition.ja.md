---
type: dbms
title: 列・キー・インデックス・ビューの設計
weight: 20
toc: true
description: 観測 1 件の意味と単位、データ型と既定値を決め、実際の検索条件に合わせてインデックスとビューを構成します。
nextstep: schema-design/alter-data-mutation-policy
aliases:
  - /dbms/data-modeling-table-design/schema-objects-definition/
  - /dbms-9.0/data-modeling-table-design/schema-objects-definition/
---

{{< dbms_since >}}

明日同じ設備のデータを読み直しても値の意味が変わらないように、キーと時刻を先に決めます。たとえば温度 `35` だけでは °C か °F か、測定値か 1 時間の平均かを判断しにくくなります。

| 決定の順序 | 確認すること | 例 |
|---|---|---|
| [テーブル](#create-delete) | 1 行に何を格納するか | 秒単位の元データと日次集計を分離 |
| [型](#selection-type-column-data-types) | 必要な範囲と精度はどの程度か | 金額は DECIMAL、絶対時刻は DATETIME |
| [制約と既定値](#constraints-defaults-condition) | 0、NULL、入力の省略は同じ意味か | 未収集と実測の 0 を区別 |
| [インデックス](#index-create-delete) | 繰り返しの照会でどのキーを使うか | 設備 ID と照会時刻 |
| [ビュー](#create-view) | 保存値と表示用の変換をどう分けるか | センサーごとの単位変換 |
| [変更の順序](#alter) | 列の追加が既存アプリにどう影響するか | 位置順のファイルと Append のマッピングを確認 |

[勤務予定と実測時刻](#schedule)では 9.0 で追加された日付と時刻の型を区別します。正確な構文は [SQL 構文](/ja/dbms/sql/syntax/)で確認してください。

<a id="create-delete"></a>

## テーブルの作成と削除 {#create-and-drop-tables}

先に[テーブルタイプの選択](/ja/dbms/schema-design/table-types-selection-type/)を完了します。
そのタイプに応じてテーブル名、列、キー、制約、インデックス、VIEW を定義します。

### 行の単位と列の役割 {#row-granularity-and-column-roles}

1 つのテーブルでは行の単位を一定に保ちます。設備別の日次サマリーと秒単位の元データを同じ意味の行として混ぜると、`COUNT` や `AVG` を解釈しにくくなります。
元データと集計にはそれぞれ明確な行の単位と照会用の名前を定めます。

| 列の役割 | 例 | 設計原則 |
|---|---|---|
| 対象の識別 | `sensor_id`, `equipment_id` | 表示名とは別の安定した値 |
| 時刻の基準 | `measured_at`, `event_time` | 発生時刻か受信時刻かを明示 |
| 計測値 | `temperature_c`, `pressure_kpa` | 単位、有効範囲、補正方法を定義 |
| 品質 | `quality_code` | 値の欠落、測定失敗、有効な 0 を区別 |
| 参照属性 | 場所、設備タイプ | タグメタデータか別のマスターテーブルで管理するかを決定 |

外部の設備コードのように業務で使う既存の識別子は自然キー、別途発行する番号は代理キーです。コードが変わったり複数の収集元で使い回されたりする場合は、識別範囲を明確にするか代理キーを検討します。
自動採番の値は生成順序を示します。発生時刻や重複のない収集を自動で保証するものではありません。TAG の名前は個別の測定行ではなくタグ自体を識別します。

テーブル名は英字で始め、英字・数字・アンダースコアを使います。予約語やシステムオブジェクトと紛らわしい名前は避けてください。削除前に依存する VIEW、インデックス、ROLLUP、保持ポリシーを確認します。

タイプ別の作成例は次を参照してください。

- [TAG テーブル作成](/ja/dbms/tables/tag/create-alter-drop/)
- [LOG テーブル作成](/ja/dbms/tables/log/create-alter-drop/)
- [TRANSACTION テーブル](/ja/dbms/tables/transaction/)
- [LOOKUP テーブル](/ja/dbms/tables/lookup/)
- [VOLATILE テーブル](/ja/dbms/tables/volatile/)

<a id="alter"></a>

## テーブル変更 {#alter-tables}

たとえば `temperature_c` の後に `quality_code` を追加するなら、既存行の品質をどう表示するかを先に決めます。ファイルや SDK が列順に依存しているかも確認します。
列変更の前後に保存した行、既存のビューが返す列、新旧クライアントからの同じ入力を照合してください。

列の追加・削除・名前変更・型変更の対応は、タイプとデータ有無によって異なります。運用テーブルを変える前に、次の順で判断します。

1. 対象 Edition とタイプが該当 `ALTER TABLE` に対応するか確認します。
2. 既存データ、インデックス、VIEW、アプリケーションの列順序依存を確認します。
3. 本番と同じスキーマとデータ量の検証環境で実行時間とロックの影響を測定します。
4. 戻すのが難しい場合、新テーブルを作成し、検証後に切り替えます。

新しい列を追加したら、既存行と追加後の入力行をそれぞれ照会し、NULL と DEFAULT の結果を確認します。すべてのテーブルで既存行が DEFAULT で埋まるわけではありません。
たとえば VOLATILE の既存行と TAG メタデータの自動登録行には個別の規則があります。[ARRAY の DEFAULT 規則](/ja/dbms/sql/types/array/#default-and-existing-rows-ref)も含め、テーブル別の作成と変更の条件を確認してください。

アプリケーションのデプロイとスキーマ変更の順序も定めます。対応経路では列リストを明示し、位置に依存する Append・バインドを新スキーマと照合します。
移行時は行数だけでなく、キー別件数、時間範囲、NULL 比率、代表集計も比較し、切り替え中の新規行の欠落・重複への対応を定めます。

正確な対応と構文は [ALTER TABLE リファレンス](/ja/dbms/sql/syntax/)と [テーブルタイプ別サポート](/ja/dbms/reference/support-scope-constraints/table-types-type/)を参照してください。

<a id="selection-type-column-data-types"></a>

## 列とデータ型の選択 {#choose-columns-and-data-types}

実際の値範囲と演算に基づき、適切な最小の型を選びます。表示形式と保存型を混同しないでください。

| データ | 検討する型 | 注意点 |
| --- | --- | --- |
| 整数の計測値・コード | `SHORT`・`INTEGER`・`LONG` 系 | NULL 予約値と範囲 |
| 浮動小数点の計測値 | `FLOAT`, `DOUBLE` | 精度、集計誤差、NULL 予約値 |
| 正確な小数計算が必要な値 | `DECIMAL` | precision・scale・丸め規則を先に定義 |
| 時刻 | `DATETIME` | 表現範囲とタイムゾーンをクライアントやセッションの設定方針と併せて設計 |
| 短い文字列 | `VARCHAR` | 最大長とエンコーディング |
| 長い本文 | `TEXT` | 対応タイプ、ソート・集計制約、インデックスコスト |
| ネットワークアドレス | `IPV4`, `IPV6` | 文字列ではなくアドレス型を検討 |
| 構造化文書 | `JSON` | サイズ上限、どのキーを独立した列にするか、テーブルの種類別の対応を確認 |
| バイナリ | `BINARY` | タイプによって可変長・固定長が異なる |
| 一定数の測定値をひとまとめにしたデータ | 数値 `ARRAY` | 要素の型と長さ、要素ごとの NULL と配列全体の NULL を区別 |

`VARCHAR(n)` の長さはバイト数で、韓国語や絵文字では文字数と異なります。整数型は一部の境界値を NULL 用に予約するため、プログラミング言語の整数範囲をそのまま使えません。
FLOAT・DOUBLE も正の最大値を NULL と認識します。型の小ささより、有効範囲と演算の意味を優先します。

### 正確な十進値を扱う DECIMAL {#decimal-for-exact-values}

金額、税率、精算値など十進数の正確さが必要な値には `DECIMAL` を使います。誤差が許容され、広い指数範囲が必要な計測値には `FLOAT` や `DOUBLE` を使います。
保存サイズより値の意味を基準にし、丸めた結果を業務でそのまま使う値なら DECIMAL を選びます。

設計時に次を決めます。

| 決定事項 | 内容 |
|---|---|
| precision | 有効数字の総桁数、1～65 |
| scale | 小数桁数、0～30、precision 以下 |
| 省略時 | `DECIMAL` は `DECIMAL(10,0)`、`DECIMAL(M)` は `DECIMAL(M,0)` |

scale を超える小数桁は入力時に四捨五入され、ちょうど中間の場合は 0 から遠ざかる方向に丸められます。保存時に丸めが確定するため、業務規則と一致するかを確認します。
precision を超える値は切り捨てや浮動小数点への変換をせずエラーになるので、桁数には余裕を持たせます。

`SUM`、`AVG`、`MIN`、`MAX`、`GROUP BY`、`ORDER BY`、`DISTINCT` は正確な計算経路を使います。一方、パーセンタイルや高度な統計など、exact DECIMAL 経路がない演算は DOUBLE へ変換し、近似値となります。
正確さが必要な集計と参考用の統計を区別します。

アプリケーションの途中で浮動小数点数を経由すると、保存型に関係なく精度が失われることがあります。JDBC の `BigDecimal`、Python の `decimal.Decimal`、ODBC の `SQL_NUMERIC` など各言語の十進表現、または文字列で渡します。
宣言規則、インデックス、クライアントのマッピングは [DECIMAL と NUMERIC の固定小数点型](/ja/dbms/sql/types/decimal-numeric-fixed-point/)を参照してください。

### 構造化文書を扱う JSON {#json-for-structured-documents}

収集元でキーが異なる、または項目が増える追加属性には `JSON` が適しています。スキーマ変更なしに項目を追加できるためです。一方、`WHERE` や `GROUP BY` に頻繁に使う値は別の列に昇格します。
JSON は主キーにできず、LOOKUP は JSON パスインデックスをサポートしません。

サイズ制限も設計に反映します。1 文書は最大 32,768 バイト、JSON パスは最大 512 バイトです。元のペイロード全体の保管は別途行い、JSON には照会に必要な属性を格納します。

| テーブルタイプ | JSON 列 | 確認事項 |
|---|:---:|---|
| TAG, LOG, TRANSACTION | O | JSON 関数とパスクエリに対応 |
| LOOKUP | O | 通常の列として使用可能。JSON パスインデックスは非対応 |
| VOLATILE | X | JSON 列を作成不可 |

照会には `->` 演算子と `JSON_EXTRACT_*` 系の関数、更新には `JSON_SET` 系の関数を使います。LOG では保存した行を更新できません。
TAG DATA の `UPDATE` では `SET` の右辺から既存の列を参照できません。どちらも入力時に JSON 文書を完成させてください。関数ごとの対応範囲は[テーブル種別ごとの JSON 対応範囲](/ja/dbms/sql/types/table-types-type-support-scope-json/)を参照してください。

### 型の選択前に確認する制約 {#restrictions-to-check-before-choosing-a-type}

| 型 | 設計時の確認事項 |
|---|---|
| `TEXT` | LOG と Standard Edition の TRANSACTION で使用できます。Standard では TEXT 値全体で `ORDER BY` と `GROUP BY` が可能です。`MODIFY COLUMN` で TEXT を VARCHAR に変更できません。 |
| `BINARY` | LOG は可変長で最大 64 MB、TAG は固定長の `BINARY(n)` で 1～32,767 バイトです。LOOKUP と VOLATILE では非対応です。 |
| `DATETIME` | 1970-01-01～2262-04-11 をナノ秒精度で保存。期限や無期限を表すため任意の遠い未来時刻を入れない。 |
| `ARRAY` | 可変長の 1 次元数値配列で、宣言上限は 1～65,536 です。配列全体の NULL と要素の NULL を区別して設計します。 |

全範囲とタイプ別対応は[データ型リファレンス](/ja/dbms/sql/types/)を基準に確認します。

<a id="constraints-defaults-condition"></a>

## 制約と既定値 {#constraints-and-defaults}

`PRIMARY KEY`、`NOT NULL`、`DEFAULT` の対応はタイプごとに異なります。TAG の `PRIMARY KEY` はタグ識別子、LOOKUP・VOLATILE・TRANSACTION の `PRIMARY KEY` は行識別と更新経路を決定します。

NULL は未知または存在しない値であり、0 や空の区間とは異なります。測定失敗を DEFAULT 0 に置き換えると、平均や正常値の判定がゆがむことがあります。`COUNT(*)` は行数、`COUNT(value)` はその列が NULL でない行数なので、標本数を報告するときは区別します。

既定値は省略入力への方針であり、妥当性検証の代わりではありません。テーブルにない制約は収集・業務アプリケーションで検証します。外部キーなど他 DBMS の制約を名前だけで対応と判断せず、 [TRANSACTION のサポート範囲](/ja/dbms/reference/support-scope-constraints/rdb/)を確認します。

`_ARRIVAL_TIME` や `_RID` などのシステム列を業務キーに使わないでください。公開されたクエリ上の意味が必要な場合だけ参照し、保存構造や生成方式には依存しません。

<a id="index-create-delete"></a>

## インデックス設計 {#index-design}

インデックスはクエリコストを下げますが、入力・保存コストを増やします。

まず代表的なクエリを書き出し、条件に一致する行の割合（選択度）を確認します。全設備の 1 か月の平均と、設備 1 台の特定の注文の照会ではアクセス方法が異なります。
フィルター列や結合列のすべてにインデックスを作成せず、`EXPLAIN` と実際の実行時間を比較して効果のあるインデックスを残します。

- 時間範囲とタグ識別子で十分な TAG クエリには、最初から追加インデックスを作りません。
- LOG でよく絞り込む列は、実際の実行計画を確認し、選択度を測定してからインデックスを検討します。
- LOOKUP・VOLATILE・TRANSACTION はキー検索と結合条件を基準に設計します。
- 長いテキストの単語検索には、そのタイプが対応する `KEYWORD` を検討します。

作成と削除の構文、対応する型は[インデックスの構文](/ja/dbms/sql/syntax/index-syntax/)を参照してください。

<a id="create-view"></a>

## VIEW の設計 {#design-a-view}

VIEW は繰り返すクエリに名前を付けますが、結果自体は保存しません。意図しない時間範囲の固定や不要な全列の読み出しを避け、元テーブル・列の変更前に依存 VIEW を確認します。

頻出の列リストや単位変換を VIEW で一貫して提供できます。ただし作成だけでデータがコピーされたり、クエリコストが下がったりするわけではありません。過去イベントと最新参照表を結合した VIEW では、参照表変更で過去の結果も変わる場合があります。
発生時点の属性が必要なら、バージョン別参照情報や元の行に記録した属性を使います。

ビューの作成、照会、削除と制限は [VIEW の構文](/ja/dbms/sql/syntax/view-syntax/)を参照してください。

## 勤務予定と実測時刻 {#schedule}

{{< dbms_since "v9.0.0" >}}

出勤予定日と開始時刻を分けて保存すると、日付ごとに探しやすくなります。現地の予約日時は 1 列に、実際に測定した瞬間は DATETIME に記録します。新しい名前を使い、同じ接続で 1 文ずつ実行してください。

```sql
CREATE LOG TABLE doc90_plan (
    id INTEGER, enabled BOOLEAN DEFAULT TRUE, work_day DATE,
    starts_at TIME(6) DEFAULT TIME '09:00',
    booked TIMESTAMP WITHOUT TIME ZONE DEFAULT LOCALTIMESTAMP,
    measured_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO doc90_plan (id, work_day) VALUES (1, DATE '2024-02-29');
INSERT INTO doc90_plan (id, enabled, starts_at) VALUES (2, 0, NULL);
INSERT INTO doc90_plan (id, starts_at) VALUES (3, TIME '08:30:00.123456789');
SELECT id, enabled, starts_at FROM doc90_plan ORDER BY id;
```

| id | enabled | starts_at |
|---|---|---|
| 1 | true | 09:00:00.000000 |
| 2 | false | NULL |
| 3 | true | 08:30:00.123457 |

1 番は省略した列に既定値を使います。2 番は明示した NULL を維持します。3 番の開始時刻は小数秒 6 桁に丸められます。

直近 6 時間の測定値を照会します。終了時刻を除くと、連続する区間の境界で行を二重に数えることを防げます。

```sql
SELECT id, measured_at FROM doc90_plan
WHERE measured_at >= NOW() - INTERVAL '6 hours' AND measured_at < NOW()
ORDER BY measured_at, id;
```

ID 順で先頭を飛ばすと 2 と 3 が返ります。実習後にテーブルを削除します。

```sql
SELECT id FROM doc90_plan ORDER BY id
OFFSET 1 ROW FETCH NEXT 2 ROWS ONLY;
```

```sql
DROP TABLE doc90_plan;
```
