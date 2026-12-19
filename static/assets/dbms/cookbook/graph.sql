WITH RECURSIVE related(id) AS (
    SELECT node_id FROM M89_G_NODE WHERE kb_id = 1 AND node_id = 2
    UNION
    SELECT e.target_id FROM M89_G_EDGE e, related r
    WHERE e.kb_id = 1 AND e.state = 'APPROVED' AND e.source_id = r.id
)
SELECT n.node_id, n.label
FROM M89_G_NODE n JOIN related r ON n.node_id = r.id
WHERE n.kb_id = 1 AND n.state = 'PUBLISHED'
ORDER BY n.node_id;
