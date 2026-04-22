using Microsoft.AspNetCore.SignalR;
using System.Collections.Concurrent;

namespace QuizBlitz.Api.Hubs
{
    public class GameHub : Hub
    {
        // connectionId → player
        private static readonly ConcurrentDictionary<string, PlayerSession> _players = new();
        // pin → questions (server-side only, correct index never sent to clients)
        private static readonly ConcurrentDictionary<string, List<QuestionData>> _gameQuestions = new();
        // pin → current question index (-1 = not started)
        private static readonly ConcurrentDictionary<string, int> _currentQuestionIndex = new();
        // pin → UTC time question was sent (for remaining-time calculation on late join)
        private static readonly ConcurrentDictionary<string, DateTime> _questionStartTimes = new();
        // pin → set of connectionIds that answered this round
        private static readonly ConcurrentDictionary<string, ConcurrentDictionary<string, bool>> _answeredThisRound = new();
        // pin → quiz title (stored when StartGame is called)
        private static readonly ConcurrentDictionary<string, string> _gameTitles = new();

        // Public: read by the /api/leaderboard endpoint in Program.cs
        public static readonly ConcurrentDictionary<string, GameResult> FinalResults = new();

        // ── 1. Join lobby ─────────────────────────────────────────
        public async Task JoinLobby(string pin, string nickname, bool isHost = false)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, pin);

            if (!isHost)
            {
                var player = new PlayerSession
                {
                    ConnectionId = Context.ConnectionId,
                    Nickname = nickname,
                    Score = 0,
                    Pin = pin
                };
                _players[Context.ConnectionId] = player;

                await Clients.Group(pin).SendAsync("PlayerJoined", nickname);

                // Late-join: game already running → send current question with remaining time
                if (_currentQuestionIndex.TryGetValue(pin, out var qIdx) && qIdx >= 0 &&
                    _gameQuestions.TryGetValue(pin, out var qs) && qIdx < qs.Count)
                {
                    var q = qs[qIdx];
                    int remaining = q.TimeLimit;
                    if (_questionStartTimes.TryGetValue(pin, out var startedAt))
                        remaining = Math.Max(0, q.TimeLimit - (int)(DateTime.UtcNow - startedAt).TotalSeconds);

                    await Clients.Caller.SendAsync("GameStarted");
                    await Clients.Caller.SendAsync("ReceiveQuestion", qIdx, remaining, q.Text, q.Answers);
                }
            }
            else
            {
                await Clients.Caller.SendAsync("HostConnected", "Host connected to lobby " + pin);
            }
        }

        // ── 2. Start game ─────────────────────────────────────────
        public async Task StartGame(string pin, string quizTitle, List<QuestionData> questions)
        {
            _gameQuestions[pin] = questions;
            _currentQuestionIndex[pin] = -1;
            _gameTitles[pin] = quizTitle;
            await Clients.Group(pin).SendAsync("GameStarted");
        }

        // ── 3. Push next question ─────────────────────────────────
        public async Task NextQuestion(string pin, int questionIndex, int timeLimit)
        {
            _currentQuestionIndex[pin] = questionIndex;
            _questionStartTimes[pin] = DateTime.UtcNow;
            _answeredThisRound[pin] = new ConcurrentDictionary<string, bool>();

            if (_gameQuestions.TryGetValue(pin, out var questions) && questionIndex < questions.Count)
            {
                var q = questions[questionIndex];
                await Clients.Group(pin).SendAsync("ReceiveQuestion", questionIndex, q.TimeLimit, q.Text, q.Answers);
            }
        }

        // ── 4. Player submits answer ──────────────────────────────
        public async Task SubmitAnswer(string pin, int answerIndex, int timeRemaining)
        {
            if (!_players.TryGetValue(Context.ConnectionId, out var player)) return;

            var answered = _answeredThisRound.GetOrAdd(pin, new ConcurrentDictionary<string, bool>());
            if (!answered.TryAdd(Context.ConnectionId, true)) return; // no double submit

            bool isCorrect = false;
            if (_gameQuestions.TryGetValue(pin, out var questions) &&
                _currentQuestionIndex.TryGetValue(pin, out var qIndex) &&
                qIndex >= 0 && qIndex < questions.Count)
            {
                var q = questions[qIndex];
                isCorrect = answerIndex == q.CorrectIndex;
                if (isCorrect)
                {
                    // Score = full points when instant, down to 50% at time-zero
                    int gained = q.Points / 2 + (int)((q.Points / 2.0) * timeRemaining / q.TimeLimit);
                    player.Score += gained;
                }
            }

            await Clients.Caller.SendAsync("AnswerResult", isCorrect, player.Score);
            await Clients.Group(pin).SendAsync("PlayerAnswered", player.Nickname, isCorrect, player.Score);

            int total = _players.Values.Count(p => p.Pin == pin);
            await Clients.Group(pin).SendAsync("AnswerCountUpdate", answered.Count, total);
        }

        // ── 5. Host reveals correct answer ────────────────────────
        public async Task ShowResults(string pin)
        {
            if (_gameQuestions.TryGetValue(pin, out var questions) &&
                _currentQuestionIndex.TryGetValue(pin, out var qIndex) &&
                qIndex >= 0 && qIndex < questions.Count)
            {
                await Clients.Group(pin).SendAsync("RevealAnswer", questions[qIndex].CorrectIndex);
            }
        }

        // ── 6. End game ───────────────────────────────────────────
        public async Task EndGame(string pin)
        {
            var players = _players.Values.Where(p => p.Pin == pin)
                .OrderByDescending(p => p.Score)
                .Select((p, i) => new LeaderboardEntry { Rank = i + 1, Nickname = p.Nickname, Score = p.Score })
                .ToList();

            FinalResults[pin] = new GameResult
            {
                Pin = pin,
                QuizTitle = _gameTitles.TryGetValue(pin, out var t) ? t : "Quiz",
                EndedAt = DateTime.UtcNow,
                Players = players
            };

            // Cleanup
            _gameQuestions.TryRemove(pin, out _);
            _currentQuestionIndex.TryRemove(pin, out _);
            _questionStartTimes.TryRemove(pin, out _);
            _answeredThisRound.TryRemove(pin, out _);
            _gameTitles.TryRemove(pin, out _);

            await Clients.Group(pin).SendAsync("GameEnded", players);
        }

        public override Task OnDisconnectedAsync(Exception? exception)
        {
            _players.TryRemove(Context.ConnectionId, out _);
            return base.OnDisconnectedAsync(exception);
        }
    }

    // ── DTOs ──────────────────────────────────────────────────────
    public class QuestionData
    {
        public string Text { get; set; } = string.Empty;
        public List<string> Answers { get; set; } = new();
        public int CorrectIndex { get; set; }
        public int TimeLimit { get; set; } = 20;
        public int Points { get; set; } = 1000;
    }

    public class PlayerSession
    {
        public string ConnectionId { get; set; } = string.Empty;
        public string Nickname { get; set; } = string.Empty;
        public int Score { get; set; }
        public string Pin { get; set; } = string.Empty;
    }

    public class LeaderboardEntry
    {
        public int Rank { get; set; }
        public string Nickname { get; set; } = string.Empty;
        public int Score { get; set; }
    }

    public class GameResult
    {
        public string Pin { get; set; } = string.Empty;
        public string QuizTitle { get; set; } = string.Empty;
        public DateTime EndedAt { get; set; }
        public List<LeaderboardEntry> Players { get; set; } = new();
    }
}
