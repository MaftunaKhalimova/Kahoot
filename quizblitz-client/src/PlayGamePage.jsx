import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import * as signalR from '@microsoft/signalr';

const ANSWERS = [
    { color: 'rgb(226, 27, 60)',  shape: '▲' },
    { color: 'rgb(19, 104, 206)', shape: '◆' },
    { color: 'rgb(216, 158, 0)',  shape: '●' },
    { color: 'rgb(38, 137, 12)',  shape: '■' },
];

export default function PlayGamePage() {
    const location = useLocation();
    const navigate = useNavigate();
    const pin      = location.state?.pin;
    const nickname = location.state?.nickname;

    const connRef = useRef(null);   // stable ref so handlers don't go stale

    const [gameState,        setGameState]        = useState('waiting');
    const [questionText,     setQuestionText]      = useState('');
    const [answerChoices,    setAnswerChoices]     = useState([]);
    const [timeLeft,         setTimeLeft]          = useState(0);
    const [totalTime,        setTotalTime]         = useState(30);
    const [submittedIndex,   setSubmittedIndex]    = useState(-1);
    const [isCorrect,        setIsCorrect]         = useState(null);
    const [score,            setScore]             = useState(0);
    const [scoreGain,        setScoreGain]         = useState(0);
    const [correctIndex,     setCorrectIndex]      = useState(-1);
    const [leaderboard,      setLeaderboard]       = useState([]);

    useEffect(() => {
        if (!pin || !nickname) { navigate('/'); return; }

        const conn = new signalR.HubConnectionBuilder()
            .withUrl('http://localhost:5006/gamehub')
            .withAutomaticReconnect()
            .build();

        connRef.current = conn;

        conn.start().then(() => {
            // Register ALL handlers BEFORE joining so late-joiners don't miss events
            conn.on('GameStarted', () => setGameState('getReady'));

            conn.on('ReceiveQuestion', (_idx, timeLimit, text, answers) => {
                setQuestionText(text);
                setAnswerChoices(answers);
                setTimeLeft(timeLimit);
                setTotalTime(timeLimit);
                setSubmittedIndex(-1);
                setIsCorrect(null);
                setCorrectIndex(-1);
                setScoreGain(0);
                setGameState('playing');
            });

            conn.on('AnswerResult', (correct, newScore) => {
                setIsCorrect(correct);
                setScore(prev => {
                    setScoreGain(newScore - prev);
                    return newScore;
                });
                // Stay in 'submitted' — wait for host to reveal
            });

            conn.on('RevealAnswer', (cIndex) => {
                setCorrectIndex(cIndex);
                setGameState('reveal');
            });

            conn.on('GameEnded', (board) => {
                setLeaderboard(board || []);
                setGameState('ended');
            });

            // Join AFTER all handlers are set up
            conn.invoke('JoinLobby', pin, nickname, false);
        });

        return () => conn.stop();
    }, [pin, nickname, navigate]);

    // Countdown timer
    useEffect(() => {
        if (gameState !== 'playing') return;
        if (timeLeft <= 0) { handleAnswer(-1); return; }
        const t = setTimeout(() => setTimeLeft(n => n - 1), 1000);
        return () => clearTimeout(t);
    }, [gameState, timeLeft]);

    const handleAnswer = (idx) => {
        if (gameState !== 'playing') return;
        setSubmittedIndex(idx);
        setGameState('submitted');
        connRef.current?.invoke('SubmitAnswer', pin, idx, timeLeft);
    };

    // ── WAITING ROOM ──────────────────────────────────────────────
    if (gameState === 'waiting') return (
        <div className="join-container">
            <div className="bg-shape shape-1" /><div className="bg-shape shape-2" />
            <header className="app-header">
                <div className="logo-container">
                    <div className="logo-icon">⚡</div>
                    <span className="logo-text">QuizBlitz</span>
                </div>
            </header>
            <main className="main-content">
                <div className="join-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <div className="logo-icon pulse-logo" style={{ width: '80px', height: '80px', fontSize: '40px' }}>⚡</div>
                    <h1 className="waiting-title">You're in, {nickname}!</h1>
                    <p className="waiting-subtitle">See your nickname on the host screen.</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#68d391', fontWeight: 'bold' }}>
                        <span style={{ animation: 'pulse-text 1.5s infinite' }}>●</span>
                        Waiting for host to start…
                    </div>
                </div>
            </main>
        </div>
    );

    // ── GET READY ────────────────────────────────────────────────
    if (gameState === 'getReady') return (
        <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#141a30', gap: '16px' }}>
            <div style={{ fontSize: '64px' }}>🎯</div>
            <h1 style={{ color: 'white', fontSize: '48px', fontWeight: '900', margin: 0 }}>Get Ready!</h1>
            <p style={{ color: '#a0aec0', fontSize: '20px' }}>Question coming up…</p>
        </div>
    );

    // ── SUBMITTED (waiting for reveal) ───────────────────────────
    if (gameState === 'submitted') return (
        <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#2d3748', gap: '16px' }}>
            <div style={{ fontSize: '56px' }}>⏳</div>
            <h1 style={{ color: 'white', fontSize: '30px', fontWeight: 'bold', margin: 0 }}>Answer locked in!</h1>
            <p style={{ color: '#a0aec0', fontSize: '18px' }}>Waiting for other players…</p>
            {submittedIndex >= 0 && (
                <div style={{ marginTop: '12px', backgroundColor: ANSWERS[submittedIndex].color, padding: '12px 28px', borderRadius: '12px', color: 'white', fontWeight: 'bold', fontSize: '18px' }}>
                    {ANSWERS[submittedIndex].shape} {answerChoices[submittedIndex]}
                </div>
            )}
        </div>
    );

    // ── REVEAL (correct answer shown) ────────────────────────────
    if (gameState === 'reveal') {
        const myAnswer = submittedIndex;
        return (
            <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#1a223e' }}>
                {/* Result banner */}
                <div style={{
                    padding: '20px 24px',
                    backgroundColor: isCorrect ? '#276749' : '#9b2c2c',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px',
                    flexShrink: 0,
                }}>
                    <span style={{ fontSize: '32px' }}>{isCorrect ? '✅' : '❌'}</span>
                    <div>
                        <div style={{ color: 'white', fontWeight: '900', fontSize: '22px' }}>
                            {isCorrect ? 'Correct!' : myAnswer === -1 ? "Time's up!" : 'Incorrect'}
                        </div>
                        {isCorrect && scoreGain > 0 && (
                            <div style={{ color: '#9ae6b4', fontSize: '15px' }}>+{scoreGain} points</div>
                        )}
                    </div>
                    <div style={{ marginLeft: 'auto', color: 'white', fontSize: '20px', fontWeight: 'bold' }}>
                        {score} pts
                    </div>
                </div>

                {/* Answer reveal grid */}
                <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: '8px', padding: '8px' }}>
                    {ANSWERS.map((ans, i) => {
                        const isCorrAns = i === correctIndex;
                        const isMyAns   = i === myAnswer;
                        return (
                            <div key={i} style={{
                                backgroundColor: ans.color,
                                borderRadius: '10px',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                flexDirection: 'column', gap: '8px', padding: '12px',
                                opacity: isCorrAns ? 1 : 0.35,
                                border: isCorrAns ? '4px solid white' : isMyAns ? '4px solid rgba(255,255,255,0.5)' : '4px solid transparent',
                                transition: 'all 0.4s',
                                position: 'relative',
                            }}>
                                <span style={{ fontSize: '28px', opacity: 0.7 }}>{ans.shape}</span>
                                <span style={{ color: 'white', fontWeight: 'bold', fontSize: 'clamp(13px, 2.2vw, 19px)', textAlign: 'center' }}>
                                    {answerChoices[i] || ''}
                                </span>
                                {isCorrAns && (
                                    <span style={{ position: 'absolute', top: '8px', right: '10px', fontSize: '22px' }}>✓</span>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div style={{ padding: '12px 16px', textAlign: 'center', color: '#a0aec0', fontSize: '14px', backgroundColor: '#141a30' }}>
                    Waiting for host to continue…
                </div>
            </div>
        );
    }

    // ── GAME ENDED ───────────────────────────────────────────────
    if (gameState === 'ended') {
        const myRank = leaderboard.findIndex(e => e.nickname === nickname) + 1;
        return (
            <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#141a30', color: 'white', padding: '24px', gap: '8px' }}>
                <div style={{ fontSize: '70px' }}>
                    {myRank === 1 ? '🥇' : myRank === 2 ? '🥈' : myRank === 3 ? '🥉' : '🏅'}
                </div>
                <h1 style={{ fontSize: '42px', fontWeight: '900', margin: 0 }}>Game Over!</h1>
                <p style={{ color: '#a0aec0', fontSize: '18px' }}>You finished #{myRank || '?'}</p>
                <div style={{ marginTop: '8px', fontSize: '28px', fontWeight: 'bold', color: '#68d391' }}>
                    {score} pts
                </div>

                {/* Top 3 */}
                {leaderboard.length > 0 && (
                    <div style={{ marginTop: '24px', width: '100%', maxWidth: '380px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {leaderboard.slice(0, 5).map((entry, i) => (
                            <div key={i} style={{
                                display: 'flex', alignItems: 'center', gap: '14px',
                                padding: '12px 18px', borderRadius: '12px',
                                backgroundColor: entry.nickname === nickname ? 'rgba(56,161,105,0.25)' : 'rgba(255,255,255,0.07)',
                                border: entry.nickname === nickname ? '1px solid #38a169' : '1px solid transparent',
                            }}>
                                <span style={{ fontSize: '20px', minWidth: '32px', textAlign: 'center' }}>
                                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                                </span>
                                <span style={{ flex: 1, fontWeight: '600' }}>{entry.nickname}</span>
                                <span style={{ color: '#68d391', fontWeight: 'bold' }}>{entry.score} pts</span>
                            </div>
                        ))}
                    </div>
                )}

                <button onClick={() => navigate('/')} className="enter-button" style={{ marginTop: '28px', width: '100%', maxWidth: '380px' }}>
                    Play Again
                </button>
            </div>
        );
    }

    // ── PLAYING ──────────────────────────────────────────────────
    const pct = totalTime > 0 ? (timeLeft / totalTime) * 100 : 0;
    const timerColor = timeLeft <= 5 ? '#e53e3e' : timeLeft <= 10 ? '#d69e2e' : '#38a169';

    return (
        <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#1a223e' }}>
            {/* Question bar */}
            <div style={{ backgroundColor: '#141a30', padding: '16px 20px', flexShrink: 0 }}>
                {/* Timer bar */}
                <div style={{ height: '6px', backgroundColor: '#2d3748', borderRadius: '3px', marginBottom: '14px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', backgroundColor: timerColor, width: `${pct}%`, transition: 'width 1s linear, background-color 0.3s' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{
                        minWidth: '48px', height: '48px', borderRadius: '50%',
                        backgroundColor: timerColor, color: 'white',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '20px', fontWeight: '900', flexShrink: 0,
                        transition: 'background-color 0.3s',
                        boxShadow: `0 0 12px ${timerColor}88`,
                    }}>
                        {timeLeft}
                    </div>
                    <p style={{ color: 'white', fontSize: 'clamp(16px, 3vw, 22px)', fontWeight: '700', margin: 0, lineHeight: '1.3' }}>
                        {questionText}
                    </p>
                </div>
            </div>

            {/* Answer grid */}
            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: '8px', padding: '8px' }}>
                {ANSWERS.map((ans, i) => (
                    <button key={i} onClick={() => handleAnswer(i)} style={{
                        backgroundColor: ans.color,
                        border: 'none', borderRadius: '10px', cursor: 'pointer',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                        gap: '8px', padding: '12px 16px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                        transition: 'transform 0.1s',
                        active: { transform: 'scale(0.97)' },
                    }}
                        onMouseDown={e => e.currentTarget.style.transform = 'scale(0.97)'}
                        onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
                    >
                        <span style={{ fontSize: '28px', opacity: 0.7 }}>{ans.shape}</span>
                        <span style={{ color: 'white', fontWeight: 'bold', fontSize: 'clamp(14px, 2.5vw, 21px)', textAlign: 'center' }}>
                            {answerChoices[i] || ''}
                        </span>
                    </button>
                ))}
            </div>
        </div>
    );
}
