using System;

namespace QuizBlitz.Api.Models
{
    public class Question : BaseEntity
    {
        public Guid QuizId { get; set; }
        public string Text { get; set; } = string.Empty;
        public int TimeLimit { get; set; } = 30;
        public int Points { get; set; } = 1000;

        // Navigation property linking back to the Quiz
        public Quiz? Quiz { get; set; }
        
        public ICollection<Answer> Answers { get; set; } = new List<Answer>();
    }
}