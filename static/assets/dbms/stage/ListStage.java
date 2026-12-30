import java.sql.*;

public class ListStage {
    public static void main(String[] args) throws SQLException {
        String host = System.getenv().getOrDefault("MACH_HOST", "127.0.0.1");
        String port = System.getenv().getOrDefault("MACH_PORT", "5656");
        String url = "jdbc:machbase://" + host + ":" + port + "/machbasedb";
        try (Connection conn = DriverManager.getConnection(
                 url, System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
             Statement st = conn.createStatement()) {
            String after = "";
            while (true) {
                String sql = "SELECT RELATIVE_PATH, SIZE_BYTES "
                        + "FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true') "
                        + "WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'logs%'"
                        + after + " ORDER BY RELATIVE_PATH LIMIT 2";
                int count = 0;
                String last = null;
                try (ResultSet rs = st.executeQuery(sql)) {
                    while (rs.next()) {
                        last = rs.getString("RELATIVE_PATH");
                        System.out.println(last + "  " + rs.getLong("SIZE_BYTES"));
                        count++;
                    }
                }
                if (count < 2) break;
                after = " AND RELATIVE_PATH > '" + last.replace("'", "''") + "'";
            }
        }
    }
}
