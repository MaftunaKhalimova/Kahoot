using System;

namespace QuizBlitz.Api.Models
{
    public class Report : BaseEntity
    {
        public Guid SessionId { get; set; }
        public string ReportType { get; set; } = string.Empty;
        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        // Navigation property
        public GameSession? Session { get; set; }
    }
}