import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Box,
  Button,
  Switch,
  FormControlLabel,
  CssBaseline,
  Paper,
  Typography,
} from "@mui/material";
import "./App.css";

/**
 * Helper: Fetch advice from adviceslip API
 */
async function fetchAdvice() {
  try {
    const res = await fetch("https://api.adviceslip.com/advice", {
      cache: "no-cache",
    });
    const json = await res.json();
    return json?.slip?.advice ?? "Be mindful — advice not found.";
  } catch (e) {
    return "Hmm — can't fetch advice right now. Try again.";
  }
}

/**
 * Sound: small "crack" + "pop" created by WebAudio API
 */
function useCrackSound() {
  const ctxRef = useRef(null);

  const initCtx = () => {
    if (!ctxRef.current) {
      ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      // resume in case it’s suspended (Chrome policy)
      if (ctxRef.current.state === "suspended") {
        ctxRef.current.resume();
      }
    }
  };

  const playCrack = useCallback(() => {
    try {
      initCtx();
      const ctx = ctxRef.current;
      if (!ctx) return;

      // --- main crack ---
      const bufferSize = ctx.sampleRate * 0.15;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.05));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 1800 + Math.random() * 600;
      bandpass.Q.value = 1.5;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.6, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

      noise.connect(bandpass).connect(gain).connect(ctx.destination);
      noise.start();

      // --- crumb pops ---
      for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator();
        osc.type = "square";
        osc.frequency.value = 600 + Math.random() * 500;
        const oscGain = ctx.createGain();
        oscGain.gain.setValueAtTime(0.001, ctx.currentTime + 0.03 * i);
        oscGain.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.03 * i + 0.02);
        oscGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03 * i + 0.12);
        osc.connect(oscGain).connect(ctx.destination);
        osc.start(ctx.currentTime + 0.03 * i);
        osc.stop(ctx.currentTime + 0.03 * i + 0.12);
      }

      // --- tiny tick ---
      const tick = ctx.createBufferSource();
      const tb = ctx.createBuffer(1, 256, ctx.sampleRate);
      const out = tb.getChannelData(0);
      for (let i = 0; i < 256; i++) out[i] = (Math.random() * 2 - 1) * Math.exp(-i / 25);
      tick.buffer = tb;
      const tickGain = ctx.createGain();
      tickGain.gain.value = 0.6;
      tick.connect(tickGain).connect(ctx.destination);
      tick.start(ctx.currentTime + 0.05);

    } catch (e) {
      console.warn("Audio error:", e);
    }
  }, []);

  return { playCrack };
}



/**
 * Particles Canvas: draws crumb particles bursting from center
 */
function ParticlesCanvas({ trigger, darkMode }) {
  const canvasRef = useRef(null);
  const reqRef = useRef(null);
  const particlesRef = useRef([]);
  const lastTriggerRef = useRef(0);

  // initialize canvas size
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      c.width = c.clientWidth * dpr;
      c.height = c.clientHeight * dpr;
      const ctx = c.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
    };
  }, []);

  // create new particles on trigger
  useEffect(() => {
    if (!trigger) return;
    // prevent repeated same triggers
    if (lastTriggerRef.current === trigger) return;
    lastTriggerRef.current = trigger;
    const c = canvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2 + 10;

    const newParticles = [];
    const count = 28 + Math.floor(Math.random() * 12);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const speed = 2 + Math.random() * 6;
      const size = 3 + Math.random() * 8;
      const life = 60 + Math.random() * 60;
      const hue = darkMode ? 40 + Math.random() * 30 : 30 + Math.random() * 20;
      newParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 2,
        vy: Math.sin(angle) * speed * -1 - Math.random() * 1.5,
        size,
        life,
        age: 0,
        hue,
        rotate: Math.random() * Math.PI,
        angularV: (Math.random() - 0.5) * 0.3,
      });
    }
    particlesRef.current.push(...newParticles);
  }, [trigger, darkMode]);

  // animation loop
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");

    function frame() {
      const w = c.clientWidth;
      const h = c.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age++;
        p.vy += 0.07; // gravity
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.995;
        p.vy *= 0.995;
        p.rotate += p.angularV;

        const alpha = Math.max(0, 1 - p.age / p.life);
        const s = p.size * (1 + 0.2 * Math.sin(p.age / 5));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotate);
        ctx.fillStyle = `hsl(${p.hue} 60% 40%)`;
        // draw crumb rectangle with rounded corners
        drawRoundedRect(ctx, -s / 2, -s / 2, s, s * 0.65, 1);
        ctx.fill();
        ctx.restore();

        if (p.age > p.life) particles.splice(i, 1);
      }

      reqRef.current = requestAnimationFrame(frame);
    }
    reqRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(reqRef.current);
  }, []);

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return <canvas ref={canvasRef} className="particles-canvas" />;
}

/**
 * CookieSVG - an inline SVG cookie that can animate cracking.
 * Exposes props: broken (bool) and onCrackComplete (optional)
 */
