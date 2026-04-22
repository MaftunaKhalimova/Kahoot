using Microsoft.EntityFrameworkCore;
using QuizBlitz.Api.Data;
using QuizBlitz.Api.Repositories;
using QuizBlitz.Api.Services;
using QuizBlitz.Api.Hubs;
using QuizBlitz.Api.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers().AddJsonOptions(x =>
    x.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles);
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddSignalR();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp", policy => policy
        .WithOrigins("http://localhost:5173", "http://localhost:3000")
        .AllowAnyMethod()
        .AllowAnyHeader()
        .AllowCredentials());
});

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddScoped<IQuizRepository, QuizRepository>();
builder.Services.AddScoped<IQuizService, QuizService>();

var app = builder.Build();

// ── Seed / clean database ────────────────────────────────────────
await SeedDatabaseAsync(app);

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors("AllowReactApp");
app.MapControllers();
app.MapHub<GameHub>("/gamehub");

// ── Game session endpoints ────────────────────────────────────────
app.MapPost("/api/gamesessions/start/{quizId}", async (Guid quizId, AppDbContext db) =>
{
    var pin = new Random().Next(100000, 999999).ToString();
    var session = new GameSession
    {
        QuizId = quizId,
        PinCode = pin,
        Status = "WaitingForPlayers",
        StartedAt = DateTime.UtcNow
    };
    db.GameSessions.Add(session);
    await db.SaveChangesAsync();
    return Results.Ok(new { pinCode = pin, sessionId = session.Id });
});

app.MapGet("/api/gamesessions/checkpin/{pin}", async (string pin, AppDbContext db) =>
{
    var session = await db.GameSessions.FirstOrDefaultAsync(s => s.PinCode == pin);
    if (session == null) return Results.NotFound(new { message = "Game not found" });
    return Results.Ok(new { sessionId = session.Id, status = session.Status });
});

// ── Leaderboard endpoint (served from in-memory hub store) ────────
app.MapGet("/api/leaderboard", () =>
{
    var results = GameHub.FinalResults.Values
        .OrderByDescending(r => r.EndedAt)
        .Take(20)
        .ToList();
    return Results.Ok(results);
});

app.Run();

// ── Database seed ─────────────────────────────────────────────────
static async Task SeedDatabaseAsync(WebApplication app)
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    // Remove quizzes that have no questions, or whose questions have no answers
    var badQuizIds = await db.Quizzes
        .Where(q => !db.Questions.Any(qu => qu.QuizId == q.Id)
            || db.Questions.Any(qu => qu.QuizId == q.Id && !db.Answers.Any(a => a.QuestionId == qu.Id)))
        .Select(q => q.Id)
        .ToListAsync();

    if (badQuizIds.Count > 0)
    {
        db.Quizzes.RemoveRange(db.Quizzes.Where(q => badQuizIds.Contains(q.Id)));
        await db.SaveChangesAsync();
    }

    // Add demo quiz only if no valid quizzes exist
    bool hasQuizzes = await db.Quizzes.AnyAsync();
    if (hasQuizzes) return;

    // Ensure there is a host user
    var host = await db.Users.FirstOrDefaultAsync(u => u.Role == "Host");
    if (host == null)
    {
        host = new User { Username = "SystemHost", Email = "host@quizblitz.com", PasswordHash = "demo", Role = "Host" };
        db.Users.Add(host);
        await db.SaveChangesAsync();
    }

    var demo = new Quiz
    {
        HostId = host.Id,
        Title = "World Knowledge — 10 Questions",
        IsPublished = true,
        Questions = new List<Question>
        {
            MakeQ("What is the capital of France?",          20, 1000, "Paris",              "London",    "Berlin",           "Rome"),
            MakeQ("How many planets are in our solar system?", 20, 1000, "8",                "7",         "9",                "10"),
            MakeQ("What is the largest ocean on Earth?",     20, 1000, "Pacific Ocean",     "Atlantic",  "Indian Ocean",     "Arctic Ocean"),
            MakeQ("In what year did World War II end?",      20, 1000, "1945",              "1944",      "1943",             "1946"),
            MakeQ("What is the chemical symbol for Gold?",   20, 1000, "Au",                "Ag",        "Fe",               "Cu"),
            MakeQ("How many sides does a hexagon have?",     20, 1000, "6",                 "5",         "7",                "8"),
            MakeQ("Which planet is known as the Red Planet?",20, 1000, "Mars",              "Venus",     "Jupiter",          "Saturn"),
            MakeQ("Who painted the Mona Lisa?",              20, 1000, "Leonardo da Vinci", "Michelangelo","Raphael",        "Van Gogh"),
            MakeQ("What is the fastest land animal?",        20, 1000, "Cheetah",           "Lion",      "Leopard",          "Horse"),
            MakeQ("In which country is the Great Wall?",     20, 1000, "China",             "Japan",     "India",            "Mongolia"),
        }
    };

    db.Quizzes.Add(demo);
    await db.SaveChangesAsync();
}

static Question MakeQ(string text, int time, int pts, string correct, string a2, string a3, string a4) =>
    new Question
    {
        Text = text,
        TimeLimit = time,
        Points = pts,
        Answers = new List<Answer>
        {
            new Answer { Text = correct, IsCorrect = true },
            new Answer { Text = a2,      IsCorrect = false },
            new Answer { Text = a3,      IsCorrect = false },
            new Answer { Text = a4,      IsCorrect = false },
        }
    };
