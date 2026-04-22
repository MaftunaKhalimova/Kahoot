using QuizBlitz.Api.Models;

namespace QuizBlitz.Api.Repositories
{
    public interface IQuizRepository
    {
        Task<IEnumerable<Quiz>> GetAllQuizzesAsync();
        Task<Quiz> AddQuizAsync(Quiz quiz);
    }
}