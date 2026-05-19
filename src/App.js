import { useState, useEffect, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const MOODS = [
  { label: "Thriving", emoji: "🌟", value: 5, color: "#4ade80" },
  { label: "Good", emoji: "😊", value: 4, color: "#86efac" },
  { label: "Okay", emoji: "😐", value: 3, color: "#fbbf24" },
  { label: "Low", emoji: "😔", value: 2, color: "#f97316" },
  { label: "Struggling", emoji: "💔", value: 1, color: "#f43f5e" },
];

const CBT_PROMPTS = [
  "What's one thought that kept showing up today? Is it a fact or an assumption?",
  "Describe one small win from today, no matter how tiny.",
  "What would you tell a close friend who was feeling exactly how you feel right now?",
  "Name one thing you're grateful for and one thing you're curious about.",
  "What triggered your mood today? What's within your control to change?",
  "If your mood were a weather pattern, what would it be and why?",
  "What's one belief you're holding that might not be serving you?",
];

const BREATH_PHASES = [
  { label: "Inhale", duration: 4, color: "#818cf8" },
  { label: "Hold", duration: 4, color: "#c084fc" },
  { label: "Exhale", duration: 6, color: "#67e8f9" },
  { label: "Hold", duration: 2, color: "#a5b4fc" },
];

const STORAGE_KEY = "mindspace_entries";

function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

// AI Journal Analysis — powered by Gemini (free tier)
async function analyzeJournal(entry, mood) {
  const API_KEY = process.env.REACT_APP_GEMINI_API_KEY;
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `You are MindSpace's compassionate AI wellness companion. When someone shares their journal entry and mood, offer:
1. A warm, empathetic reflection (2-3 sentences)
2. One concrete CBT-based insight or reframe
3. One gentle, actionable suggestion for today

Keep it personal, warm, and under 150 words. Never be preachy. Format with line breaks between each part.

Mood: ${mood}

Journal entry: "${entry}"`,
              },
            ],
          },
        ],
        generationConfig: { maxOutputTokens: 300 },
      }),
    }
  );
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "Thank you for sharing. Keep showing up for yourself.";
}

