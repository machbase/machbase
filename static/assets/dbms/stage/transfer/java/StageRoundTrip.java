import com.machbase.jdbc.MachStage;
import java.io.*;
import java.nio.file.*;
import java.sql.*;
import java.util.Arrays;

public class StageRoundTrip {
    public static void main(String[] args) throws Exception {
        String url = "jdbc:machbase://" + System.getenv("MACH_HOST") + ":"
                   + System.getenv("MACH_PORT") + "/machbasedb";
        try (Connection c = DriverManager.getConnection(url, System.getenv("MACH_USER"),
                                                        System.getenv("MACHBASE_PASSWORD"))) {
            MachStage stage = c.unwrap(MachStage.class);
            Path src = Paths.get("sensor.csv"), copy = Paths.get("java-copy.csv");
            long sent = stage.putFile(src, "@~/java.csv");
            long received = stage.getFile("@~/java.csv", copy);
            if (sent != received || !Arrays.equals(Files.readAllBytes(src), Files.readAllBytes(copy)))
                throw new IOException("File mismatch");
            byte[] data = {97, 98, 99, 0, 100, 101, 102};
            try (InputStream in = new ByteArrayInputStream(data);
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                long n = stage.putStream(in, "@~/java.bin");
                long m = stage.getStream("@~/java.bin", out);
                if (n != data.length || m != n || !Arrays.equals(data, out.toByteArray()))
                    throw new IOException("Stream mismatch");
                System.out.println("OK " + sent + " " + n);
            }
        }
    }
}
