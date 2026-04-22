import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import * as signalR from '@microsoft/signalr';

const COLORS = [
    { bg: 'rgb(226, 27, 60)',  shape: '▲' },
    { bg: 'rgb(19, 104, 206)', shape: '◆' },
    { bg: 'rgb(216, 158, 0)',  shape: '●' },
    { bg: 'rgb(38, 137, 12)',  shape: '■' },
];

const MEDALS = ['🥇', '🥈', '🥉'];

export default function LiveHostScreen() {
    const { pin }    = useParams();
    const location   = useLocation();
    const navigate   = useNavigate();
    const quizTitle  = location.state?.quizTitle || 'QuizBlitz Game';
    const quizId     = location.state?.quizId;

    const [conn,          setConn]          = useState(null);
    const [questions,     setQuestions]     = useState([]);
    const [players,       setPlayers]       = useState([]);   // { nickname, score, lastCorrect? }
    const [phase,         setPhase]         = useState('lobby');  // lobby|question|reveal|final
    const [currentIndex,  setCurrentIndex]  = useState(0);
    const [answeredCount, setAnsweredCount] = useState(0);

    // Load quiz
    useEffect(() => {
        if (!quizId) return;
        fetch(`http://localhost:5006/api/quizzes/${quizId}`)
            .then(r => r.json())
            .then(d => setQuestions(d.questions || []))
            .catch(console.error);
    }, [quizId]);

    // SignalR
    useEffect(() => {
        const c = new signalR.HubConnectionBuilder()
            .withUrl('http://localhost:5006/gamehub')
            .withAutomaticReconnect()
            .build();

        c.start().then(() => {
            c.invoke('JoinLobby', pin, 'Host', true);
            c.on('PlayerJoined', (nick) =>
                setPlayers(prev => [...prev, { nickname: nick, score: 0 }])
            );
            c.on('PlayerAnswered', (nick, isCorrect, newScore) =>
                setPlayers(prev => prev.map(p =>
                    p.nickname === nick ? { ...p, score: newScore, lastCorrect: isCorrect } : p
                ))
            );
            c.on('AnswerCountUpdate', (count) => setAnsweredCount(count));
        }).catch(console.error);

        setConn(c);
        return () => c.stop();
    }, [pin]);

    // ── Actions ───────────────────────────────────────────────────
    const handleStart = async () => {
        if (!conn || questions.length === 0) return;
        const questionData = questions.map(q => ({
            text: q.text,
            answers: q.answers.map(a => a.text),
            correctIndex: q.answers.findIndex(a => a.isCorrect),
            timeLimit: q.timeLimit,
            points: q.points,
        }));
        await conn.invoke('StartGame', pin, quizTitle, questionData);
        setCurrentIndex(0);
        setAnsweredCount(0);
        await conn.invoke('NextQuestion', pin, 0, 30);
        setPhase('question');
    };

    const handleShowResults = async () => {
        await conn.invoke('ShowResults', pin);
        setPhase('reveal');
    };

    const handleNext = async () => {
        const next = currentIndex + 1;
        setPlayers(prev => prev.map(p => ({ ...p, lastCorrect: undefined })));
        if (next < questions.length) {
            setCurrentIndex(next);
            setAnsweredCount(0);
            await conn.invoke('NextQuestion', pin, next, 30);
            setPhase('question');
        } else {
            await conn.invoke('EndGame', pin);
            setPhase('final');
        }
    };

    // ── Derived ───────────────────────────────────────────────────
    const cq            = questions[currentIndex] || null;
    const correctIndex  = cq ? cq.answers.findIndex(a => a.isCorrect) : -1;
    const sorted        = [...players].sort((a, b) => b.score - a.score);

    // ── Mini leaderboard (used in question + reveal phases) ───────
    const MiniLeaderboard = () => (
        <div style={{ minWidth: '200px' }}>
            <p style={{ color: '#a0aec0', fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>
                Live Scores
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {sorted.slice(0, 5).map((p, i) => (
                    <div key={i} className="leaderboard-row" style={{ padding: '8px 12px' }}>
                        <span style={{ fontSize: i < 3 ? '18px' : '13px', minWidth: '28px' }}>
                            {i < 3 ? MEDALS[i] : `#${i + 1}`}
                        </span>
                        <span className="leaderboard-name" style={{ fontSize: '14px' }}>{p.nickname}</span>
                        <span className="leaderboard-score" style={{ fontSize: '14px' }}>{p.score}</span>
                        {p.lastCorrect !== undefined && (
                            <span style={{ fontSize: '14px' }}>{p.lastCorrect ? '✅' : '❌'}</span>
                        )}
                    </div>
                ))}
                {players.length === 0 && (
                    <p style={{ color: '#4a5568', fontSize: '13px', textAlign: 'center' }}>No players yet</p>
                )}
            </div>
        </div>
    );

    // ── LOBBY ─────────────────────────────────────────────────────
    if (phase === 'lobby') return (
        <div className="join-container" style={{ justifyContent: 'flex-start', paddingTop: '24px' }}>
            <div className="bg-shape shape-1" /><div className="bg-shape shape-2" />
            <header className="app-header">
                <div className="logo-container">
                    <div className="logo-icon">⚡</div>
                    <span className="logo-text">QuizBlitz</span>
                </div>
            </header>
            <main className="main-content" style={{ width: '100%', maxWidth: '900px', flexDirection: 'column', gap: '20px' }}>
                <div className="join-card" style={{ width: '100%', textAlign: 'center' }}>
                    <p style={{ color: '#a0aec0', fontSize: '15px', marginBottom: '6px' }}>
                        Players join at <strong style={{ color: 'white' }}>localhost:5173</strong> and enter this PIN:
                    </p>
                    <div style={{ fontSize: '72px', fontWeight: '900', letterSpacing: '12px', backgroundColor: 'white', color: '#1a223e', display: 'inline-block', padding: '10px 48px', borderRadius: '16px', margin: '12px 0' }}>
                        {pin}
                    </div>
                    <p style={{ color: '#68d391', fontSize: '14px', marginTop: '6px' }}>
                        {quizTitle} · {questions.length} questions
                    </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span style={{ color: 'white', fontSize: '20px', fontWeight: 'bold' }}>
                        👤 {players.length} player{players.length !== 1 ? 's' : ''} joined
                    </span>
                    <button onClick={handleStart} className="enter-button"
                        disabled={questions.length === 0}
                        style={{ width: 'auto', padding: '14px 40px', fontSize: '18px', opacity: questions.length === 0 ? 0.4 : 1 }}>
                        {questions.length === 0 ? 'Loading…' : '▶ Start Game'}
                    </button>
                </div>

                {players.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', width: '100%' }}>
                        {players.map((p, i) => <div key={i} className="player-chip">{p.nickname}</div>)}
                    </div>
                )}
            </main>
        </div>
    );

    // ── QUESTION (active) ─────────────────────────────────────────
    if (phase === 'question') return (
        <div className="host-game-layout">
            <div className="host-topbar">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '90px' }}>
                    <span style={{ color: '#a0aec0', fontSize: '13px' }}>Q{currentIndex + 1}/{questions.length}</span>
                    <span style={{ color: '#68d391', fontSize: '12px', fontWeight: 'bold', letterSpacing: '1px' }}>PIN: {pin}</span>
                </div>
                <span style={{ color: 'white', fontWeight: 'bold', fontSize: '18px', flex: 1, textAlign: 'center' }}>
                    {cq?.text}
                </span>
                <span style={{ color: '#68d391', fontSize: '14px', fontWeight: 'bold', minWidth: '110px', textAlign: 'right' }}>
                    {answeredCount}/{players.length} answered
                </span>
            </div>

            {/* Answer grid */}
            <div className="host-answer-grid">
                {cq?.answers.map((ans, i) => (
                    <div key={i} className="host-answer-box" style={{ backgroundColor: COLORS[i].bg }}>
                        <span style={{ fontSize: '26px', opacity: 0.6 }}>{COLORS[i].shape}</span>
                        <span style={{ fontSize: '20px', fontWeight: 'bold', color: 'white', textAlign: 'center' }}>{ans.text}</span>
                    </div>
                ))}
            </div>

            {/* Progress bar */}
            <div style={{ width: '100%', height: '5px', backgroundColor: '#141a30' }}>
                <div style={{ height: '100%', backgroundColor: '#38a169', transition: 'width 0.4s ease',
                    width: players.length > 0 ? `${(answeredCount / players.length) * 100}%` : '0%' }} />
            </div>

            {/* Bottom: live leaderboard + button */}
            <div className="host-bottombar">
                <MiniLeaderboard />
                <button onClick={handleShowResults} className="enter-button"
                    style={{ width: 'auto', padding: '12px 32px', fontSize: '16px', whiteSpace: 'nowrap', alignSelf: 'flex-end' }}>
                    Show Results →
                </button>
            </div>
        </div>
    );

    // ── REVEAL ────────────────────────────────────────────────────
    if (phase === 'reveal') return (
        <div className="host-game-layout">
            <div className="host-topbar">
                <span style={{ color: '#a0aec0', fontSize: '13px', minWidth: '90px' }}>Results Q{currentIndex + 1}/{questions.length}</span>
                <span style={{ color: 'white', fontWeight: 'bold', fontSize: '18px', flex: 1, textAlign: 'center' }}>{cq?.text}</span>
            </div>

            <div className="host-answer-grid">
                {cq?.answers.map((ans, i) => {
                    const ok = i === correctIndex;
                    return (
                        <div key={i} className="host-answer-box" style={{
                            backgroundColor: COLORS[i].bg,
                            opacity: ok ? 1 : 0.3,
                            border: ok ? '4px solid white' : '4px solid transparent',
                            transform: ok ? 'scale(1.02)' : 'scale(1)',
                            transition: 'all 0.3s',
                        }}>
                            <span style={{ fontSize: '26px', opacity: 0.6 }}>{COLORS[i].shape}</span>
                            <span style={{ fontSize: '20px', fontWeight: 'bold', color: 'white', textAlign: 'center' }}>{ans.text}</span>
                            {ok && <span style={{ fontSize: '24px' }}>✓</span>}
                        </div>
                    );
                })}
            </div>

            <div className="host-bottombar">
                <MiniLeaderboard />
                <button onClick={handleNext} className="enter-button"
                    style={{ width: 'auto', padding: '14px 36px', fontSize: '17px', whiteSpace: 'nowrap', alignSelf: 'flex-end' }}>
                    {currentIndex + 1 < questions.length ? 'Next Question →' : '🏁 End Game'}
                </button>
            </div>
        </div>
    );

    // ── FINAL leaderboard ─────────────────────────────────────────
    return (
        <div className="join-container" style={{ justifyContent: 'flex-start', paddingTop: '40px' }}>
            <div className="bg-shape shape-1" /><div className="bg-shape shape-2" />
            <header className="app-header">
                <div className="logo-container">
                    <div className="logo-icon">⚡</div>
                    <span className="logo-text">QuizBlitz</span>
                </div>
            </header>
            <main className="main-content" style={{ width: '100%', maxWidth: '600px', flexDirection: 'column', gap: '20px' }}>
                <div className="join-card" style={{ width: '100%', padding: '36px' }}>
                    <div style={{ fontSize: '56px', textAlign: 'center', marginBottom: '6px' }}>🏆</div>
                    <h1 className="join-title" style={{ textAlign: 'center', marginBottom: '24px' }}>Final Results</h1>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {sorted.map((p, i) => (
                            <div key={i} className="leaderboard-row" style={{
                                padding: '14px 20px', borderRadius: '12px',
                                backgroundColor: i === 0 ? 'rgba(56,161,105,0.2)' : i === 1 ? 'rgba(214,158,0,0.1)' : 'rgba(255,255,255,0.05)',
                            }}>
                                <span style={{ fontSize: i < 3 ? '24px' : '16px', minWidth: '36px' }}>
                                    {i < 3 ? MEDALS[i] : `#${i + 1}`}
                                </span>
                                <span className="leaderboard-name" style={{ fontSize: '18px' }}>{p.nickname}</span>
                                <span className="leaderboard-score" style={{ fontSize: '18px' }}>{p.score} pts</span>
                            </div>
                        ))}
                    </div>
                    <button onClick={() => navigate('/host')} className="enter-button" style={{ marginTop: '24px' }}>
                        Back to Dashboard
                    </button>
                </div>
            </main>
        </div>
    );
}
