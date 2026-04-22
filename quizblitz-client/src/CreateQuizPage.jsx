import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './App.css';

const COLORS = [
    'rgb(226, 27, 60)',
    'rgb(19, 104, 206)',
    'rgb(216, 158, 0)',
    'rgb(38, 137, 12)',
];

const blankQuestion = () => ({
    text: '',
    answers: [
        { text: '', isCorrect: true  },
        { text: '', isCorrect: false },
        { text: '', isCorrect: false },
        { text: '', isCorrect: false },
    ],
});

export default function CreateQuizPage() {
    const [title,       setTitle]      = useState('');
    const [timeLimit,   setTimeLimit]  = useState(20);   // global — applied to every question
    const [points,      setPoints]     = useState(1000); // global — applied to every question
    const [questions,   setQuestions]  = useState([blankQuestion()]);
    const [activeQ,     setActiveQ]    = useState(0);
    const navigate = useNavigate();

    // ── helpers ───────────────────────────────────────────────────
    const setQuestionText = (qi, value) =>
        setQuestions(prev => prev.map((q, i) => i === qi ? { ...q, text: value } : q));

    const setAnswerText = (qi, ai, value) =>
        setQuestions(prev => prev.map((q, i) =>
            i !== qi ? q : { ...q, answers: q.answers.map((a, j) => j === ai ? { ...a, text: value } : a) }
        ));

    // Click anywhere on a panel → mark that answer as correct
    const selectCorrect = (qi, ai) =>
        setQuestions(prev => prev.map((q, i) =>
            i !== qi ? q : { ...q, answers: q.answers.map((a, j) => ({ ...a, isCorrect: j === ai })) }
        ));

    const addQuestion = () => {
        setQuestions(prev => [...prev, blankQuestion()]);
        setActiveQ(questions.length);
    };

    const removeQuestion = (qi) => {
        if (questions.length === 1) return;
        setQuestions(prev => prev.filter((_, i) => i !== qi));
        setActiveQ(qi > 0 ? qi - 1 : 0);
    };

    // ── save ──────────────────────────────────────────────────────
    const handleSave = async (e) => {
        e.preventDefault();
        if (!title.trim()) { alert('Enter a quiz title.'); return; }
        for (let i = 0; i < questions.length; i++) {
            const q = questions[i];
            if (!q.text.trim()) { alert(`Question ${i + 1} needs text.`); return; }
            if (q.answers.some(a => !a.text.trim())) { alert(`Fill all 4 answers in Q${i + 1}.`); return; }
        }

        const payload = {
            title,
            isPublished: true,
            questions: questions.map(q => ({
                text: q.text,
                timeLimit,   // same for every question
                points,      // same for every question
                answers: q.answers.map(a => ({ text: a.text, isCorrect: a.isCorrect })),
            })),
        };

        try {
            const res = await fetch('http://localhost:5006/api/quizzes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (res.ok) navigate('/host');
            else alert('Failed to save quiz.');
        } catch {
            alert('Cannot connect to server.');
        }
    };

    const q = questions[activeQ];

    return (
        <div className="join-container" style={{ justifyContent: 'flex-start', paddingTop: '24px', overflowY: 'auto' }}>
            <div className="bg-shape shape-1" /><div className="bg-shape shape-2" />

            <header className="app-header" style={{ justifyContent: 'space-between', padding: '20px 40px' }}>
                <div className="logo-container">
                    <div className="logo-icon">⚡</div>
                    <span className="logo-text">Quiz Creator</span>
                </div>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <Link to="/host" style={{ color: '#a0aec0', textDecoration: 'none', fontWeight: 'bold' }}>Cancel</Link>
                    <button onClick={handleSave} className="enter-button" style={{ width: 'auto', padding: '10px 28px', fontSize: '15px' }}>
                        Save Quiz ✓
                    </button>
                </div>
            </header>

            <main className="main-content" style={{ width: '100%', maxWidth: '960px', flexDirection: 'column', gap: '16px', alignItems: 'stretch', paddingBottom: '40px' }}>

                {/* ── Title + global settings ───────────────────── */}
                <div className="join-card" style={{ padding: '20px 28px', display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                        type="text"
                        className="pin-input"
                        placeholder="Quiz Title (e.g. World Geography)"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        style={{ letterSpacing: 'normal', marginBottom: 0, flex: 1, minWidth: '200px', fontSize: '18px' }}
                    />

                    {/* Global time */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                        <span style={{ color: '#a0aec0', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px' }}>Time per Q</span>
                        <select
                            value={timeLimit}
                            onChange={e => setTimeLimit(Number(e.target.value))}
                            style={{ background: '#1a223e', color: 'white', border: '2px solid #38a169', borderRadius: '10px', padding: '8px 14px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer' }}
                        >
                            {[10, 15, 20, 30, 45, 60, 90].map(t => <option key={t} value={t}>{t}s</option>)}
                        </select>
                    </div>

                    {/* Global points */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                        <span style={{ color: '#a0aec0', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px' }}>Points per Q</span>
                        <select
                            value={points}
                            onChange={e => setPoints(Number(e.target.value))}
                            style={{ background: '#1a223e', color: 'white', border: '2px solid #d69e2e', borderRadius: '10px', padding: '8px 14px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer' }}
                        >
                            {[500, 1000, 2000].map(p => <option key={p} value={p}>{p} pts</option>)}
                        </select>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>

                    {/* ── Question list sidebar ─────────────────── */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '170px' }}>
                        {questions.map((q, i) => (
                            <button key={i} onClick={() => setActiveQ(i)} style={{
                                background: i === activeQ ? 'rgba(56,161,105,0.15)' : '#141a30',
                                border: i === activeQ ? '2px solid #38a169' : '2px solid transparent',
                                borderRadius: '12px', padding: '10px 14px',
                                color: i === activeQ ? 'white' : '#a0aec0',
                                cursor: 'pointer', textAlign: 'left', fontWeight: '600', fontSize: '13px',
                                transition: 'all 0.15s',
                            }}>
                                <div style={{ fontSize: '10px', opacity: 0.6, marginBottom: '3px' }}>Q{i + 1}</div>
                                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '140px' }}>
                                    {q.text || 'Untitled'}
                                </div>
                            </button>
                        ))}

                        <button onClick={addQuestion} style={{
                            background: 'transparent', border: '2px dashed #4a5568',
                            borderRadius: '12px', padding: '10px 14px',
                            color: '#a0aec0', cursor: 'pointer', fontWeight: '600', fontSize: '13px', transition: 'all 0.2s',
                        }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = '#38a169'; e.currentTarget.style.color = '#38a169'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = '#4a5568'; e.currentTarget.style.color = '#a0aec0'; }}
                        >
                            + Add Question
                        </button>
                    </div>

                    {/* ── Question editor ───────────────────────── */}
                    <div className="join-card" style={{ flex: 1, padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h2 style={{ color: 'white', margin: 0, fontSize: '17px' }}>
                                Question {activeQ + 1} of {questions.length}
                            </h2>
                            {questions.length > 1 && (
                                <button onClick={() => removeQuestion(activeQ)}
                                    style={{ background: 'transparent', border: 'none', color: '#fc8181', cursor: 'pointer', fontSize: '20px' }}
                                    title="Delete question"
                                >🗑</button>
                            )}
                        </div>

                        <textarea
                            className="pin-input"
                            placeholder="Type your question here…"
                            value={q.text}
                            onChange={e => setQuestionText(activeQ, e.target.value)}
                            style={{ minHeight: '80px', letterSpacing: 'normal', fontSize: '17px', resize: 'vertical', marginBottom: 0 }}
                        />

                        {/* ── Answer panels — click to select correct ── */}
                        <p style={{ color: '#a0aec0', fontSize: '12px', margin: 0 }}>
                            👆 Click a panel to mark it as the correct answer
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                            {q.answers.map((ans, ai) => (
                                <div
                                    key={ai}
                                    onClick={() => selectCorrect(activeQ, ai)}
                                    style={{
                                        backgroundColor: COLORS[ai],
                                        padding: '14px',
                                        borderRadius: '12px',
                                        display: 'flex', flexDirection: 'column', gap: '8px',
                                        cursor: 'pointer',
                                        border: ans.isCorrect ? '3px solid white' : '3px solid transparent',
                                        boxShadow: ans.isCorrect ? '0 0 16px rgba(255,255,255,0.25)' : 'none',
                                        transition: 'all 0.15s',
                                        position: 'relative',
                                    }}
                                >
                                    {ans.isCorrect && (
                                        <span style={{
                                            position: 'absolute', top: '8px', right: '10px',
                                            background: 'rgba(0,0,0,0.35)', color: 'white',
                                            fontSize: '12px', fontWeight: 'bold',
                                            padding: '2px 8px', borderRadius: '20px',
                                        }}>✓ Correct</span>
                                    )}
                                    <input
                                        type="text"
                                        placeholder={`Answer ${ai + 1}`}
                                        value={ans.text}
                                        onClick={e => e.stopPropagation()} // don't re-select when typing
                                        onChange={e => setAnswerText(activeQ, ai, e.target.value)}
                                        style={{ padding: '9px 12px', borderRadius: '7px', border: 'none', width: '100%', fontSize: '15px', boxSizing: 'border-box' }}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
