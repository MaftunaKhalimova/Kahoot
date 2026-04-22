using System;

namespace QuizBlitz.Api.Models
{
    public abstract class BaseEntity
    {
        // All primary keys use UUIDs (Guid) for security 
        public Guid Id { get; set; } = Guid.NewGuid();
    }
}