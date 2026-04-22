import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, Link, useLocation } from 'react-router-dom';
import CreateQuizPage from './CreateQuizPage';
import LiveHostScreen from './LiveHostScreen';
import PlayGamePage from './PlayGamePage';
import './App.css';

const MEDALS = ['🥇', '🥈', '🥉'];

// ── Join Game (main page) ─────────────────────────────────────────
function JoinGamePage() {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    if (pin.length !== 6) { setError('Please enter a 6-digit PIN'); return; }
    try {
      const res = await fetch(`http://localhost:5006/api/gamesessions/checkpin/${pin}`);
      if (res.ok) navigate('/nickname', { state: { pin } });
      else setError("We didn't recognize that game PIN. Please check and try again.");
    } catch {
      setError('Cannot connect to server. Is the API running?');
    }
  };

  const [activeFeature, setActiveFeature] = useState('Multiplayer');
  const featureDetails = {
    'Real-time':   'Zero-delay syncing with real-time WebSocket questions.',
    'Multiplayer': 'Compete live against other players simultaneously.',
    'Leaderboards':'Climb to the top of the dynamic global ranking board.',
  };

  return (
    <div className="join-container">
      <div className="bg-shape shape-1" /><div className="bg-shape shape-2" />

      <header className="app-header" style={{ justifyContent: 'space-between', padding: '30px 40px' }}>
        <div className="logo-container">
          <div className="logo-icon">⚡</div>
          <span className="logo-text">QuizBlitz</span>
        </div>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
          <Link to="/leaderboard" style={{ color: '#a0aec0', textDecoration: 'none', fontSize: '14px', fontWeight: 'bold' }}>🏆 Leaderboard</Link>
          <Link to="/host"        style={{ color: '#a0aec0', textDecoration: 'none', fontSize: '14px', fontWeight: 'bold' }}>Host Login →</Link>
        </div>
      </header>

      <main className="main-content">
        <div className="join-card">
          <h1 className="join-title">Join the Game</h1>
          <p className="join-subtitle">Enter the 6-digit code shown on screen</p>
          <form className="join-form" onSubmit={handleJoin}>
            <input type="text" className="pin-input" placeholder="Game PIN"
              maxLength="6" value={pin}
              onChange={e => setPin(e.target.value.replace(/\D/g, ''))} />
            {error && <p style={{ color: '#fc8181', marginBottom: '15px', fontWeight: 'bold' }}>{error}</p>}
            <button type="submit" className="enter-button">Enter →</button>
          </form>
          <div className="online-counter">
            <span className="user-icon">👤</span> Live multiplayer
          </div>
        </div>
      </main>

      <div className="feature-info-toast"><p>{featureDetails[activeFeature]}</p></div>

      <footer className="features-footer">
        {['Real-time', 'Multiplayer', 'Leaderboards'].map(f => (
          <button key={f} type="button"
            className={`feature-item ${activeFeature === f ? 'active' : ''}`}
            onClick={() => setActiveFeature(f)}>
            <span className="feature-icon">{f === 'Real-time' ? '⚡' : f === 'Multiplayer' ? '👥' : '🏆'}</span>
            <span className="feature-text">{f}</span>
          </button>
        ))}
      </footer>
    </div>
  );
}

// ── Nickname page ─────────────────────────────────────────────────
function NicknamePage() {
  const [nickname, setNickname] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const pin = location.state?.pin;

  const handleJoin = (e) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    navigate('/waitingroom', { state: { nickname: nickname.trim(), pin } });
  };

  return (
    <div className="join-container">
      <div className="bg-shape shape-1" /><div className="bg-shape shape-2" />
      <header className="app-header">
        <div className="logo-container">
          <div className="logo-icon">⚡</div>
          <span className="logo-text">QuizBlitz</span>
        </div>
      </header>
      <main className="main-content">
        <div className="join-card">
          <h1 className="join-title">Choose a Nickname</h1>
          <p className="join-subtitle">How should other players see you?</p>
          <form className="join-form" onSubmit={handleJoin}>
            <input type="text" className="pin-input" placeholder="Your nickname"
              maxLength="15" value={nickname}
              onChange={e => setNickname(e.target.value)}
              style={{ letterSpacing: 'normal' }} autoFocus />
            <button type="submit" className="enter-button">Join Game →</button>
          </form>
        </div>
      </main>
    </div>
  );
}

