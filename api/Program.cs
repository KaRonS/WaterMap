using Npgsql;

var builder = WebApplication.CreateBuilder(args);

var password = Environment.GetEnvironmentVariable("DB_PASSWORD");
if (String.IsNullOrWhiteSpace(password))
{
    throw new InvalidOperationException("DB_PASSWORD is not set");
}
var datasource = NpgsqlDataSource.Create(
    $"Host=localhost;Port=5432;Database=water;Username=water;Password={password}"
);
builder.Services.AddSingleton(datasource);

builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins("http://localhost:3000").AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();
app.UseCors();

app.MapGet("/gauges/nearby", async (
    NpgsqlDataSource db, double lat, double lon, double radiusKm = 50, int limit = 10) =>
{
    const string sql = """
        SELECT g.site_code, g.name, ST_Y(g.geom), ST_X(g.geom),
               ST_Distance(g.geom::geography,
                   ST_SetSRID(ST_MakePoint(@lon, @lat), 4326)::geography) / 1000 AS km
        FROM gauges g
        WHERE ST_DWithin(g.geom::geography,
                   ST_SetSRID(ST_MakePoint(@lon, @lat), 4326)::geography, @radius)
        ORDER BY km
        LIMIT @limit
        """;

    await using var cmd = db.CreateCommand(sql);
    cmd.Parameters.AddWithValue("lat", lat);
    cmd.Parameters.AddWithValue("lon", lon);
    cmd.Parameters.AddWithValue("radius", radiusKm * 1000);
    cmd.Parameters.AddWithValue("limit", limit);

    var results = new List<object>();
    await using var reader = await cmd.ExecuteReaderAsync();
    while (await reader.ReadAsync())
    {
        results.Add(new
        {
            siteCode = reader.GetString(0),
            name = reader.GetString(1),
            lat = reader.GetDouble(2),
            lon = reader.GetDouble(3),
            km = Math.Round(reader.GetDouble(4), 1),
        });
    }
    return Results.Ok(results);
});

app.MapGet("/gauges/{siteCode}/readings", async (
    NpgsqlDataSource db, string siteCode, int hours = 24) =>
{
    const string sql = """
        SELECT read_at, flow_cfs
        FROM readings
        WHERE site_code = @code
          AND read_at > now() - make_interval(hours => @hours)
        ORDER BY read_at
        """;

    await using var cmd = db.CreateCommand(sql);
    cmd.Parameters.AddWithValue("code", siteCode);
    cmd.Parameters.AddWithValue("hours", hours);

    var results = new List<object>();
    await using var reader = await cmd.ExecuteReaderAsync();
    while (await reader.ReadAsync())
    {
        results.Add(new
        {
            readAt = reader.GetFieldValue<DateTimeOffset>(0),
            flowCfs = reader.GetDouble(1),
        });
    }
    return Results.Ok(results);
});

app.Run();
