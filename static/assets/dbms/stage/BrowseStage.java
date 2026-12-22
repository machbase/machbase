import java.sql.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Scanner;

/** Run after registering the sample list-lab.zip directory as SYS.LIST_LAB. */
public class BrowseStage {
    private static final int PAGE_SIZE = 2;

    // Only the fixed sample's paths are used. Keep the stage owner in every query.
    private static String path(String relative) {
        return "'@SYS.LIST_LAB/" + relative.replace("'", "''") + "'";
    }

    private static void preview(Statement st, String relative) throws SQLException {
        if (!relative.endsWith(".csv")) {
            System.out.println("Preview is available for sample CSV files only.");
            return;
        }
        String sql = "SELECT NAME, VALUE FROM READ(" + path(relative)
                   + ", 'header=true') ORDER BY NAME, TIME LIMIT 10";
        try (ResultSet rs = st.executeQuery(sql)) {
            while (rs.next()) {
                System.out.println(rs.getString("NAME") + "  " + rs.getDouble("VALUE"));
            }
        }
    }

    public static void main(String[] args) throws SQLException {
        String host = System.getenv().getOrDefault("MACH_HOST", "127.0.0.1");
        String port = System.getenv().getOrDefault("MACH_PORT", "5656");
        String url = "jdbc:machbase://" + host + ":" + port + "/machbasedb";
        try (Connection conn = DriverManager.getConnection(
                 url, System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
             Statement st = conn.createStatement();
             Scanner input = new Scanner(System.in)) {
            String folder = "";
            int offset = 0;
            while (true) {
                System.out.println(path(folder) + "  OFFSET " + offset);
                String sql = "SELECT RELATIVE_PATH, ENTRY_TYPE FROM " + path(folder)
                           + " ORDER BY ENTRY_TYPE, RELATIVE_PATH LIMIT " + (PAGE_SIZE + 1)
                           + " OFFSET " + offset;
                List<String> paths = new ArrayList<>();
                boolean more = false;
                try (ResultSet rs = st.executeQuery(sql)) {
                    while (rs.next()) {
                        if (paths.size() == PAGE_SIZE) {
                            more = true;
                            break;
                        }
                        String relative = rs.getString("RELATIVE_PATH");
                        paths.add(relative);
                        System.out.printf("%d  %-9s  %s%n", paths.size(),
                                          rs.getString("ENTRY_TYPE"), relative);
                    }
                }
                if (paths.isEmpty()) System.out.println("(empty)");
                System.out.print("Number: open   " + (more ? "n: next   " : "")
                        + (offset > 0 ? "p: previous   " : "")
                        + (!folder.isEmpty() ? "u: up   " : "") + "q: quit > ");
                if (!input.hasNextLine()) break;
                String choice = input.nextLine().trim();
                if ("q".equals(choice)) break;
                if ("n".equals(choice) && more) {
                    offset += PAGE_SIZE;
                } else if ("p".equals(choice) && offset > 0) {
                    offset -= PAGE_SIZE;
                } else if ("u".equals(choice) && !folder.isEmpty()) {
                    folder = folder.substring(0, folder.lastIndexOf('/', folder.length() - 2) + 1);
                    offset = 0;
                } else if (choice.matches("[12]") && Integer.parseInt(choice) <= paths.size()) {
                    String relative = paths.get(Integer.parseInt(choice) - 1);
                    if (relative.endsWith("/")) {
                        // RELATIVE_PATH already includes every parent below the stage root.
                        folder = relative;
                        offset = 0;
                    } else {
                        preview(st, relative);
                    }
                }
            }
        }
    }
}