function CookieSVG({ broken, animKey }) {
  // We'll animate the two halves: left & right + a few darker chips.
  // Use CSS classes `cookie-half left` `cookie-half right` to transition.
  return (
    <svg
      viewBox="0 0 300 300"
      className={`cookie-svg ${broken ? "cookie-broken" : ""}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      key={animKey}
    >
      <defs>
        <radialGradient id="cookieGrad" cx="40%" cy="35%">
          <stop offset="0%" stopColor="#ffe9b3" />
          <stop offset="55%" stopColor="#f3c06b" />
          <stop offset="100%" stopColor="#c57a2e" />
        </radialGradient>
        <filter id="softShadow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#000" floodOpacity="0.25" />
        </filter>
      </defs>

      {/* shadow under cookie */}
      <ellipse cx="150" cy="230" rx="85" ry="18" fill="rgba(0,0,0,0.12)" />

      {/* left half */}
      <g className="cookie-half left" filter="url(#softShadow)">
        <path
          d="M150 50
             A90 90 0 1 0 70 190
             C88 205 110 222 150 222
             Z"
          fill="url(#cookieGrad)"
        />
        {/* chocolate chips */}
        <circle cx="110" cy="120" r="9" fill="#51311c" opacity="0.95" />
        <circle cx="120" cy="170" r="6" fill="#533524" />
        <circle cx="136" cy="95" r="5.5" fill="#4d2c1b" />
      </g>

      {/* right half */}
      <g className="cookie-half right" filter="url(#softShadow)">
        <path
          d="M150 50
             A90 90 0 1 1 230 190
             C212 205 190 222 150 222
             Z"
          fill="url(#cookieGrad)"
        />
        <circle cx="185" cy="120" r="8.5" fill="#4b2b18" />
        <circle cx="170" cy="160" r="6.5" fill="#472616" />
        <circle cx="210" cy="145" r="5" fill="#4e2d1c" />
      </g>

      {/* inner crack lines (animated) */}
      <g className="crack-lines">
        <path d="M150 70 L148 90 L160 110 L145 130 L155 150 L150 170" stroke="#6b3f22" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/**
 * Main App
 */
export default function App() {
  const [broken, setBroken] = useState(false);
  const [advice, setAdvice] = useState("");
  const [showAdvice, setShowAdvice] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [animKey, setAnimKey] = useState(0); // key to re-render SVG for fresh animation
  const { playCrack } = useCrackSound();
  const isFetchingRef = useRef(false);

  // Break cookie: animate crack, play sound, create particles, fetch advice
  const breakCookie = async () => {
    if (broken || isFetchingRef.current) return;
    isFetchingRef.current = true;
    setBroken(true);
    setAnimKey((k) => k + 1);

    // play sound
    playCrack();

    // burst particles by bumping trigger
    setBurstTrigger((t) => t + 1);

    // bouncy animation: show advice after a small delay (timed to CSS)
    const adv = await fetchAdvice();
    // delay to sync with animation (cookie crack animation ~650ms)
    setTimeout(() => {
      setAdvice(adv);
      setShowAdvice(true);
      isFetchingRef.current = false;
    }, 550);
  };

  // Reset cookie: reverse animation and hide advice
  const resetCookie = () => {
    if (!broken) return;
    setShowAdvice(false);
    // gentle delay to let advice fade then snap cookie back
    setTimeout(() => {
      setBroken(false);
      setAdvice("");
      // fresh key so SVG resets
      setAnimKey((k) => k + 1);
    }, 420);
  };

  // keyboard: space to crack, r to reset
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        breakCookie();
      } else if (e.key.toLowerCase() === "r") {
        resetCookie();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <CssBaseline />
      <Box className={`app ${darkMode ? "dark" : "light"}`}>
        <Paper className="panel" elevation={8}>
          <Box className="header">
            <Typography variant="h4" className="logo">Advice Cookie</Typography>
            <Box className="controls">
              <FormControlLabel
                control={<Switch checked={darkMode} onChange={() => setDarkMode((s) => !s)} />}
                label="Dark"
              />
              <Button variant="contained" onClick={() => { if (broken) resetCookie(); else breakCookie(); }}>
                {broken ? "Reset" : "Crack"}
              </Button>
            </Box>
          </Box>

          <Box className="stage">
            {/* particles canvas behind */}
            <ParticlesCanvas trigger={burstTrigger} darkMode={darkMode} />

            {/* cookie SVG (clickable) */}
            <Box className="cookie-hit" onClick={breakCookie} onTouchStart={breakCookie} role="button" tabIndex={0} aria-label="Crack the cookie">
              <CookieSVG broken={broken} animKey={animKey} />
            </Box>

            {/* advice message bubble */}
            <div className={`advice-bubble ${showAdvice ? "show" : ""}`}>
              <div className="advice-text">{advice}</div>
              <div className="from-label">— inside cookie</div>
            </div>
          </Box>

          <Box className="footer">
            <Typography variant="caption">Click the cookie or press <strong>Space</strong>. Press <strong>R</strong> to reset.</Typography>
          </Box>
        </Paper>
      </Box>
    </>
  );
}
