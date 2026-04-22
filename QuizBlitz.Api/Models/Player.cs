using System;

namespace QuizBlitz.Api.Models
{
    public class Player : BaseEntity
    {
        public Guid SessionId { get; set; }
        public string Nickname { get; set; } = string.Empty;
        public int TotalScore { get; set; } = 0;
        public string ConnectionId { get; set; } = string.Empty; // Essential for SignalR WebSockets

        // Navigation property
        public GameSession? Session { get; set; }
    }
}