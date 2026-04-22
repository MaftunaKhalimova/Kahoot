using System;

namespace QuizBlitz.Api.Models
{
    public class Answer : BaseEntity
    {
        public Guid QuestionId { get; set; }
        public string Text { get; set; } = string.Empty;
        public bool IsCorrect { get; set; } = false;

        // Navigation property
        public Question? Question { get; set; }
    }
}