// ── Host Dashboard ────────────────────────────────────────────────
function HostDashboard() {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = () =>
    fetch('http://localhost:5006/api/quizzes')
      .then(r => r.json())
      .then(d => { setQuizzes(d); setLoading(false); })
      .catch(console.error);

  useEffect(() => { load(); }, []);

  const startGame = async (quizId, quizTitle) => {
    try {
      const res = await fetch(`http://localhost:5006/api/gamesessions/start/${quizId}`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        navigate(`/live-host/${data.pinCode}`, { state: { quizTitle, quizId } });
      }
    } catch { alert('Failed to start game'); }
  };

  const deleteQuiz = async (quizId) => {
    if (!window.confirm('Delete this quiz?')) return;
    try {
      await fetch(`http://localhost:5006/api/quizzes/${quizId}`, { method: 'DELETE' });
      setQuizzes(prev => prev.filter(q => q.id !== quizId));
    } catch { alert('Failed to delete'); }
  };

  return (
    <div className="join-container" style={{ justifyContent: 'flex-start', paddingTop: '20px' }}>
      <div className="bg-shape shape-1" /><div className="bg-shape shape-2" />
      <header className="app-header" style={{ justifyContent: 'space-between', padding: '24px 40px' }}>
        <div className="logo-container">
          <div className="logo-icon">⚡</div>
          <span className="logo-text">QuizBlitz</span>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <Link to="/leaderboard" style={{ color: '#a0aec0', textDecoration: 'none', fontSize: '14px', fontWeight: 'bold' }}>🏆 Leaderboard</Link>
          <Link to="/" style={{ color: '#a0aec0', textDecoration: 'none', fontSize: '14px', fontWeight: 'bold' }}>← Back</Link>
        </div>
      </header>

      <main className="main-content" style={{ width: '100%', maxWidth: '820px', flexDirection: 'column', padding: '0 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', width: '100%' }}>
          <h1 className="join-title" style={{ margin: 0 }}>Host Dashboard</h1>
          <Link to="/create-quiz" className="enter-button"
            style={{ width: 'auto', padding: '10px 22px', fontSize: '15px', textDecoration: 'none' }}>
            + Create Quiz
          </Link>
        </div>

        {loading ? <p style={{ color: '#a0aec0' }}>Loading…</p> : (
          <div style={{ display: 'grid', gap: '14px', width: '100%' }}>
            {quizzes.map(quiz => {
              const qCount  = quiz.questions?.length ?? 0;
              const canStart = qCount > 0;
              return (
                <div key={quiz.id} className="join-card"
                  style={{ width: '100%', padding: '20px 26px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px' }}>
                  <div style={{ flex: 1 }}>
                    <h2 style={{ margin: 0, fontSize: '20px', color: 'white' }}>{quiz.title}</h2>
                    <span style={{ fontSize: '12px', color: canStart ? '#68d391' : '#fc8181', marginTop: '3px', display: 'block' }}>
                      {canStart ? `${qCount} question${qCount !== 1 ? 's' : ''}` : 'No questions — delete and recreate'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <button onClick={() => deleteQuiz(quiz.id)}
                      style={{ background: 'transparent', border: '1px solid #4a5568', color: '#fc8181', borderRadius: '10px', padding: '8px 14px', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold' }}>
                      🗑
                    </button>
                    <button onClick={() => canStart && startGame(quiz.id, quiz.title)}
                      className="enter-button"
                      style={{ width: 'auto', padding: '10px 22px', fontSize: '15px', margin: 0, opacity: canStart ? 1 : 0.4, cursor: canStart ? 'pointer' : 'not-allowed' }}>
                      ▶ Start
                    </button>
                  </div>
                </div>
              );
            })}
            {quizzes.length === 0 && <p style={{ color: '#a0aec0' }}>No quizzes yet. Create one!</p>}
          </div>
        )}
      </main>
    </div>
  );
}

// ── Leaderboard page ──────────────────────────────────────────────
function LeaderboardPage() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('http://localhost:5006/api/leaderboard')
      .then(r => r.json())
      .then(d => { setResults(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="join-container" style={{ justifyContent: 'flex-start', paddingTop: '24px' }}>
      <div className="bg-shape shape-1" /><div className="bg-shape shape-2" />
      <header className="app-header" style={{ justifyContent: 'space-between', padding: '24px 40px' }}>
        <div className="logo-container">
          <div className="logo-icon">⚡</div>
          <span className="logo-text">QuizBlitz</span>
        </div>
        <Link to="/" style={{ color: '#a0aec0', textDecoration: 'none', fontSize: '14px', fontWeight: 'bold' }}>← Back</Link>
      </header>

      <main className="main-content" style={{ width: '100%', maxWidth: '700px', flexDirection: 'column', gap: '20px' }}>
        <h1 className="join-title" style={{ textAlign: 'center' }}>🏆 Leaderboard</h1>

        {loading && <p style={{ color: '#a0aec0', textAlign: 'center' }}>Loading…</p>}
        {!loading && results.length === 0 && (
          <div className="join-card" style={{ textAlign: 'center', padding: '40px' }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>🎮</div>
            <p style={{ color: '#a0aec0', fontSize: '18px' }}>No completed games yet.</p>
            <p style={{ color: '#4a5568', fontSize: '14px', marginTop: '8px' }}>Finish a game and results will appear here!</p>
          </div>
        )}

        {results.map((game, gi) => (
          <div key={gi} className="join-card" style={{ width: '100%', padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h2 style={{ color: 'white', margin: 0, fontSize: '18px' }}>{game.quizTitle}</h2>
                <span style={{ color: '#4a5568', fontSize: '12px' }}>
                  {new Date(game.endedAt).toLocaleString()} · PIN {game.pin}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {game.players.map((p, i) => (
                <div key={i} className="leaderboard-row" style={{
                  padding: '12px 16px', borderRadius: '10px',
                  backgroundColor: i === 0 ? 'rgba(56,161,105,0.2)' : i === 1 ? 'rgba(214,158,0,0.1)' : i === 2 ? 'rgba(205,127,50,0.1)' : 'rgba(255,255,255,0.04)',
                }}>
                  <span style={{ fontSize: i < 3 ? '22px' : '14px', minWidth: '34px' }}>
                    {i < 3 ? MEDALS[i] : `#${i + 1}`}
                  </span>
                  <span className="leaderboard-name" style={{ fontSize: '16px' }}>{p.nickname}</span>
                  <span className="leaderboard-score" style={{ fontSize: '16px' }}>{p.score} pts</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}

// ── Router ────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"            element={<JoinGamePage />} />
        <Route path="/nickname"    element={<NicknamePage />} />
        <Route path="/waitingroom" element={<PlayGamePage />} />
        <Route path="/host"        element={<HostDashboard />} />
        <Route path="/create-quiz" element={<CreateQuizPage />} />
        <Route path="/live-host/:pin" element={<LiveHostScreen />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
      </Routes>
    </BrowserRouter>
  );
}
