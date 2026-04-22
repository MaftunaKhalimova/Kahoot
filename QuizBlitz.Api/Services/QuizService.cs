using QuizBlitz.Api.Models;
using QuizBlitz.Api.Repositories;

namespace QuizBlitz.Api.Services
{
    public class QuizService : IQuizService
    {
        private readonly IQuizRepository _repository;

        public QuizService(IQuizRepository repository)
        {
            _repository = repository;
        }

        public async Task<IEnumerable<Quiz>> GetAllQuizzesAsync()
        {
            return await _repository.GetAllQuizzesAsync();
        }

        public async Task<Quiz> CreateQuizAsync(Quiz quiz)
        {
            return await _repository.AddQuizAsync(quiz);
        }
    }
}