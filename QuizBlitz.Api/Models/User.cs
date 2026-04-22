using System;
using System.Collections.Generic;

namespace QuizBlitz.Api.Models
{
    public class User : BaseEntity
    {
        public string Username { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty; // Admin | Host | Player

        public ICollection<Quiz> Quizzes { get; set; } = new List<Quiz>();
    }
}