using QuizBlitz.Api.Models;

namespace QuizBlitz.Api.Services
{
    public interface IQuizService
    {
        Task<IEnumerable<Quiz>> GetAllQuizzesAsync();
        Task<Quiz> CreateQuizAsync(Quiz quiz);
    }
}