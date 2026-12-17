# Machbase 9.0 Standard Edition · SPLICE JOIN

## 한국어

14.1.8의 공통 예제와 독립된 실습입니다. 새 실습 DB에서 아래 테이블 이름이 비어 있는지 확인합니다.
생성에 실패하면 즉시 중단하고 기존 테이블에 INSERT나 DROP을 실행하지 마세요.

- 01 → 02 → 05 순으로 실행합니다. 01은 splice4719_a와 splice4719_b를 만들고
  02는 두 센서의 상태를 조회합니다. 05는 이 두 테이블만 삭제합니다.
- 03은 T4373_SPI_L, T4373_SPI_R을 사용해 원본 ID와 시각을 비교합니다.
  04는 T4373_SPP_L, T4373_SPP_R을 사용해 같은 시각의 관측을 짝짓습니다.
  두 파일은 각각 테이블 준비와 삭제를 포함하므로 별도로 실행할 수 있습니다.
- 02의 입력은 10, 13, 20, 23밀리초이고 결과의 시간 단위는 나노초입니다.
  03과 04의 입력은 나노초입니다. expected.json의 ordered가 false이면
  출력 순서를 제외하고 중복을 포함한 행 전체를 비교합니다.

## English

Use a fresh lab database. This exercise is independent of the common examples in 14.1.8.
Check that all six table names above are unused. Stop on a CREATE error and never write to or drop
an existing table. Run 01 → 02 → 05 for the two sensors. Scripts 03 (source IDs) and 04 (ties)
each create and drop their own pair of tables. Script 02 uses times of 10, 13, 20 and 23 ms and
displays nanoseconds. Scripts 03 and 04 use nanoseconds throughout. For ordered=false in
expected.json, compare rows including duplicates, ignoring display order.

## 日本語

14.1.8 の共通例とは独立した実習です。新しい実習 DB で上記6つのテーブル名が未使用か確認します。
CREATE に失敗した場合は中断し、既存テーブルを更新・削除しないでください。
センサーの例は 01 → 02 → 05 の順で実行します。03（元の ID）と 04（同時刻の観測）は
それぞれ専用テーブルを作成・削除します。02 の入力は 10、13、20、23 ミリ秒で表示はナノ秒です。
03 と 04 はナノ秒を使います。expected.json の ordered が false の場合は表示順を無視し、
重複も含めて全行を比較します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-single-key.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 05-cleanup.sql
```
