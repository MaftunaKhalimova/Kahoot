using System;
using System.Collections.Generic;

namespace QuizBlitz.Api.Models
{
    public class GameSession : BaseEntity
    {
        public Guid QuizId { get; set; }
        public string PinCode { get; set; } = string.Empty;
        public string Status { get; set; } = "Waiting"; // Waiting | Active | Ended
        public DateTime StartedAt { get; set; } = DateTime.UtcNow;

        // Navigation properties
        public Quiz? Quiz { get; set; }
        public ICollection<Player> Players { get; set; } = new List<Player>();
    }
}