SELECT CASE WHEN b.t IS NULL OR a.t >= b.t THEN TO_TIMESTAMP(a.t)
            ELSE TO_TIMESTAMP(b.t) END AS event_ns,
       TO_TIMESTAMP(a.t) AS a_ns, a.v AS a_val,
       TO_TIMESTAMP(b.t) AS b_ns, b.v AS b_val
FROM splice4719_a a TIMESTAMP(t)
SPLICE JOIN splice4719_b b TIMESTAMP(t) ON a.k = b.k
ORDER BY event_ns;
