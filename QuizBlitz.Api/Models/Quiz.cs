using System;
using System.Collections.Generic;

namespace QuizBlitz.Api.Models
{
    public class Quiz : BaseEntity
    {
        public Guid HostId { get; set; }
        public string Title { get; set; } = string.Empty;
        public bool IsPublished { get; set; } = false;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // We add a '?' to make it clear this can be empty before it is loaded from the database
        public User? Host { get; set; } 
        public ICollection<Question> Questions { get; set; } = new List<Question>();
    }
}