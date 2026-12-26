using System.Collections.Concurrent;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;

// Server cuma penerus pesan (relay). Simulasi match jalan di browser host.
const int MaxMessage = 8 * 1024, MaxPeers = 40;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.SetMinimumLevel(LogLevel.Warning);
// Hosting biasanya ngasih port lewat PORT. Di rumah pakai 5000.
if (string.IsNullOrEmpty(builder.Configuration["urls"]))
    builder.WebHost.UseUrls($"http://0.0.0.0:{Environment.GetEnvironmentVariable("PORT") ?? "5000"}");

var app = builder.Build();
var lobbies = new ConcurrentDictionary<string, ConcurrentDictionary<string, Peer>>();

app.UseWebSockets(new WebSocketOptions { KeepAliveInterval = TimeSpan.FromSeconds(15) });
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions { OnPrepareResponse = c => c.Context.Response.Headers.CacheControl = "no-cache" });

app.Map("/ws", async (HttpContext ctx) =>
{
    if (!ctx.WebSockets.IsWebSocketRequest) { ctx.Response.StatusCode = 400; return; }

    // Tolak halaman dari situs lain yang nyoba nyambung ke server ini.
    var origin = ctx.Request.Headers.Origin.ToString();
    if (origin != "" && (!Uri.TryCreate(origin, UriKind.Absolute, out var o) || o.Host != ctx.Request.Host.Host)) { ctx.Response.StatusCode = 403; return; }

    var name = ctx.Request.Query["lobby"].ToString();
    if (name.Length > 24) name = name[..24];
    var lobby = lobbies.GetOrAdd(name, _ => new());
    if (lobby.Count >= MaxPeers) { ctx.Response.StatusCode = 503; return; }

    using var socket = await ctx.WebSockets.AcceptWebSocketAsync();
    var me = new Peer("p" + Guid.NewGuid().ToString("N")[..12]);
    var others = string.Join(",", lobby.Values.Select(p => $"\"{p.Id}\":{p.State}"));
    me.Send($"{{\"t\":\"hi\",\"id\":\"{me.Id}\",\"peers\":{{{others}}}}}");
    lobby[me.Id] = me;
    Broadcast(lobby, me, $"{{\"t\":\"p\",\"id\":\"{me.Id}\",\"p\":{{}}}}");

    var writer = Task.Run(async () =>
    {
        try
        {
            await foreach (var text in me.Outbox.Reader.ReadAllAsync(ctx.RequestAborted))
                await socket.SendAsync(Encoding.UTF8.GetBytes(text), WebSocketMessageType.Text, true, ctx.RequestAborted);
        }
        catch { socket.Abort(); }
    });

    try
    {
        var buffer = new byte[MaxMessage];
        while (socket.State == WebSocketState.Open)
        {
            var size = 0;
            WebSocketReceiveResult part;
            do
            {
                if (size == buffer.Length) return; // kepanjangan, putusin
                part = await socket.ReceiveAsync(new ArraySegment<byte>(buffer, size, buffer.Length - size), ctx.RequestAborted);
                size += part.Count;
            } while (!part.EndOfMessage);
            if (part.MessageType != WebSocketMessageType.Text) break;

            using var doc = JsonDocument.Parse(buffer.AsMemory(0, size));
            if (doc.RootElement.ValueKind != JsonValueKind.Object) break;
            me.State = doc.RootElement.GetRawText();
            Broadcast(lobby, me, $"{{\"t\":\"p\",\"id\":\"{me.Id}\",\"p\":{me.State}}}");
        }
    }
    catch (Exception e) when (e is WebSocketException or OperationCanceledException or JsonException) { }
    finally
    {
        lobby.TryRemove(me.Id, out _);
        me.Outbox.Writer.TryComplete();
        Broadcast(lobby, me, $"{{\"t\":\"x\",\"id\":\"{me.Id}\"}}");
        await Task.WhenAny(writer, Task.Delay(1000));
    }
});

app.Lifetime.ApplicationStarted.Register(() =>
{
    Console.WriteLine("\nForce Buy jalan. Buka salah satu alamat ini:");
    foreach (var url in app.Urls)
    {
        var port = new Uri(url.Replace("0.0.0.0", "localhost").Replace("[::]", "localhost").Replace("*", "localhost").Replace("+", "localhost")).Port;
        Console.WriteLine($"  di komputer ini : http://localhost:{port}");
        foreach (var ip in LanAddresses()) Console.WriteLine($"  dari HP (1 WiFi): http://{ip}:{port}");
    }
    Console.WriteLine("\nCtrl+C buat berhenti.");
});
app.Run();

static void Broadcast(ConcurrentDictionary<string, Peer> lobby, Peer from, string text)
{
    foreach (var p in lobby.Values) if (p != from) p.Send(text);
}

static IEnumerable<string> LanAddresses() =>
    NetworkInterface.GetAllNetworkInterfaces()
        .Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType != NetworkInterfaceType.Loopback && n.GetIPProperties().GatewayAddresses.Count > 0)
        .SelectMany(n => n.GetIPProperties().UnicastAddresses)
        .Where(a => a.Address.AddressFamily == AddressFamily.InterNetwork)
        .Select(a => a.Address.ToString()).Distinct();

sealed class Peer(string id)
{
    public string Id { get; } = id;
    public volatile string State = "{}";
    // Tiap pesan berisi keadaan lengkap, jadi yang lama boleh dibuang kalau koneksinya lemot.
    public Channel<string> Outbox { get; } = Channel.CreateBounded<string>(new BoundedChannelOptions(64) { FullMode = BoundedChannelFullMode.DropOldest });
    public void Send(string text) => Outbox.Writer.TryWrite(text);
}