export default function MindSpace() {
  const [view, setView] = useState("home"); // home | log | breathe | history
  const [selectedMood, setSelectedMood] = useState(null);
  const [journalText, setJournalText] = useState("");
  const [prompt, setPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [entries, setEntries] = useState(loadEntries);
  const [saved, setSaved] = useState(false);

  // Breath state
  const [breathing, setBreathing] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [countdown, setCountdown] = useState(BREATH_PHASES[0].duration);
  const [cycles, setCycles] = useState(0);
  const breathRef = useRef(null);

  useEffect(() => {
    setPrompt(CBT_PROMPTS[Math.floor(Math.random() * CBT_PROMPTS.length)]);
  }, []);

  // Breathing timer
  useEffect(() => {
    if (!breathing) return;
    if (countdown > 0) {
      breathRef.current = setTimeout(() => setCountdown((c) => c - 1), 1000);
    } else {
      const next = (phaseIdx + 1) % BREATH_PHASES.length;
      if (next === 0) setCycles((c) => c + 1);
      setPhaseIdx(next);
      setCountdown(BREATH_PHASES[next].duration);
    }
    return () => clearTimeout(breathRef.current);
  }, [breathing, countdown, phaseIdx]);

  const startBreathing = () => {
    setBreathing(true);
    setPhaseIdx(0);
    setCountdown(BREATH_PHASES[0].duration);
    setCycles(0);
  };

  const stopBreathing = () => {
    setBreathing(false);
    clearTimeout(breathRef.current);
  };

  const handleAnalyze = async () => {
    if (!journalText.trim() || !selectedMood) return;
    setIsAnalyzing(true);
    setAiResponse("");
    try {
      const moodLabel = MOODS.find((m) => m.value === selectedMood)?.label || "neutral";
      const res = await analyzeJournal(journalText, moodLabel);
      setAiResponse(res);
    } catch {
      setAiResponse("Something went wrong. But you still showed up — that matters.");
    }
    setIsAnalyzing(false);
  };

  const handleSave = () => {
    if (!selectedMood) return;
    const entry = {
      id: Date.now(),
      date: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      mood: selectedMood,
      moodLabel: MOODS.find((m) => m.value === selectedMood)?.label,
      journal: journalText,
      ai: aiResponse,
      timestamp: Date.now(),
    };
    const updated = [entry, ...entries].slice(0, 30);
    setEntries(updated);
    saveEntries(updated);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      setView("home");
      setSelectedMood(null);
      setJournalText("");
      setAiResponse("");
    }, 1500);
  };

  const weekData = (() => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const today = new Date().getDay();
    return days.map((d, i) => {
      const entry = entries.find((e) => {
        const d2 = new Date(e.timestamp);
        return d2.getDay() === ((i + 1) % 7);
      });
      return { day: d, mood: entry?.mood || null };
    });
  })();

  const phase = BREATH_PHASES[phaseIdx];
  const circleScale = phase.label === "Inhale" ? 1.3 : phase.label === "Exhale" ? 0.85 : 1.1;

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0c29 0%, #1a1040 50%, #0d1b3e 100%)",
      fontFamily: "'Georgia', serif",
      color: "#e2e8f0",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Ambient blobs */}
      <div style={{
        position: "fixed", top: "-100px", right: "-100px",
        width: "400px", height: "400px",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(129,140,248,0.15) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />
      <div style={{
        position: "fixed", bottom: "-80px", left: "-80px",
        width: "350px", height: "350px",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(103,232,249,0.1) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      <div style={{ maxWidth: "480px", margin: "0 auto", padding: "0 0 80px 0" }}>

        {/* Header */}
        <div style={{ padding: "32px 24px 16px", textAlign: "center" }}>
          <div style={{ fontSize: "13px", letterSpacing: "4px", color: "#818cf8", marginBottom: "6px", textTransform: "uppercase" }}>
            Your sanctuary
          </div>
          <h1 style={{ fontSize: "36px", fontWeight: "normal", margin: 0, letterSpacing: "-1px", color: "#f1f5f9" }}>
            Mind<span style={{ color: "#818cf8" }}>Space</span>
          </h1>
        </div>

        {/* Nav */}
        <div style={{
          display: "flex", gap: "8px", padding: "0 24px 24px",
          justifyContent: "center",
        }}>
          {[
            { id: "home", label: "Home" },
            { id: "log", label: "Log Mood" },
            { id: "breathe", label: "Breathe" },
            { id: "history", label: "History" },
          ].map((tab) => (
            <button key={tab.id} onClick={() => setView(tab.id)} style={{
              padding: "8px 14px",
              borderRadius: "20px",
              border: "1px solid",
              borderColor: view === tab.id ? "#818cf8" : "rgba(129,140,248,0.2)",
              background: view === tab.id ? "rgba(129,140,248,0.15)" : "transparent",
              color: view === tab.id ? "#a5b4fc" : "#94a3b8",
              fontSize: "13px",
              cursor: "pointer",
              fontFamily: "inherit",
              transition: "all 0.2s",
            }}>{tab.label}</button>
          ))}
        </div>

        {/* HOME */}
        {view === "home" && (
          <div style={{ padding: "0 24px" }}>
            {/* Today's quick mood */}
            <div style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(129,140,248,0.2)",
              borderRadius: "20px",
              padding: "24px",
              marginBottom: "20px",
            }}>
              <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "16px", letterSpacing: "2px", textTransform: "uppercase" }}>
                How are you right now?
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                {MOODS.map((m) => (
                  <button key={m.value} onClick={() => { setSelectedMood(m.value); setView("log"); }} style={{
                    background: "none", border: "none", cursor: "pointer",
                    display: "flex", flexDirection: "column", alignItems: "center", gap: "6px",
                  }}>
                    <span style={{ fontSize: "28px" }}>{m.emoji}</span>
                    <span style={{ fontSize: "10px", color: "#64748b" }}>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Weekly trend */}
            {entries.length > 0 && (
              <div style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(129,140,248,0.2)",
                borderRadius: "20px",
                padding: "24px",
                marginBottom: "20px",
              }}>
                <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "16px", letterSpacing: "2px", textTransform: "uppercase" }}>
                  This week
                </div>
                <ResponsiveContainer width="100%" height={100}>
                  <LineChart data={entries.slice(0, 7).reverse().map((e, i) => ({ day: e.date, mood: e.mood }))}>
                    <XAxis dataKey="day" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[1, 5]} hide />
                    <Tooltip
                      contentStyle={{ background: "#1e1b4b", border: "none", borderRadius: "8px", fontSize: "12px" }}
                      formatter={(v) => [MOODS.find(m => m.value === v)?.label || v, "Mood"]}
                    />
                    <Line type="monotone" dataKey="mood" stroke="#818cf8" strokeWidth={2} dot={{ fill: "#818cf8", r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Last entry */}
            {entries[0] && (
              <div style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(129,140,248,0.2)",
                borderRadius: "20px",
                padding: "24px",
              }}>
                <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "12px", letterSpacing: "2px", textTransform: "uppercase" }}>
                  Last entry · {entries[0].date}
                </div>
                <div style={{ fontSize: "22px", marginBottom: "8px" }}>
                  {MOODS.find(m => m.value === entries[0].mood)?.emoji} {entries[0].moodLabel}
                </div>
                {entries[0].journal && (
                  <p style={{ fontSize: "14px", color: "#94a3b8", lineHeight: 1.6, margin: 0 }}>
                    {entries[0].journal.slice(0, 120)}{entries[0].journal.length > 120 ? "…" : ""}
                  </p>
                )}
              </div>
            )}

            {entries.length === 0 && (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#475569" }}>
                <div style={{ fontSize: "40px", marginBottom: "12px" }}>🌱</div>
                <p style={{ fontSize: "15px" }}>Your journey starts with one entry.</p>
              </div>
            )}
          </div>
        )}

        {/* LOG MOOD */}
        {view === "log" && (
          <div style={{ padding: "0 24px" }}>
            {/* Mood selector */}
            <div style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(129,140,248,0.2)",
              borderRadius: "20px",
              padding: "24px",
              marginBottom: "16px",
            }}>
              <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "16px", letterSpacing: "2px", textTransform: "uppercase" }}>
                Select your mood
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                {MOODS.map((m) => (
                  <button key={m.value} onClick={() => setSelectedMood(m.value)} style={{
                    background: selectedMood === m.value ? `${m.color}22` : "none",
                    border: selectedMood === m.value ? `2px solid ${m.color}` : "2px solid transparent",
                    borderRadius: "12px",
                    padding: "10px 6px",
                    cursor: "pointer",
                    display: "flex", flexDirection: "column", alignItems: "center", gap: "6px",
                    transition: "all 0.2s",
                  }}>
                    <span style={{ fontSize: "26px" }}>{m.emoji}</span>
                    <span style={{ fontSize: "10px", color: selectedMood === m.value ? m.color : "#64748b" }}>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Journal */}
            <div style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(129,140,248,0.2)",
              borderRadius: "20px",
              padding: "24px",
              marginBottom: "16px",
            }}>
              <div style={{ fontSize: "13px", color: "#818cf8", marginBottom: "12px", fontStyle: "italic", lineHeight: 1.5 }}>
                💭 {prompt}
              </div>
              <textarea
                value={journalText}
                onChange={(e) => setJournalText(e.target.value)}
                placeholder="Write freely. This space is yours..."
                style={{
                  width: "100%", minHeight: "120px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(129,140,248,0.15)",
                  borderRadius: "12px",
                  padding: "14px",
                  color: "#e2e8f0",
                  fontSize: "15px",
                  fontFamily: "inherit",
                  resize: "vertical",
                  outline: "none",
                  lineHeight: 1.6,
                  boxSizing: "border-box",
                }}
              />
            </div>

            {/* AI Insight */}
            {aiResponse && (
              <div style={{
                background: "rgba(129,140,248,0.08)",
                border: "1px solid rgba(129,140,248,0.3)",
                borderRadius: "20px",
                padding: "24px",
                marginBottom: "16px",
              }}>
                <div style={{ fontSize: "13px", color: "#818cf8", marginBottom: "12px", letterSpacing: "2px", textTransform: "uppercase" }}>
                  ✨ MindSpace AI
                </div>
                <p style={{ fontSize: "15px", lineHeight: 1.7, color: "#c7d2fe", margin: 0, whiteSpace: "pre-line" }}>
                  {aiResponse}
                </p>
              </div>
            )}

            {/* Actions */}
            <div style={{ display: "flex", gap: "12px" }}>
              <button onClick={handleAnalyze} disabled={!journalText.trim() || !selectedMood || isAnalyzing} style={{
                flex: 1,
                padding: "14px",
                borderRadius: "12px",
                border: "1px solid rgba(129,140,248,0.4)",
                background: "rgba(129,140,248,0.1)",
                color: "#a5b4fc",
                fontSize: "14px",
                cursor: "pointer",
                fontFamily: "inherit",
                opacity: (!journalText.trim() || !selectedMood) ? 0.4 : 1,
              }}>
                {isAnalyzing ? "Reflecting…" : "✨ Get Insight"}
              </button>
              <button onClick={handleSave} disabled={!selectedMood} style={{
                flex: 1,
                padding: "14px",
                borderRadius: "12px",
                border: "none",
                background: saved ? "#4ade80" : "linear-gradient(135deg, #818cf8, #c084fc)",
                color: "white",
                fontSize: "14px",
                cursor: "pointer",
                fontFamily: "inherit",
                opacity: !selectedMood ? 0.4 : 1,
                transition: "background 0.3s",
              }}>
                {saved ? "✓ Saved!" : "Save Entry"}
              </button>
            </div>
          </div>
        )}

        {/* BREATHE */}
        {view === "breathe" && (
          <div style={{ padding: "0 24px", textAlign: "center" }}>
            <div style={{ fontSize: "14px", color: "#64748b", marginBottom: "8px" }}>
              Box breathing · 4-4-6-2
            </div>
            <p style={{ fontSize: "13px", color: "#475569", marginBottom: "40px" }}>
              Reduces stress and brings immediate calm.
            </p>

            {/* Circle */}
            <div style={{
              width: "200px", height: "200px",
              borderRadius: "50%",
              border: `3px solid ${breathing ? phase.color : "rgba(129,140,248,0.3)"}`,
              margin: "0 auto 24px",
              display: "flex", alignItems: "center", justifyContent: "center",
              flexDirection: "column",
              transition: "all 1s ease-in-out",
              transform: breathing ? `scale(${circleScale})` : "scale(1)",
              background: breathing ? `${phase.color}18` : "rgba(129,140,248,0.05)",
              boxShadow: breathing ? `0 0 40px ${phase.color}40` : "none",
            }}>
              <div style={{ fontSize: "40px", fontWeight: "300", color: breathing ? phase.color : "#475569" }}>
                {breathing ? countdown : "●"}
              </div>
              <div style={{ fontSize: "14px", color: breathing ? phase.color : "#475569", marginTop: "4px" }}>
                {breathing ? phase.label : "Ready"}
              </div>
            </div>

            {cycles > 0 && (
              <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "20px" }}>
                {cycles} cycle{cycles > 1 ? "s" : ""} completed 🌿
              </div>
            )}

            <button onClick={breathing ? stopBreathing : startBreathing} style={{
              padding: "14px 40px",
              borderRadius: "30px",
              border: "none",
              background: breathing
                ? "rgba(244,63,94,0.2)"
                : "linear-gradient(135deg, #818cf8, #67e8f9)",
              color: breathing ? "#f43f5e" : "white",
              fontSize: "16px",
              cursor: "pointer",
              fontFamily: "inherit",
              letterSpacing: "1px",
            }}>
              {breathing ? "Stop" : "Begin"}
            </button>
          </div>
        )}

        {/* HISTORY */}
        {view === "history" && (
          <div style={{ padding: "0 24px" }}>
            {entries.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#475569" }}>
                <div style={{ fontSize: "40px", marginBottom: "12px" }}>📖</div>
                <p>No entries yet. Start logging your mood.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {entries.map((e) => {
                  const mood = MOODS.find(m => m.value === e.mood);
                  return (
                    <div key={e.id} style={{
                      background: "rgba(255,255,255,0.04)",
                      border: `1px solid ${mood?.color}33`,
                      borderLeft: `3px solid ${mood?.color}`,
                      borderRadius: "16px",
                      padding: "18px 20px",
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span style={{ fontSize: "20px" }}>{mood?.emoji}</span>
                          <span style={{ fontSize: "14px", color: mood?.color }}>{e.moodLabel}</span>
                        </div>
                        <span style={{ fontSize: "12px", color: "#475569" }}>{e.date}</span>
                      </div>
                      {e.journal && (
                        <p style={{ fontSize: "13px", color: "#94a3b8", lineHeight: 1.6, margin: 0 }}>
                          {e.journal.slice(0, 140)}{e.journal.length > 140 ? "…" : ""}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
