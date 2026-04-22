using Microsoft.EntityFrameworkCore;
using QuizBlitz.Api.Models;

namespace QuizBlitz.Api.Data
{
    public class AppDbContext : DbContext
    {
        // Constructor that passes database options to the base class
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {
        }

        // These DbSets represent the actual tables in your database
        public DbSet<User> Users { get; set; }
        public DbSet<Quiz> Quizzes { get; set; }
        public DbSet<Question> Questions { get; set; }
        public DbSet<Answer> Answers { get; set; }
        public DbSet<GameSession> GameSessions { get; set; }
        public DbSet<Player> Players { get; set; }
        public DbSet<Report> Reports { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            
            // Entity Framework will automatically configure the One-to-Many 
            // relationships based on the navigation properties we added to the models!
        }
    }
}