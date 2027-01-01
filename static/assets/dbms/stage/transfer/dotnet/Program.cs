using Mach.Data.MachClient;
using System.Data.Common;

static string Env(string key) => Environment.GetEnvironmentVariable(key)
    ?? throw new ArgumentException("Missing " + key);
var settings = new DbConnectionStringBuilder {
    ["DSN"] = Env("MACH_HOST"), ["PORT_NO"] = Env("MACH_PORT"),
    ["UID"] = Env("MACH_USER"), ["PWD"] = Env("MACHBASE_PASSWORD"),
    ["Protocol"] = "4.0"
};
using var conn = new MachConnection(settings.ConnectionString);
conn.Open();
long sent = conn.PutFile("sensor.csv", "@~/dotnet.csv");
long received = conn.GetFile("@~/dotnet.csv", "dotnet-copy.csv");
if (sent != received || !File.ReadAllBytes("sensor.csv").SequenceEqual(File.ReadAllBytes("dotnet-copy.csv")))
    throw new IOException("File mismatch");
byte[] data = {97, 98, 99, 0, 100, 101, 102};
using var input = new MemoryStream(data);
using var output = new MemoryStream();
long n = conn.PutStream(input, "@~/dotnet.bin");
long m = conn.GetStream("@~/dotnet.bin", output);
if (n != data.Length || m != n || !data.SequenceEqual(output.ToArray()))
    throw new IOException("Stream mismatch");
Console.WriteLine($"OK {sent} {n}");
