import { useState, useEffect, useCallback, useMemo } from "react";

// ============================================================
// CONFIGURATION SUPABASE
// ============================================================
const SUPABASE_URL = "https://zmgcmfgwslfqrkgmwtte.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InptZ2NtZmd3c2xmcXJrZ213dHRlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNjU3MzgsImV4cCI6MjA4OTc0MTczOH0.QWrBuaioP5EL0P5cZsKkm45T_8OWINR2KHxQHoyYE5M";

// Supabase REST helper
const supabase = {
  headers: (token) => ({
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${token || SUPABASE_KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  }),
  async query(table, { method = "GET", body, filters = "", token, upsert } = {}) {
    const url = `${SUPABASE_URL}/rest/v1/${table}${filters}`;
    const h = this.headers(token);
    if (upsert) h.Prefer = "return=representation,resolution=merge-duplicates";
    const opts = { method, headers: h };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Supabase error: ${res.status} - ${err}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  },
  async auth(action, body) {
    const url = `${SUPABASE_URL}/auth/v1/${action}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error_description || data.msg || data.message || "Auth error");
    return data;
  },
};

// ============================================================
// ICONS (simple SVG components)
// ============================================================
const Icon = ({ d, size = 20, color = "currentColor", ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d={d} />
  </svg>
);

const Icons = {
  home: (p) => <Icon d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" {...p} />,
  activity: (p) => <Icon d="M22 12h-4l-3 9L9 3l-3 9H2" {...p} />,
  scale: (p) => <Icon d="M12 3v17M5 8h14M5 8a2 2 0 00-2 2v8a2 2 0 002 2h14a2 2 0 002-2v-8a2 2 0 00-2-2" {...p} />,
  calendar: (p) => <Icon d="M19 4H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zM16 2v4M8 2v4M3 10h18" {...p} />,
  clipboard: (p) => <Icon d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2M9 2h6v4H9V2z" {...p} />,
  plus: (p) => <Icon d="M12 5v14M5 12h14" {...p} />,
  trend: (p) => <Icon d="M23 6l-9.5 9.5-5-5L1 18" {...p} />,
  logout: (p) => <Icon d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" {...p} />,
  check: (p) => <Icon d="M20 6L9 17l-5-5" {...p} />,
  x: (p) => <Icon d="M18 6L6 18M6 6l12 12" {...p} />,
  droplet: (p) => <Icon d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z" {...p} />,
  moon: (p) => <Icon d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" {...p} />,
  zap: (p) => <Icon d="M13 2L3 14h9l-1 10 10-12h-9l1-10z" {...p} />,
  target: (p) => (<svg width={p?.size||20} height={p?.size||20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>),
  walk: (p) => (<svg width={p?.size||20} height={p?.size||20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="13" cy="4" r="1.5"/><path d="M7 21l3-8 2.5 2V21M14 21l1.5-6L18 16"/><path d="M10 13l-1.5-4.5L14 7l2 4"/></svg>),
};

// ============================================================
// ACTIVITY TYPES CONFIG
// ============================================================
const ACTIVITY_TYPES = [
  { id: "marche", label: "Marche", emoji: "🚶", hasDistance: true },
  { id: "course", label: "Course", emoji: "🏃", hasDistance: true },
  { id: "velo", label: "Vélo", emoji: "🚴", hasDistance: true },
  { id: "natation", label: "Natation", emoji: "🏊", hasDistance: true },
  { id: "basket", label: "Basket", emoji: "🏀", hasDistance: false },
  { id: "foot", label: "Football", emoji: "⚽", hasDistance: false },
  { id: "street_workout", label: "Street Workout", emoji: "💪", hasDistance: false, hasSets: true },
  { id: "musculation", label: "Musculation", emoji: "🏋️", hasDistance: false, hasSets: true },
  { id: "autre", label: "Autre", emoji: "🎯", hasDistance: false },
];

// ============================================================
// STYLES
// ============================================================
const fonts = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700&family=Space+Mono:wght@400;700&display=swap');
`;

// ============================================================
// UTILITY FUNCTIONS
// ============================================================
const today = () => new Date().toISOString().split("T")[0];
const formatDate = (d) => {
  if (!d) return "";
  const date = new Date(d + "T00:00:00");
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};
const formatDateLong = (d) => {
  if (!d) return "";
  const date = new Date(d + "T00:00:00");
  return date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
};

// ============================================================
// AUTH SCREEN
// ============================================================
function AuthScreen({ onAuth }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (isLogin) {
        const data = await supabase.auth("token?grant_type=password", { email, password });
        onAuth(data);
      } else {
        const data = await supabase.auth("signup", {
          email,
          password,
          data: { full_name: name },
        });
        if (data.access_token) {
          onAuth(data);
        } else {
          setError("Vérifie ton email pour confirmer ton inscription, puis connecte-toi.");
          setIsLogin(true);
        }
      }
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  return (
    <div style={styles.authContainer}>
      <style>{fonts}</style>
      <div style={styles.authCard}>
        <div style={styles.authHeader}>
          <div style={styles.authLogo}>🏃</div>
          <h1 style={styles.authTitle}>Younes Sport</h1>
          <p style={styles.authSubtitle}>Ton tracker de progression</p>
        </div>

        <form onSubmit={handleSubmit} style={styles.authForm}>
          {!isLogin && (
            <input
              type="text"
              placeholder="Ton prénom"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={styles.input}
              required
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.input}
            required
          />
          <input
            type="password"
            placeholder="Mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
            required
            minLength={6}
          />

          {error && <p style={styles.error}>{error}</p>}

          <button type="submit" style={styles.primaryBtn} disabled={loading}>
            {loading ? "..." : isLogin ? "Se connecter" : "Créer mon compte"}
          </button>
        </form>

        <button
          onClick={() => { setIsLogin(!isLogin); setError(""); }}
          style={styles.linkBtn}
        >
          {isLogin ? "Pas encore de compte ? Inscription" : "Déjà un compte ? Connexion"}
        </button>
      </div>
    </div>
  );
}

// ============================================================
// MINI CHART COMPONENT (SVG sparkline)
// ============================================================
function MiniChart({ data, width = 280, height = 80, color = "#2dc26b", showDots = true }) {
  if (!data || data.length < 2) return <p style={{ color: "#888", fontSize: 13 }}>Pas encore assez de données</p>;

  const values = data.map((d) => d.value);
  const min = Math.min(...values) * 0.995;
  const max = Math.max(...values) * 1.005;
  const range = max - min || 1;

  const points = values.map((v, i) => ({
    x: (i / (values.length - 1)) * (width - 20) + 10,
    y: height - 10 - ((v - min) / range) * (height - 20),
  }));

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const areaD = `${pathD} L${points[points.length - 1].x},${height - 5} L${points[0].x},${height - 5} Z`;

  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <defs>
        <linearGradient id={`grad-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#grad-${color.replace("#", "")})`} />
      <path d={pathD} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {showDots && points.length <= 30 && points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3" fill="#fff" stroke={color} strokeWidth="2" />
      ))}
      <text x={points[0].x} y={height - 1} fill="#999" fontSize="10" textAnchor="start" fontFamily="DM Sans">{data[0]?.label}</text>
      <text x={points[points.length - 1].x} y={height - 1} fill="#999" fontSize="10" textAnchor="end" fontFamily="DM Sans">{data[data.length - 1]?.label}</text>
    </svg>
  );
}

// ============================================================
// DASHBOARD PAGE
// ============================================================
function Dashboard({ token, profileId, profile }) {
  const [weightData, setWeightData] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [todayLog, setTodayLog] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const [weights, activities, logs] = await Promise.all([
        supabase.query("body_metrics", {
          filters: `?profile_id=eq.${profileId}&order=measured_on.asc&select=measured_on,weight_kg,waist_cm&limit=60`,
          token,
        }),
        supabase.query("activities", {
          filters: `?profile_id=eq.${profileId}&planned=eq.false&order=activity_date.desc&limit=7`,
          token,
        }),
        supabase.query("daily_log", {
          filters: `?profile_id=eq.${profileId}&log_date=eq.${today()}&limit=1`,
          token,
        }),
      ]);
      setWeightData(weights || []);
      setRecentActivities(activities || []);
      setTodayLog(logs?.[0] || null);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const latestWeight = weightData.length > 0 ? weightData[weightData.length - 1].weight_kg : null;
  const startWeight = profile?.starting_weight || (weightData.length > 0 ? weightData[0].weight_kg : null);
  const totalLost = startWeight && latestWeight ? (startWeight - latestWeight).toFixed(1) : null;
  const goalWeight = profile?.goal_weight;

  const chartData = weightData
    .filter((d) => d.weight_kg)
    .map((d) => ({ value: d.weight_kg, label: formatDate(d.measured_on) }));

  const weekActivities = recentActivities.filter((a) => {
    const d = new Date(a.activity_date);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return d >= weekAgo;
  });

  const weekMinutes = weekActivities.reduce((sum, a) => sum + (a.duration_min || 0), 0);
  const weekSessions = weekActivities.length;

  if (loading) return <div style={styles.loading}>Chargement...</div>;

  return (
    <div style={styles.page}>
      <h2 style={styles.greeting}>Salut Younes 👋</h2>
      <p style={styles.dateText}>{formatDateLong(today())}</p>

      {/* Weight card */}
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <h3 style={styles.cardTitle}>Poids</h3>
          {totalLost && (
            <span style={{
              ...styles.badge,
              background: parseFloat(totalLost) > 0 ? "#e8f5e9" : "#fce4ec",
              color: parseFloat(totalLost) > 0 ? "#2e7d32" : "#c62828",
            }}>
              {parseFloat(totalLost) > 0 ? "−" : "+"}{Math.abs(parseFloat(totalLost))} kg
            </span>
          )}
        </div>
        <div style={styles.bigNumber}>
          {latestWeight ? `${latestWeight} kg` : "—"}
          {goalWeight && <span style={styles.goalText}> / objectif {goalWeight} kg</span>}
        </div>
        <MiniChart data={chartData} color="#2dc26b" />
      </div>

      {/* Week summary */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Cette semaine</h3>
        <div style={styles.statRow}>
          <div style={styles.statItem}>
            <span style={styles.statNumber}>{weekSessions}</span>
            <span style={styles.statLabel}>séances</span>
          </div>
          <div style={styles.statItem}>
            <span style={styles.statNumber}>{weekMinutes}</span>
            <span style={styles.statLabel}>minutes</span>
          </div>
          <div style={styles.statItem}>
            <span style={styles.statNumber}>
              {todayLog?.fasting_respected === true ? "✓" : todayLog?.fasting_respected === false ? "✗" : "—"}
            </span>
            <span style={styles.statLabel}>jeûne today</span>
          </div>
          <div style={styles.statItem}>
            <span style={styles.statNumber}>{todayLog?.water_liters || "—"}</span>
            <span style={styles.statLabel}>L d'eau</span>
          </div>
        </div>
      </div>

      {/* Recent activities */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Dernières séances</h3>
        {recentActivities.length === 0 ? (
          <p style={styles.emptyText}>Aucune séance enregistrée</p>
        ) : (
          recentActivities.map((a) => {
            const type = ACTIVITY_TYPES.find((t) => t.id === a.activity_type);
            return (
              <div key={a.id} style={styles.activityRow}>
                <span style={styles.activityEmoji}>{type?.emoji || "🎯"}</span>
                <div style={styles.activityInfo}>
                  <span style={styles.activityName}>{type?.label || a.activity_type}</span>
                  <span style={styles.activityMeta}>
                    {formatDate(a.activity_date)}
                    {a.duration_min && ` · ${a.duration_min} min`}
                    {a.distance_km && ` · ${a.distance_km} km`}
                  </span>
                </div>
                {a.intensity && (
                  <span style={{
                    ...styles.intensityDot,
                    background: ["#e0e0e0", "#a5d6a7", "#fff176", "#ffb74d", "#ef5350"][a.intensity - 1],
                  }}>
                    {a.intensity}/5
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ============================================================
// LOG ACTIVITY PAGE
// ============================================================
function LogActivity({ token, profileId, onSaved }) {
  const [type, setType] = useState("");
  const [date, setDate] = useState(today());
  const [duration, setDuration] = useState("");
  const [distance, setDistance] = useState("");
  const [intensity, setIntensity] = useState(3);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const selectedType = ACTIVITY_TYPES.find((t) => t.id === type);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await supabase.query("activities", {
        method: "POST",
        body: {
          profile_id: profileId,
          activity_date: date,
          activity_type: type,
          duration_min: duration ? parseInt(duration) : null,
          distance_km: distance ? parseFloat(distance) : null,
          intensity,
          notes: notes || null,
          planned: false,
        },
        token,
      });
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        setType("");
        setDuration("");
        setDistance("");
        setNotes("");
        onSaved?.();
      }, 1500);
    } catch (err) {
      alert("Erreur: " + err.message);
    }
    setSaving(false);
  };

  if (saved) {
    return (
      <div style={{ ...styles.page, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 300 }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
        <h3 style={styles.cardTitle}>Séance enregistrée !</h3>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <h2 style={styles.pageTitle}>Nouvelle séance</h2>

      {/* Activity type selector */}
      <div style={styles.typeGrid}>
        {ACTIVITY_TYPES.map((t) => (
          <button
            key={t.id}
            onClick={() => setType(t.id)}
            style={{
              ...styles.typeBtn,
              ...(type === t.id ? styles.typeBtnActive : {}),
            }}
          >
            <span style={{ fontSize: 24 }}>{t.emoji}</span>
            <span style={{ fontSize: 11, marginTop: 4 }}>{t.label}</span>
          </button>
        ))}
      </div>

      {type && (
        <form onSubmit={handleSave} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={styles.input} />
          </div>

          <div style={styles.inputRow}>
            <div style={{ ...styles.inputGroup, flex: 1 }}>
              <label style={styles.label}>Durée (min)</label>
              <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} style={styles.input} placeholder="30" />
            </div>
            {selectedType?.hasDistance && (
              <div style={{ ...styles.inputGroup, flex: 1 }}>
                <label style={styles.label}>Distance (km)</label>
                <input type="number" step="0.1" value={distance} onChange={(e) => setDistance(e.target.value)} style={styles.input} placeholder="2.5" />
              </div>
            )}
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Intensité : {intensity}/5</label>
            <input type="range" min="1" max="5" value={intensity} onChange={(e) => setIntensity(parseInt(e.target.value))} style={styles.range} />
            <div style={styles.rangeLabels}>
              <span>Léger</span><span>Modéré</span><span>Intense</span>
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Notes (optionnel)</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} style={{ ...styles.input, minHeight: 60, resize: "vertical" }} placeholder="Comment ça s'est passé ?" />
          </div>

          <button type="submit" style={styles.primaryBtn} disabled={saving}>
            {saving ? "Enregistrement..." : "Enregistrer la séance"}
          </button>
        </form>
      )}
    </div>
  );
}

// ============================================================
// BODY METRICS PAGE
// ============================================================
function BodyMetrics({ token, profileId }) {
  const [weight, setWeight] = useState("");
  const [waist, setWaist] = useState("");
  const [date, setDate] = useState(today());
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => { loadHistory(); }, []);

  const loadHistory = async () => {
    try {
      const data = await supabase.query("body_metrics", {
        filters: `?profile_id=eq.${profileId}&order=measured_on.desc&limit=30`,
        token,
      });
      setHistory(data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await supabase.query("body_metrics", {
        method: "POST",
        body: {
          profile_id: profileId,
          measured_on: date,
          weight_kg: weight ? parseFloat(weight) : null,
          waist_cm: waist ? parseFloat(waist) : null,
        },
        upsert: true,
        token,
      });
      setSaved(true);
      setWeight("");
      setWaist("");
      loadHistory();
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      alert("Erreur: " + err.message);
    }
    setSaving(false);
  };

  const chartData = [...history]
    .reverse()
    .filter((d) => d.weight_kg)
    .map((d) => ({ value: d.weight_kg, label: formatDate(d.measured_on) }));

  return (
    <div style={styles.page}>
      <h2 style={styles.pageTitle}>Poids & mensurations</h2>

      <div style={styles.card}>
        <MiniChart data={chartData} width={300} height={100} color="#2dc26b" />
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Nouvelle mesure</h3>
        <form onSubmit={handleSave} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={styles.input} />
          </div>
          <div style={styles.inputRow}>
            <div style={{ ...styles.inputGroup, flex: 1 }}>
              <label style={styles.label}>Poids (kg)</label>
              <input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} style={styles.input} placeholder="108.0" />
            </div>
            <div style={{ ...styles.inputGroup, flex: 1 }}>
              <label style={styles.label}>Tour de taille (cm)</label>
              <input type="number" step="0.5" value={waist} onChange={(e) => setWaist(e.target.value)} style={styles.input} placeholder="100" />
            </div>
          </div>
          <button type="submit" style={styles.primaryBtn} disabled={saving}>
            {saved ? "✓ Enregistré" : saving ? "..." : "Enregistrer"}
          </button>
        </form>
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Historique</h3>
        {history.length === 0 ? (
          <p style={styles.emptyText}>Aucune mesure</p>
        ) : (
          history.map((m) => (
            <div key={m.id} style={styles.historyRow}>
              <span style={styles.historyDate}>{formatDate(m.measured_on)}</span>
              <span style={styles.historyValue}>
                {m.weight_kg && `${m.weight_kg} kg`}
                {m.waist_cm && ` · ${m.waist_cm} cm`}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================
// DAILY LOG PAGE
// ============================================================
function DailyLog({ token, profileId }) {
  const [date, setDate] = useState(today());
  const [log, setLog] = useState({
    fasting_respected: null,
    meals_count: 2,
    water_liters: 0,
    food_quality: 3,
    snacking: false,
    sleep_hours: null,
    sleep_quality: 3,
    energy_level: 3,
    mood: 3,
    work_quality: 3,
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadLog(); }, [date]);

  const loadLog = async () => {
    setLoading(true);
    try {
      const data = await supabase.query("daily_log", {
        filters: `?profile_id=eq.${profileId}&log_date=eq.${date}&limit=1`,
        token,
      });
      if (data?.[0]) {
        setLog({
          fasting_respected: data[0].fasting_respected,
          meals_count: data[0].meals_count || 2,
          water_liters: data[0].water_liters || 0,
          food_quality: data[0].food_quality || 3,
          snacking: data[0].snacking || false,
          sleep_hours: data[0].sleep_hours,
          sleep_quality: data[0].sleep_quality || 3,
          energy_level: data[0].energy_level || 3,
          mood: data[0].mood || 3,
          work_quality: data[0].work_quality || 3,
          notes: data[0].notes || "",
        });
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Try upsert
      await supabase.query(`daily_log`, {
        method: "POST",
        body: { profile_id: profileId, log_date: date, ...log },
        upsert: true,
        token,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      alert("Erreur: " + err.message);
    }
    setSaving(false);
  };

  const ScoreSelector = ({ value, onChange, labels = ["😫", "😕", "😐", "🙂", "😄"] }) => (
    <div style={styles.scoreRow}>
      {[1, 2, 3, 4, 5].map((v) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          style={{
            ...styles.scoreBtn,
            ...(value === v ? styles.scoreBtnActive : {}),
          }}
        >
          {labels[v - 1]}
        </button>
      ))}
    </div>
  );

  if (loading) return <div style={styles.loading}>Chargement...</div>;

  return (
    <div style={styles.page}>
      <h2 style={styles.pageTitle}>Journal du jour</h2>

      <div style={styles.inputGroup}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={styles.input} />
      </div>

      {/* Fasting */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>🍽️ Alimentation</h3>

        <div style={styles.inputGroup}>
          <label style={styles.label}>Jeûne intermittent respecté ?</label>
          <div style={styles.toggleRow}>
            <button
              onClick={() => setLog({ ...log, fasting_respected: true })}
              style={{ ...styles.toggleBtn, ...(log.fasting_respected === true ? styles.toggleBtnYes : {}) }}
            >Oui ✓</button>
            <button
              onClick={() => setLog({ ...log, fasting_respected: false })}
              style={{ ...styles.toggleBtn, ...(log.fasting_respected === false ? styles.toggleBtnNo : {}) }}
            >Non ✗</button>
          </div>
        </div>

        <div style={styles.inputGroup}>
          <label style={styles.label}>Grignotage ?</label>
          <div style={styles.toggleRow}>
            <button
              onClick={() => setLog({ ...log, snacking: false })}
              style={{ ...styles.toggleBtn, ...(log.snacking === false ? styles.toggleBtnYes : {}) }}
            >Non ✓</button>
            <button
              onClick={() => setLog({ ...log, snacking: true })}
              style={{ ...styles.toggleBtn, ...(log.snacking === true ? styles.toggleBtnNo : {}) }}
            >Oui ✗</button>
          </div>
        </div>

        <div style={styles.inputRow}>
          <div style={{ ...styles.inputGroup, flex: 1 }}>
            <label style={styles.label}>Repas</label>
            <input type="number" value={log.meals_count} onChange={(e) => setLog({ ...log, meals_count: parseInt(e.target.value) || 0 })} style={styles.input} />
          </div>
          <div style={{ ...styles.inputGroup, flex: 1 }}>
            <label style={styles.label}>Eau (litres)</label>
            <input type="number" step="0.25" value={log.water_liters} onChange={(e) => setLog({ ...log, water_liters: parseFloat(e.target.value) || 0 })} style={styles.input} />
          </div>
        </div>

        <div style={styles.inputGroup}>
          <label style={styles.label}>Qualité alimentation</label>
          <ScoreSelector value={log.food_quality} onChange={(v) => setLog({ ...log, food_quality: v })} />
        </div>
      </div>

      {/* Wellbeing */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>😴 Bien-être</h3>

        <div style={styles.inputGroup}>
          <label style={styles.label}>Heures de sommeil</label>
          <input type="number" step="0.5" value={log.sleep_hours || ""} onChange={(e) => setLog({ ...log, sleep_hours: parseFloat(e.target.value) || null })} style={styles.input} placeholder="7.5" />
        </div>

        <div style={styles.inputGroup}>
          <label style={styles.label}>Qualité du sommeil</label>
          <ScoreSelector value={log.sleep_quality} onChange={(v) => setLog({ ...log, sleep_quality: v })} />
        </div>

        <div style={styles.inputGroup}>
          <label style={styles.label}>Niveau d'énergie</label>
          <ScoreSelector value={log.energy_level} onChange={(v) => setLog({ ...log, energy_level: v })} labels={["⚡", "⚡⚡", "⚡⚡⚡", "⚡⚡⚡⚡", "⚡⚡⚡⚡⚡"]} />
        </div>

        <div style={styles.inputGroup}>
          <label style={styles.label}>Humeur</label>
          <ScoreSelector value={log.mood} onChange={(v) => setLog({ ...log, mood: v })} />
        </div>
      </div>

      {/* Work */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>💻 Productivité</h3>
        <div style={styles.inputGroup}>
          <label style={styles.label}>Qualité session de travail</label>
          <ScoreSelector value={log.work_quality} onChange={(v) => setLog({ ...log, work_quality: v })} labels={["💤", "📉", "📊", "📈", "🚀"]} />
        </div>
      </div>

      {/* Notes */}
      <div style={styles.card}>
        <div style={styles.inputGroup}>
          <label style={styles.label}>Notes du jour</label>
          <textarea
            value={log.notes}
            onChange={(e) => setLog({ ...log, notes: e.target.value })}
            style={{ ...styles.input, minHeight: 60, resize: "vertical" }}
            placeholder="Comment s'est passée ta journée ?"
          />
        </div>
      </div>

      <button onClick={handleSave} style={styles.primaryBtn} disabled={saving}>
        {saved ? "✓ Enregistré !" : saving ? "..." : "Sauvegarder le journal"}
      </button>
      <div style={{ height: 80 }} />
    </div>
  );
}

// ============================================================
// MAIN APP
// ============================================================
export default function App() {
  const [session, setSession] = useState(null);
  const [page, setPage] = useState("home");
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const stored = localStorage?.getItem?.("ys_session");
    if (stored) {
      try {
        const s = JSON.parse(stored);
        setSession(s);
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (session?.access_token) {
      loadProfile();
    }
  }, [session]);

  const loadProfile = async () => {
    try {
      const data = await supabase.query("profiles", {
        filters: `?id=eq.${session.user.id}&limit=1`,
        token: session.access_token,
      });
      if (data?.[0]) setProfile(data[0]);
    } catch (err) {
      console.error("Profile load error:", err);
    }
  };

  const handleAuth = (data) => {
    setSession(data);
    try { localStorage?.setItem?.("ys_session", JSON.stringify(data)); } catch {}
  };

  const handleLogout = () => {
    setSession(null);
    setProfile(null);
    try { localStorage?.removeItem?.("ys_session"); } catch {}
  };

  if (!session) return <AuthScreen onAuth={handleAuth} />;

  const token = session.access_token;
  const profileId = session.user?.id;

  const renderPage = () => {
    switch (page) {
      case "home": return <Dashboard token={token} profileId={profileId} profile={profile} />;
      case "activity": return <LogActivity token={token} profileId={profileId} onSaved={() => setPage("home")} />;
      case "weight": return <BodyMetrics token={token} profileId={profileId} />;
      case "log": return <DailyLog token={token} profileId={profileId} />;
      default: return <Dashboard token={token} profileId={profileId} profile={profile} />;
    }
  };

  return (
    <div style={styles.appContainer}>
      <style>{fonts}</style>

      {/* Header */}
      <header style={styles.header}>
        <h1 style={styles.headerTitle}>Younes Sport</h1>
        <button onClick={handleLogout} style={styles.logoutBtn} title="Déconnexion">
          {Icons.logout({ size: 18 })}
        </button>
      </header>

      {/* Content */}
      <main style={styles.main}>
        {renderPage()}
      </main>

      {/* Bottom nav */}
      <nav style={styles.bottomNav}>
        {[
          { id: "home", icon: Icons.home, label: "Accueil" },
          { id: "activity", icon: Icons.walk, label: "Séance" },
          { id: "weight", icon: Icons.trend, label: "Poids" },
          { id: "log", icon: Icons.clipboard, label: "Journal" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setPage(tab.id)}
            style={{
              ...styles.navBtn,
              ...(page === tab.id ? styles.navBtnActive : {}),
            }}
          >
            {tab.icon({ size: 22, color: page === tab.id ? "#2dc26b" : "#999" })}
            <span style={{
              ...styles.navLabel,
              color: page === tab.id ? "#2dc26b" : "#999",
            }}>{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

// ============================================================
// STYLES
// ============================================================
const styles = {
  // App layout
  appContainer: {
    fontFamily: "'DM Sans', -apple-system, sans-serif",
    maxWidth: 480,
    margin: "0 auto",
    minHeight: "100vh",
    background: "#fafaf7",
    display: "flex",
    flexDirection: "column",
    position: "relative",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px 20px",
    background: "#12081f",
    color: "#fff",
    position: "sticky",
    top: 0,
    zIndex: 100,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 700,
    fontFamily: "'Space Mono', monospace",
    letterSpacing: "-0.5px",
    margin: 0,
  },
  logoutBtn: {
    background: "none",
    border: "none",
    color: "#aaa",
    cursor: "pointer",
    padding: 6,
  },
  main: {
    flex: 1,
    paddingBottom: 80,
    overflowY: "auto",
  },

  // Bottom nav
  bottomNav: {
    position: "fixed",
    bottom: 0,
    left: "50%",
    transform: "translateX(-50%)",
    width: "100%",
    maxWidth: 480,
    display: "flex",
    justifyContent: "space-around",
    background: "#fff",
    borderTop: "1px solid #eee",
    padding: "6px 0 env(safe-area-inset-bottom, 8px)",
    zIndex: 100,
  },
  navBtn: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
    border: "none",
    background: "none",
    cursor: "pointer",
    padding: "6px 12px",
    borderRadius: 8,
    transition: "all 0.15s",
  },
  navBtnActive: {
    background: "#f0faf0",
  },
  navLabel: {
    fontSize: 10,
    fontWeight: 500,
    letterSpacing: "0.3px",
  },

  // Pages
  page: {
    padding: "16px 20px",
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: 700,
    margin: "0 0 16px",
    color: "#12081f",
  },
  greeting: {
    fontSize: 24,
    fontWeight: 700,
    margin: "0 0 2px",
    color: "#12081f",
  },
  dateText: {
    fontSize: 14,
    color: "#888",
    margin: "0 0 20px",
    textTransform: "capitalize",
  },

  // Cards
  card: {
    background: "#fff",
    borderRadius: 16,
    padding: "18px 20px",
    marginBottom: 14,
    border: "1px solid #f0efe8",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 600,
    color: "#12081f",
    margin: "0 0 10px",
  },
  badge: {
    fontSize: 12,
    fontWeight: 700,
    padding: "3px 10px",
    borderRadius: 20,
  },
  bigNumber: {
    fontSize: 32,
    fontWeight: 700,
    color: "#12081f",
    fontFamily: "'Space Mono', monospace",
    marginBottom: 12,
  },
  goalText: {
    fontSize: 14,
    fontWeight: 400,
    color: "#aaa",
    fontFamily: "'DM Sans', sans-serif",
  },

  // Stats
  statRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 8,
  },
  statItem: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    flex: 1,
    padding: "10px 4px",
    background: "#fafaf7",
    borderRadius: 12,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 700,
    color: "#12081f",
    fontFamily: "'Space Mono', monospace",
  },
  statLabel: {
    fontSize: 10,
    color: "#999",
    marginTop: 2,
    textAlign: "center",
  },

  // Activity rows
  activityRow: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "10px 0",
    borderBottom: "1px solid #f5f5f0",
  },
  activityEmoji: {
    fontSize: 24,
    width: 36,
    textAlign: "center",
  },
  activityInfo: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
  },
  activityName: {
    fontSize: 14,
    fontWeight: 600,
    color: "#12081f",
  },
  activityMeta: {
    fontSize: 12,
    color: "#999",
  },
  intensityDot: {
    fontSize: 11,
    fontWeight: 600,
    padding: "2px 8px",
    borderRadius: 12,
    color: "#333",
  },

  // History
  historyRow: {
    display: "flex",
    justifyContent: "space-between",
    padding: "8px 0",
    borderBottom: "1px solid #f5f5f0",
  },
  historyDate: {
    fontSize: 13,
    color: "#999",
  },
  historyValue: {
    fontSize: 14,
    fontWeight: 600,
    color: "#12081f",
    fontFamily: "'Space Mono', monospace",
  },

  // Forms
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  inputGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    marginBottom: 4,
  },
  inputRow: {
    display: "flex",
    gap: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: 600,
    color: "#666",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  input: {
    padding: "10px 14px",
    border: "1.5px solid #e8e7e0",
    borderRadius: 10,
    fontSize: 15,
    fontFamily: "'DM Sans', sans-serif",
    background: "#fafaf7",
    outline: "none",
    transition: "border-color 0.2s",
    width: "100%",
    boxSizing: "border-box",
  },
  range: {
    width: "100%",
    accentColor: "#2dc26b",
  },
  rangeLabels: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 10,
    color: "#aaa",
  },

  // Type grid
  typeGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 10,
    marginBottom: 20,
  },
  typeBtn: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "14px 8px",
    border: "1.5px solid #e8e7e0",
    borderRadius: 14,
    background: "#fff",
    cursor: "pointer",
    transition: "all 0.15s",
  },
  typeBtnActive: {
    borderColor: "#2dc26b",
    background: "#f0faf0",
    boxShadow: "0 0 0 2px rgba(45,194,107,0.15)",
  },

  // Score buttons
  scoreRow: {
    display: "flex",
    gap: 6,
  },
  scoreBtn: {
    flex: 1,
    padding: "8px 4px",
    border: "1.5px solid #e8e7e0",
    borderRadius: 10,
    background: "#fff",
    cursor: "pointer",
    fontSize: 16,
    textAlign: "center",
    transition: "all 0.15s",
  },
  scoreBtnActive: {
    borderColor: "#2dc26b",
    background: "#f0faf0",
    boxShadow: "0 0 0 2px rgba(45,194,107,0.15)",
  },

  // Toggle buttons
  toggleRow: {
    display: "flex",
    gap: 8,
  },
  toggleBtn: {
    flex: 1,
    padding: "10px",
    border: "1.5px solid #e8e7e0",
    borderRadius: 10,
    background: "#fff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 500,
    transition: "all 0.15s",
    fontFamily: "'DM Sans', sans-serif",
  },
  toggleBtnYes: {
    borderColor: "#2dc26b",
    background: "#f0faf0",
    color: "#2e7d32",
  },
  toggleBtnNo: {
    borderColor: "#ef5350",
    background: "#fce4ec",
    color: "#c62828",
  },

  // Buttons
  primaryBtn: {
    padding: "14px 24px",
    background: "#2dc26b",
    color: "#fff",
    border: "none",
    borderRadius: 12,
    fontSize: 15,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "'DM Sans', sans-serif",
    letterSpacing: "0.3px",
    transition: "all 0.15s",
    width: "100%",
  },
  linkBtn: {
    background: "none",
    border: "none",
    color: "#2dc26b",
    fontSize: 13,
    cursor: "pointer",
    padding: "12px",
    fontFamily: "'DM Sans', sans-serif",
  },

  // Auth
  authContainer: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    background: "#12081f",
    fontFamily: "'DM Sans', sans-serif",
  },
  authCard: {
    background: "#fff",
    borderRadius: 24,
    padding: "40px 28px",
    width: "100%",
    maxWidth: 380,
  },
  authHeader: {
    textAlign: "center",
    marginBottom: 28,
  },
  authLogo: {
    fontSize: 48,
    marginBottom: 8,
  },
  authTitle: {
    fontSize: 26,
    fontWeight: 700,
    color: "#12081f",
    margin: "0 0 4px",
    fontFamily: "'Space Mono', monospace",
  },
  authSubtitle: {
    fontSize: 14,
    color: "#999",
    margin: 0,
  },
  authForm: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  error: {
    color: "#c62828",
    fontSize: 13,
    background: "#fce4ec",
    padding: "8px 12px",
    borderRadius: 8,
    margin: 0,
  },

  // Misc
  loading: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: 60,
    color: "#999",
    fontSize: 14,
  },
  emptyText: {
    color: "#bbb",
    fontSize: 13,
    fontStyle: "italic",
    textAlign: "center",
    padding: 20,
  },
};
