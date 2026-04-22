using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QuizBlitz.Api.Data;
using QuizBlitz.Api.Models;
using QuizBlitz.Api.Services;

namespace QuizBlitz.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class QuizzesController : ControllerBase
    {
        private readonly IQuizService _quizService;
        private readonly AppDbContext _context;

        public QuizzesController(IQuizService quizService, AppDbContext context)
        {
            _quizService = quizService;
            _context = context;
        }

        // GET: api/quizzes
        [HttpGet]
        public async Task<ActionResult<IEnumerable<Quiz>>> GetQuizzes()
        {
            var quizzes = await _quizService.GetAllQuizzesAsync();
            return Ok(quizzes);
        }

        // GET: api/quizzes/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<Quiz>> GetQuiz(Guid id)
        {
            var quiz = await _context.Quizzes
                .Include(q => q.Questions)
                .ThenInclude(q => q.Answers)
                .FirstOrDefaultAsync(q => q.Id == id);

            if (quiz == null)
                return NotFound();

            return Ok(quiz);
        }

        // DELETE: api/quizzes/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteQuiz(Guid id)
        {
            var quiz = await _context.Quizzes.FindAsync(id);
            if (quiz == null) return NotFound();
            _context.Quizzes.Remove(quiz);
            await _context.SaveChangesAsync();
            return NoContent();
        }

        // POST: api/quizzes
        [HttpPost]
        public async Task<ActionResult<Quiz>> CreateQuiz(Quiz quiz)
        {
            var host = await _context.Users.FirstOrDefaultAsync(u => u.Role == "Host");
            if (host == null)
            {
                host = new User
                {
                    Username = "SystemHost",
                    Email = "host@quizblitz.com",
                    PasswordHash = "system",
                    Role = "Host"
                };
                _context.Users.Add(host);
                await _context.SaveChangesAsync();
            }

            quiz.HostId = host.Id;

            var created = await _quizService.CreateQuizAsync(quiz);
            return CreatedAtAction(nameof(GetQuiz), new { id = created.Id }, created);
        }
    }
}
