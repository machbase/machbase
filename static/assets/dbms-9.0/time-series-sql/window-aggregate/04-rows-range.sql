SELECT id,
       COUNT(*) OVER () AS total_rows,
       COUNT(*) OVER (PARTITION BY sensor) AS n_rows,
       COUNT(v) OVER (PARTITION BY sensor) AS n_values,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id
                    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_row,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick
                    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_tick
FROM DOC_WIN4718
ORDER BY id;
