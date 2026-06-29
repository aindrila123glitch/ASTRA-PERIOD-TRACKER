import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Sparkles, 
  Settings, 
  Calendar as CalendarIcon, 
  Activity, 
  Layers, 
  ChevronLeft, 
  ChevronRight, 
  Info,
  Droplet,
  Heart,
  Smile,
  Zap,
  RefreshCw,
  History,
  AlertTriangle
} from 'lucide-react';
import './App.css';

// --- HORMONE VALUES CURVES GENERATOR ---
const getHormoneLevels = (day, cycleLen) => {
  const ovDay = Math.floor(cycleLen / 2);
  
  // LH Curve: baseline 8%, sharp spike on day ovDay - 1
  let lh = 8;
  const lhDist = day - (ovDay - 1);
  lh += 92 * Math.exp(-Math.pow(lhDist / 1.1, 2));
  
  // FSH Curve: baseline 12%, early bump on day 3, moderate peak on day ovDay - 1
  let fsh = 12;
  fsh += 18 * Math.exp(-Math.pow((day - 3) / 1.5, 2)); // early growth trigger
  fsh += 38 * Math.exp(-Math.pow((day - (ovDay - 1)) / 1.1, 2)); // ovulation surge
  
  // Estrogen Curve: peaks at ovDay - 1, dips, secondary peak at ovDay + 7
  let estrogen = 15;
  if (day <= ovDay - 1) {
    const progress = (day - 1) / (ovDay - 2 || 1);
    estrogen = 15 + 80 * Math.pow(progress, 2.5);
  } else if (day <= ovDay + 1) {
    const progress = (day - (ovDay - 1)) / 2;
    estrogen = 95 - 60 * progress;
  } else {
    const midLuteal = ovDay + 7;
    if (day < midLuteal) {
      const progress = (day - (ovDay + 1)) / (midLuteal - (ovDay + 1));
      estrogen = 35 + 30 * Math.sin(progress * Math.PI / 2);
    } else {
      const progress = (cycleLen - day) / (cycleLen - midLuteal || 1);
      estrogen = 15 + 50 * Math.sin(progress * Math.PI / 2);
    }
  }
  
  // Progesterone Curve: low until ovulation, peaks at ovDay + 7, drops before bleeding
  let progesterone = 5;
  if (day > ovDay) {
    const midLuteal = ovDay + 7;
    if (day <= midLuteal) {
      const progress = (day - ovDay) / (midLuteal - ovDay);
      progesterone = 5 + 85 * Math.sin(progress * Math.PI / 2);
    } else {
      const progress = (cycleLen - day) / (cycleLen - midLuteal || 1);
      progesterone = 5 + 85 * Math.pow(progress, 1.5);
    }
  }
  
  return {
    lh: Math.round(Math.min(100, Math.max(0, lh))),
    fsh: Math.round(Math.min(100, Math.max(0, fsh))),
    estrogen: Math.round(Math.min(100, Math.max(0, estrogen))),
    progesterone: Math.round(Math.min(100, Math.max(0, progesterone))),
  };
};

// --- REACT COMPONENTS ---

// 1. SPACE DUST BACKGROUND CANVAS
function SpaceDustCanvas() {
  const canvasRef = useRef(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let animationId;
    let particles = [];
    const particleCount = 60;
    
    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 1.5 + 0.5,
        speedX: (Math.random() - 0.5) * 0.15,
        speedY: (Math.random() - 0.5) * 0.15,
        opacity: Math.random() * 0.6 + 0.1,
        color: Math.random() > 0.5 ? 'rgba(6, 182, 212, 0.4)' : 'rgba(139, 92, 246, 0.3)'
      });
    }
    
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;
        
        // Wrap around borders
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.shadowBlur = 0; // reset
      });
      
      animationId = requestAnimationFrame(animate);
    };
    animate();
    
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []);
  
  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-0" />;
}

// 2. ENDOMETRIAL LINING SCAN CANVAS
function LiningScanCanvas({ activeDay, cycleLength, periodDuration }) {
  const canvasRef = useRef(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let animFrame;
    let waveOffset = 0;
    
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;
      
      // Grid Background
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.3)';
      ctx.lineWidth = 1;
      const gridSize = 15;
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      
      // Calculate depth thickness in mm (from 2mm up to 14mm)
      const ovDay = Math.floor(cycleLength / 2);
      let depthMM = 2; // base
      let label = "Proliferative Phase";
      let statusColor = '#10b981'; // emerald
      
      if (activeDay <= periodDuration) {
        // Menstruation: lining sheds from 12mm down to 2mm
        const progress = (activeDay - 0.5) / periodDuration;
        depthMM = 12 - 10 * progress;
        label = "Desquamating (Menstrual) Phase";
        statusColor = '#f43f5e'; // rose
      } else if (activeDay > periodDuration && activeDay < ovDay - 1) {
        // Follicular: grows from 2mm to 8mm
        const progress = (activeDay - periodDuration) / (ovDay - 1 - periodDuration);
        depthMM = 2 + 6 * progress;
        label = "Proliferating Follicular Phase";
        statusColor = '#10b981'; // emerald
      } else if (activeDay >= ovDay - 1 && activeDay <= ovDay + 1) {
        // Ovulation: thickness 8mm to 10mm
        const progress = (activeDay - (ovDay - 1)) / 2;
        depthMM = 8 + 2 * progress;
        label = "Peak Fertile Ovulatory Phase";
        statusColor = '#06b6d4'; // cyan
      } else {
        // Luteal: secretory lining reaches 10mm to 14mm
        const midLuteal = ovDay + 7;
        if (activeDay <= midLuteal) {
          const progress = (activeDay - (ovDay + 1)) / (midLuteal - (ovDay + 1));
          depthMM = 10 + 3.5 * Math.sin(progress * Math.PI / 2);
        } else {
          const progress = (cycleLength - activeDay) / (cycleLength - midLuteal || 1);
          depthMM = 12 + 1.5 * Math.pow(progress, 1.2);
        }
        label = "Secretory Luteal Phase";
        statusColor = '#8b5cf6'; // violet
      }
      
      // Convert MM to pixel height (max 14mm maps to 105px)
      const basaleHeight = 15;
      const functionalHeight = depthMM * 7.5;
      const totalTissueHeight = basaleHeight + functionalHeight;
      const bottomY = height;
      const topY = bottomY - totalTissueHeight;
      
      // Wave motion for dynamic organic effect
      waveOffset += 0.05;
      
      // --- DRAW 1: STRATUM BASALE (Base Layer) ---
      const basaleGradient = ctx.createLinearGradient(0, bottomY - basaleHeight, 0, bottomY);
      basaleGradient.addColorStop(0, 'rgba(127, 29, 29, 0.9)'); // deep red
      basaleGradient.addColorStop(1, 'rgba(67, 12, 12, 1)'); // very dark red
      
      ctx.fillStyle = basaleGradient;
      ctx.fillRect(0, bottomY - basaleHeight, width, basaleHeight);
      
      // --- DRAW 2: STRATUM FUNCTIONALE (Functional Layer) ---
      // Generate wavy top boundary
      ctx.beginPath();
      ctx.moveTo(0, bottomY - basaleHeight);
      
      // Wavy outline
      for (let x = 0; x <= width; x += 5) {
        const sineWave = Math.sin(x * 0.03 + waveOffset) * 2;
        const noise = Math.cos(x * 0.07 + waveOffset * 0.5) * 1.5;
        const currentTopY = topY + sineWave + noise;
        ctx.lineTo(x, currentTopY);
      }
      
      ctx.lineTo(width, bottomY - basaleHeight);
      ctx.closePath();
      
      // Gradient for tissue
      const tissueGradient = ctx.createLinearGradient(0, topY, 0, bottomY - basaleHeight);
      if (activeDay <= periodDuration) {
        // Menstrual: reddish, translucent, broken gradient
        tissueGradient.addColorStop(0, 'rgba(244, 63, 94, 0.3)');
        tissueGradient.addColorStop(0.5, 'rgba(190, 24, 74, 0.45)');
        tissueGradient.addColorStop(1, 'rgba(127, 29, 29, 0.8)');
      } else {
        // Normal growing phase: rosy healthy pink to red
        tissueGradient.addColorStop(0, `${statusColor}44`); // glowing peak
        tissueGradient.addColorStop(0.2, 'rgba(236, 72, 153, 0.35)'); // pink
        tissueGradient.addColorStop(0.7, 'rgba(190, 24, 74, 0.6)'); // dark pink-red
        tissueGradient.addColorStop(1, 'rgba(127, 29, 29, 0.95)'); // deep red anchor
      }
      
      ctx.fillStyle = tissueGradient;
      ctx.fill();
      
      // Draw glowing boundary line
      ctx.beginPath();
      for (let x = 0; x <= width; x += 5) {
        const sineWave = Math.sin(x * 0.03 + waveOffset) * 2;
        const noise = Math.cos(x * 0.07 + waveOffset * 0.5) * 1.5;
        const currentTopY = topY + sineWave + noise;
        if (x === 0) ctx.moveTo(x, currentTopY);
        else ctx.lineTo(x, currentTopY);
      }
      ctx.strokeStyle = statusColor;
      ctx.lineWidth = 2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = statusColor;
      ctx.stroke();
      ctx.shadowBlur = 0; // reset shadow
      
      // --- DRAW 3: MENSTRUAL SHEDDING ANIMATION (CELL PARTICLES) ---
      if (activeDay <= periodDuration) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.6)';
        for (let i = 0; i < 8; i++) {
          const px = (Math.sin(waveOffset + i * 1.2) * 0.5 + 0.5) * width;
          const py = topY - 10 - ((waveOffset * 30 + i * 25) % 60);
          const size = Math.sin(waveOffset + i) * 1.5 + 2;
          ctx.beginPath();
          ctx.arc(px, py, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      
      // --- DRAW 4: SPIRAL ARTERIES & UTERINE GLANDS ---
      const arteryCount = 6;
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)'; // vibrant blood red
      ctx.shadowColor = 'rgba(239, 68, 68, 0.5)';
      
      for (let i = 0; i < arteryCount; i++) {
        const startX = (i + 0.5) * (width / arteryCount);
        ctx.beginPath();
        ctx.moveTo(startX, bottomY - 3);
        
        const artHeight = functionalHeight * 0.85;
        const spiralTopY = bottomY - basaleHeight - artHeight;
        
        let py = bottomY - basaleHeight;
        ctx.lineTo(startX, py);
        
        let coilRadius = 1;
        let coilFreq = 0.1;
        if (activeDay > periodDuration) {
          const lutealProgress = Math.max(0, (activeDay - periodDuration) / (cycleLength - periodDuration));
          coilRadius = 0.5 + lutealProgress * 4.5;
          coilFreq = 0.08 + lutealProgress * 0.12;
        }
        
        if (activeDay > periodDuration) {
          while (py > spiralTopY) {
            py -= 2;
            const coilX = startX + Math.sin(py * coilFreq + waveOffset * 0.5 + i) * coilRadius;
            ctx.lineTo(coilX, py);
          }
          ctx.lineTo(startX - coilRadius * 1.2, py - 3);
          ctx.moveTo(startX, py);
          ctx.lineTo(startX + coilRadius * 1.2, py - 3);
          ctx.stroke();
        }
      }
      
      // Uterine Glands (teal vertical curves)
      ctx.lineWidth = 1.0;
      ctx.strokeStyle = 'rgba(20, 184, 166, 0.35)'; // teal
      for (let i = 0; i < arteryCount - 1; i++) {
        const startX = (i + 1) * (width / arteryCount) - (width / (2 * arteryCount));
        ctx.beginPath();
        ctx.moveTo(startX, bottomY - basaleHeight);
        
        let py = bottomY - basaleHeight;
        const glandTopY = topY + 4;
        
        let serration = 0;
        if (activeDay > ovDay) {
          serration = Math.min(3, (activeDay - ovDay) * 0.3);
        }
        
        while (py > glandTopY) {
          py -= 3;
          const glandX = startX + Math.sin(py * 0.2 + waveOffset * 0.2 + i) * serration;
          ctx.lineTo(glandX, py);
        }
        ctx.stroke();
      }
      
      // Text scale readouts
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = '500 10px Jura';
      ctx.fillText(`DEPTH: ${depthMM.toFixed(1)} mm`, 12, 20);
      
      ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.font = '10px Inter';
      ctx.fillText(label, 12, 33);
      
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.font = '8px Jura';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
      
      for (let m = 0; m <= 16; m += 4) {
        const markY = bottomY - basaleHeight - m * 7.5;
        if (markY > 0) {
          ctx.beginPath();
          ctx.moveTo(width - 30, markY);
          ctx.lineTo(width - 5, markY);
          ctx.stroke();
          ctx.fillText(`${m}mm`, width - 25, markY - 2);
        }
      }
      
      animFrame = requestAnimationFrame(draw);
    };
    draw();
    
    return () => {
      cancelAnimationFrame(animFrame);
    };
  }, [activeDay, cycleLength, periodDuration]);
  
  return (
    <div className="relative w-full h-44 bg-slate-950 border border-slate-900 rounded-2xl overflow-hidden flex items-end p-2 glass-rim-cyan shadow-inner">
      <div className="absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#06b6d4] opacity-50 pointer-events-none animate-scan-line z-20"></div>
      <canvas ref={canvasRef} width={450} height={176} className="w-full h-full mix-blend-screen" />
    </div>
  );
}

// 3. MAIN APP CONTAINER
function App() {
  const [onboarded, setOnboarded] = useState(false);
  const [periodDuration, setPeriodDuration] = useState(5);
  const [cycleLength, setCycleLength] = useState(28);
  const [lastPeriodStart, setLastPeriodStart] = useState('2026-06-12');
  const [activeDay, setActiveDay] = useState(14);
  const [activeTab, setActiveTab] = useState('overview');
  
  // Settings & History Modal overlays
  const [showEditModal, setShowEditModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  
  // Calendar dynamic states (Default: June 2026)
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonth, setCurrentMonth] = useState(5); // 0-indexed, 5 = June
  
  // Custom interactive symptom tracker logging maps
  const [logs, setLogs] = useState({});
  const [activeLogDay, setActiveLogDay] = useState(null); // YYYY-MM-DD for logging panel
  
  // Logged Missed periods by month key (e.g. "2026-06": true)
  const [missedPeriods, setMissedPeriods] = useState({});
  
  // Load configuration and logs on mount
  useEffect(() => {
    const config = localStorage.getItem('astraCycleConfig');
    const savedLogs = localStorage.getItem('astraCycleLogs');
    const savedMissed = localStorage.getItem('astraMissedPeriods');
    
    if (config) {
      const parsed = JSON.parse(config);
      setPeriodDuration(parsed.periodDuration);
      setCycleLength(parsed.cycleLength);
      setLastPeriodStart(parsed.lastPeriodStart);
      setOnboarded(true);
      
      // Calculate current cycle day based on systems fixed date: June 24, 2026
      const today = new Date('2026-06-24');
      const lastDate = new Date(parsed.lastPeriodStart);
      const diffTime = today - lastDate;
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      const currentCycleDay = ((diffDays % parsed.cycleLength) + parsed.cycleLength) % parsed.cycleLength + 1;
      setActiveDay(currentCycleDay);
    }
    
    if (savedLogs) setLogs(JSON.parse(savedLogs));
    if (savedMissed) setMissedPeriods(JSON.parse(savedMissed));
  }, []);

  // Programmatically hide Spline watermark logo
  useEffect(() => {
    const hideSplineLogo = () => {
      const viewer = document.querySelector('spline-viewer');
      if (viewer && viewer.shadowRoot) {
        const logo = viewer.shadowRoot.querySelector('#logo') || 
                     viewer.shadowRoot.querySelector('.spline-watermark') || 
                     viewer.shadowRoot.querySelector('a[href*="spline.design"]') ||
                     viewer.shadowRoot.querySelector('a');
        if (logo) {
          logo.remove();
        }
      }
    };
    const interval = setInterval(hideSplineLogo, 100);
    return () => clearInterval(interval);
  }, []);
  
  // Save configurations
  const handleSaveConfig = (period, cycle, lastDate) => {
    const config = { periodDuration: period, cycleLength: cycle, lastPeriodStart: lastDate };
    localStorage.setItem('astraCycleConfig', JSON.stringify(config));
    
    setPeriodDuration(period);
    setCycleLength(cycle);
    setLastPeriodStart(lastDate);
    setOnboarded(true);
    setShowEditModal(false);
    
    // Recalculate active day
    const today = new Date('2026-06-24');
    const last = new Date(lastDate);
    const diffTime = today - last;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const currentCycleDay = ((diffDays % cycle) + cycle) % cycle + 1;
    setActiveDay(currentCycleDay);
  };
  
  // Toggle symptoms
  const toggleSymptom = (date, symptom) => {
    const dateLogs = logs[date] || { bleeding: false, cramps: false, bloating: false, energy: 'medium' };
    const updated = {
      ...logs,
      [date]: {
        ...dateLogs,
        [symptom]: !dateLogs[symptom]
      }
    };
    setLogs(updated);
    localStorage.setItem('astraCycleLogs', JSON.stringify(updated));
  };
  
  const toggleBleeding = (date) => {
    toggleSymptom(date, 'bleeding');
  };
  
  const setEnergyLevel = (date, level) => {
    const dateLogs = logs[date] || { bleeding: false, cramps: false, bloating: false, energy: 'medium' };
    const updated = {
      ...logs,
      [date]: {
        ...dateLogs,
        energy: level
      }
    };
    setLogs(updated);
    localStorage.setItem('astraCycleLogs', JSON.stringify(updated));
  };
  
  // Calculate day based on circular ring click angle
  const handleWheelClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const clickX = e.clientX - rect.left - centerX;
    const clickY = e.clientY - rect.top - centerY;
    
    // If user clicked near the center (the spline viewport), ignore to allow 3D model interaction
    const distance = Math.sqrt(clickX * clickX + clickY * clickY);
    const outerRadius = rect.width / 2;
    if (distance < outerRadius * 0.70) {
      return; 
    }
    
    // Compute angle from 12 o'clock clockwise
    let angle = Math.atan2(clickY, clickX);
    angle += Math.PI / 2;
    if (angle < 0) {
      angle += 2 * Math.PI;
    }
    
    const day = Math.round((angle / (2 * Math.PI)) * cycleLength) || 1;
    setActiveDay(Math.min(cycleLength, Math.max(1, day)));
  };

  // Determine current active phase details
  const ovDay = Math.floor(cycleLength / 2);
  const phase = useMemo(() => {
    if (activeDay >= 1 && activeDay <= periodDuration) {
      return {
        name: 'Menstrual Phase',
        color: 'rose',
        hex: '#f43f5e',
        tag: 'Desquamation',
        desc: 'Uterine progesterone drops, triggering the shedding of the endometrial functional lining. Follicle growth initiated by baseline FSH release.'
      };
    } else if (activeDay > periodDuration && activeDay < ovDay - 1) {
      return {
        name: 'Follicular Phase',
        color: 'emerald',
        hex: '#10b981',
        tag: 'Proliferation',
        desc: 'Ovarian follicles mature rapidly, secreting rich estradiol (estrogen). This estrogen stimulates repair, proliferation, and vascularization of the endometrial layer.'
      };
    } else if (activeDay >= ovDay - 1 && activeDay <= ovDay + 1) {
      return {
        name: 'Ovulatory Phase',
        color: 'cyan',
        hex: '#06b6d4',
        tag: 'Ovulation',
        desc: 'Estrogen peak triggers a rapid Luteinizing Hormone (LH) surge. The mature oocyte is released into the fallopian tubes. Mucus becomes supportive for fertilization.'
      };
    } else {
      return {
        name: 'Luteal Phase',
        color: 'purple',
        hex: '#8b5cf6',
        tag: 'Secretion',
        desc: 'Corpus luteum secretes dominant progesterone. Spiral arteries curl and uterine glands become sacculated, thickening the tissue in preparation for blastocyst implantation.'
      };
    }
  }, [activeDay, periodDuration, cycleLength, ovDay]);

  const hormoneLevels = useMemo(() => getHormoneLevels(activeDay, cycleLength), [activeDay, cycleLength]);

  // Generate SVG segments
  const circumference = 2 * Math.PI * 40; // R=40 => 251.3
  const segments = useMemo(() => {
    const menstrualDays = periodDuration;
    const follicularDays = (ovDay - 1) - periodDuration;
    const ovulatoryDays = 2;
    const lutealDays = cycleLength - (ovDay + 1);
    
    const scale = circumference / cycleLength;
    const menstrualLen = menstrualDays * scale;
    const follicularLen = follicularDays * scale;
    const ovulatoryLen = ovulatoryDays * scale;
    const lutealLen = lutealDays * scale;
    
    return [
      { name: 'Menstrual', length: menstrualLen, offset: 0, color: '#f43f5e', startDay: 1 },
      { name: 'Follicular', length: follicularLen, offset: -menstrualLen, color: '#10b981', startDay: periodDuration + 1 },
      { name: 'Ovulatory', length: ovulatoryLen, offset: -(menstrualLen + follicularLen), color: '#06b6d4', startDay: ovDay - 1 },
      { name: 'Luteal', length: lutealLen, offset: -(menstrualLen + follicularLen + ovulatoryLen), color: '#8b5cf6', startDay: ovDay + 2 }
    ];
  }, [periodDuration, cycleLength, ovDay, circumference]);

  // Indicator coordinates on ring
  const indicatorCoords = useMemo(() => {
    const angle = ((activeDay - 0.5) / cycleLength) * 2 * Math.PI - Math.PI / 2;
    return {
      x: 50 + 41 * Math.cos(angle),
      y: 50 + 41 * Math.sin(angle)
    };
  }, [activeDay, cycleLength]);

  // Month navigation names
  const monthNames = [
    "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
  ];

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
    setActiveLogDay(null);
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
    setActiveLogDay(null);
  };

  // Generate dynamic calendar days based on currentYear and currentMonth
  const calendarDays = useMemo(() => {
    const days = [];
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    
    // Day of the week for 1st of month (Monday=0, Sunday=6)
    let startDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();
    startDayOfWeek = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1;
    
    for (let i = 0; i < startDayOfWeek; i++) {
      days.push({ dummy: true });
    }
    
    const lastDate = new Date(lastPeriodStart);
    const monthKey = `${currentYear}-${currentMonth + 1 < 10 ? '0' + (currentMonth + 1) : currentMonth + 1}`;
    const isMonthMissed = missedPeriods[monthKey];
    
    for (let d = 1; d <= daysInMonth; d++) {
      const monthStr = currentMonth + 1 < 10 ? '0' + (currentMonth + 1) : currentMonth + 1;
      const dayStr = d < 10 ? '0' + d : d;
      const dateString = `${currentYear}-${monthStr}-${dayStr}`;
      
      const cellDate = new Date(currentYear, currentMonth, d);
      const diffTime = cellDate - lastDate;
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      // Compute cycle day dynamically backwards and forwards
      const cycleDay = ((diffDays % cycleLength) + cycleLength) % cycleLength + 1;
      
      let phaseOfCell = 'luteal';
      if (cycleDay <= periodDuration) phaseOfCell = 'menstrual';
      else if (cycleDay < ovDay - 1) phaseOfCell = 'follicular';
      else if (cycleDay <= ovDay + 1) phaseOfCell = 'ovulatory';
      
      days.push({
        dayNumber: d,
        dateString,
        cycleDay,
        phase: phaseOfCell,
        isToday: currentYear === 2026 && currentMonth === 5 && d === 24, // System date June 24, 2026
        isMonthMissed
      });
    }
    
    return days;
  }, [currentYear, currentMonth, lastPeriodStart, cycleLength, periodDuration, ovDay, missedPeriods]);

  // Generate historical cycles list for History Modal
  const cycleHistoryList = useMemo(() => {
    const list = [];
    let dateCursor = new Date(lastPeriodStart);
    
    for (let i = 0; i < 6; i++) {
      const y = dateCursor.getFullYear();
      const m = dateCursor.getMonth() + 1;
      const monthKey = `${y}-${m < 10 ? '0' + m : m}`;
      const isMissed = missedPeriods[monthKey];
      
      list.push({
        startDate: dateCursor.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        cycleNo: 6 - i,
        isMissed,
        length: cycleLength,
        duration: periodDuration
      });
      
      // Walk back cycle length
      dateCursor.setDate(dateCursor.getDate() - cycleLength);
    }
    return list;
  }, [lastPeriodStart, cycleLength, periodDuration, missedPeriods]);

  const currentMonthKey = useMemo(() => {
    return `${currentYear}-${currentMonth + 1 < 10 ? '0' + (currentMonth + 1) : currentMonth + 1}`;
  }, [currentYear, currentMonth]);

  const isCurrentMonthMissed = missedPeriods[currentMonthKey];

  return (
    <div className="min-h-screen text-slate-100 font-sans p-6 md:p-8 flex flex-col justify-between relative overflow-hidden select-none">
      
      {/* Floating Space Dust Particles */}
      <SpaceDustCanvas />
      <div className="cyber-bg" />
      
      {/* ONBOARDING / PARAMETER CALIBRATION MODAL */}
      {(!onboarded || showEditModal) && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center z-50 transition-all duration-500">
          <div className="bg-slate-900/50 border border-cyan-500/35 p-8 rounded-3xl shadow-[0_0_60px_rgba(6,182,212,0.15)] max-w-md w-full text-center backdrop-blur-2xl animate-fade-in glass-rim-cyan relative">
            
            {showEditModal && (
              <button 
                onClick={() => setShowEditModal(false)}
                className="absolute top-4 right-4 text-slate-500 hover:text-slate-200 text-lg transition"
              >
                ✕
              </button>
            )}
            
            <div className="flex justify-center mb-3">
              <div className="p-3 bg-cyan-950/40 rounded-2xl border border-cyan-500/30 animate-float-medium">
                <Sparkles className="w-8 h-8 text-cyan-400" />
              </div>
            </div>
            
            <h2 className="text-2xl font-bold font-orbitron tracking-widest text-white mb-2">
              {showEditModal ? 'CALIBRATE INTERFACE' : 'INITIALIZE MODULE'}
            </h2>
            <p className="text-xs text-slate-400 mb-6 uppercase tracking-wider">ASTRA BIOMETRIC PARAMETERS</p>
            
            <div className="space-y-5 text-left mb-8">
              <div>
                <label className="text-[10px] text-cyan-400 font-orbitron uppercase tracking-widest block mb-2">Period Flow Duration (Days)</label>
                <input 
                  type="number" 
                  id="init-period-days" 
                  min="2" 
                  max="10" 
                  defaultValue={periodDuration}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition font-sans text-sm"
                />
              </div>
              <div>
                <label className="text-[10px] text-cyan-400 font-orbitron uppercase tracking-widest block mb-2">Average Cycle Length (Days)</label>
                <input 
                  type="number" 
                  id="init-cycle-days" 
                  min="21" 
                  max="45" 
                  defaultValue={cycleLength}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition font-sans text-sm"
                />
              </div>
              <div>
                <label className="text-[10px] text-cyan-400 font-orbitron uppercase tracking-widest block mb-2">Last Period Start Date</label>
                <input 
                  type="date" 
                  id="init-period-date" 
                  defaultValue={lastPeriodStart}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition font-sans text-sm"
                />
              </div>
            </div>
            
            <button 
              onClick={() => {
                const p = parseInt(document.getElementById('init-period-days').value) || 5;
                const c = parseInt(document.getElementById('init-cycle-days').value) || 28;
                const d = document.getElementById('init-period-date').value || '2026-06-12';
                handleSaveConfig(p, c, d);
              }}
              className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-medium p-3.5 rounded-xl shadow-lg shadow-cyan-500/25 transition-all duration-300 tracking-widest text-xs font-orbitron"
            >
              LAUNCH TRACKER
            </button>
          </div>
        </div>
      )}

      {/* PERIOD HISTORY DIAGNOSTICS MODAL */}
      {showHistoryModal && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center z-50">
          <div className="bg-slate-900/50 border border-cyan-500/35 p-6 md:p-8 rounded-3xl shadow-[0_0_60px_rgba(6,182,212,0.15)] max-w-lg w-full text-center backdrop-blur-2xl animate-fade-in glass-rim-cyan relative">
            <button 
              onClick={() => setShowHistoryModal(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-200 text-sm transition font-orbitron font-bold"
            >
              ✕ CLOSE
            </button>
            <h2 className="text-xl font-bold font-orbitron tracking-widest text-white mb-1">CYCLE DIAGNOSTICS</h2>
            <p className="text-[9px] text-slate-500 font-orbitron uppercase tracking-widest mb-6">ASTRA Historical Patient Database</p>
            
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-slate-950/50 p-3 rounded-2xl border border-slate-900 text-left">
                <span className="text-[9px] text-slate-500 font-orbitron uppercase tracking-wider block">Average Interval</span>
                <span className="text-xl font-bold text-white font-orbitron">{cycleLength} Days</span>
              </div>
              <div className="bg-slate-950/50 p-3 rounded-2xl border border-slate-900 text-left">
                <span className="text-[9px] text-slate-500 font-orbitron uppercase tracking-wider block">Flow Duration</span>
                <span className="text-xl font-bold text-rose-400 font-orbitron">{periodDuration} Days</span>
              </div>
            </div>

            <h3 className="text-[10px] font-orbitron text-cyan-400 tracking-widest uppercase text-left mb-3">HISTORICAL CYCLES RECORD</h3>
            <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
              {cycleHistoryList.map((c, idx) => (
                <div key={idx} className="flex justify-between items-center bg-slate-950/40 p-3 rounded-xl border border-slate-900 text-xs text-left">
                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold font-orbitron block">CYCLE START: {c.startDate}</span>
                    <span className="text-[9px] text-slate-500">Duration: {c.isMissed ? 'N/A' : `${c.length} days / ${c.duration} flow` }</span>
                  </div>
                  {c.isMissed ? (
                    <span className="text-[9px] font-orbitron text-amber-500 bg-amber-950/20 px-2 py-0.5 rounded border border-amber-500/20 uppercase">
                      Missed Period
                    </span>
                  ) : (
                    <span className="text-[9px] font-orbitron text-emerald-400 bg-emerald-950/20 px-2 py-0.5 rounded border border-emerald-500/20 uppercase">
                      Healthy Cycle
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TOP NAVIGATION & BRANDING */}
      <header className="flex justify-between items-center border-b border-slate-900 pb-4 relative z-10">
        <div className="flex items-center space-x-3">
          <span className="h-2.5 w-2.5 rounded-full animate-pulse" style={{ backgroundColor: phase.hex }}></span>
          <h1 className="text-sm md:text-base font-bold font-orbitron tracking-widest text-slate-200">
            ASTRA Period Tracker <span className="font-light text-slate-500">// CLINICAL HUD</span>
          </h1>
        </div>
        
        <div className="flex items-center space-x-2 md:space-x-3 text-xs font-orbitron">
          <button 
            onClick={() => setShowHistoryModal(true)} 
            className="text-slate-400 hover:text-cyan-400 transition border border-slate-900 px-3 py-2 rounded-xl bg-slate-950/40 hover:bg-slate-900/60 flex items-center gap-1.5"
          >
            <History className="w-3.5 h-3.5" />
            <span>HISTORY</span>
          </button>
          
          <button 
            onClick={() => setShowEditModal(true)} 
            className="text-slate-400 hover:text-cyan-400 transition border border-slate-900 px-3 py-2 rounded-xl bg-slate-950/40 hover:bg-slate-900/60 flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>CALIBRATE: {cycleLength}D</span>
          </button>
        </div>
      </header>

      {/* MAIN ANTIGRAVITY GRID */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 my-auto items-center max-w-7xl w-full mx-auto relative z-10 py-6">
        
        {/* LEFT SIDE: FLOATING CYCLE RING & 3D SPLINE MODEL */}
        <section className="lg:col-span-6 flex flex-col items-center justify-center relative select-none">
          
          {/* Phase Display Header */}
          <div className="text-center mb-6 transform transition-all duration-500">
            <span 
              className={`text-xs font-orbitron uppercase tracking-widest font-bold glow-text-${phase.color}`}
              style={{ color: phase.hex }}
            >
              CYCLE DAY {activeDay} // {phase.tag}
            </span>
            <h2 className="text-2xl md:text-3xl font-light tracking-widest text-white font-orbitron uppercase mt-1">
              {phase.name}
            </h2>
          </div>

          {/* Progress Ring Area (Clickable SVG mapping) */}
          <div className="relative w-[340px] h-[340px] md:w-[380px] md:h-[380px] flex items-center justify-center rounded-full animate-float-slow">
            
            {/* SVG Segmented Outer Ring */}
            <svg 
              onClick={handleWheelClick}
              className="absolute w-full h-full transform -rotate-90 pointer-events-auto cursor-pointer z-30" 
              viewBox="0 0 100 100"
            >
              <defs>
                {segments.map((seg, idx) => (
                  <linearGradient id={`grad-${idx}`} key={idx} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={seg.color} stopOpacity="0.4" />
                    <stop offset="100%" stopColor={seg.color} stopOpacity="0.95" />
                  </linearGradient>
                ))}
              </defs>
              
              {/* Backing Ring Track */}
              <circle cx="50" cy="50" r="41" fill="transparent" stroke="#0a0f24" strokeWidth="2.8" opacity="0.6" pointerEvents="none"/>
              
              {/* Dynamic Phase Segments */}
              {segments.map((seg, idx) => (
                <circle
                  key={idx}
                  cx="50"
                  cy="50"
                  r="41"
                  fill="transparent"
                  stroke={`url(#grad-${idx})`}
                  strokeWidth="2.8"
                  strokeDasharray={seg.length + ' ' + circumference}
                  strokeDashoffset={seg.offset}
                  strokeLinecap="round"
                  pointerEvents="visibleStroke"
                  className="transition-all duration-500 hover:stroke-[3.4] cursor-pointer"
                />
              ))}
              
              {/* Pulsing Day Indicator Dot */}
              <circle
                cx={indicatorCoords.x}
                cy={indicatorCoords.y}
                r="1.8"
                fill="#ffffff"
                stroke={phase.hex}
                strokeWidth="0.8"
                className="transition-all duration-300 shadow-2xl pointer-events-none"
                style={{ filter: `drop-shadow(0 0 8px ${phase.hex})` }}
              />
            </svg>

            {/* CENTER OF RINGS: Spline Uterus Model */}
            <div className="absolute w-[94%] h-[94%] rounded-full overflow-hidden flex items-center justify-center z-10 bg-slate-950/20 backdrop-blur-sm pointer-events-auto">
              <spline-viewer 
                url="https://prod.spline.design/EmmJbWlarn2oK7hp/scene.splinecode" 
                className="absolute w-[320%] h-[320%] bg-transparent pointer-events-auto top-1/2 left-1/2"
                style={{ transform: 'translate(-50%, -50%) scale(2.2)' }}
              />
              
              {/* Soft ring overlay */}
              <div 
                className={`absolute inset-0 rounded-full border border-slate-900 pointer-events-none transition-all duration-500 glow-shadow-${phase.color}`}
              />
            </div>
          </div>
          
          {/* Timeline Selector Scrubber */}
          <div className="mt-8 flex flex-col items-center gap-3 w-72">
            <div className="flex justify-between items-center w-full text-[9px] text-slate-500 font-orbitron tracking-widest">
              <span>DAY 1</span>
              <span>CYCLE DAY SELECTOR</span>
              <span>DAY {cycleLength}</span>
            </div>
            
            <input 
              type="range" 
              min="1" 
              max={cycleLength} 
              value={activeDay}
              onChange={(e) => setActiveDay(parseInt(e.target.value))}
              className="w-full accent-cyan-400 bg-slate-900 border border-slate-800 rounded-lg h-1.5 cursor-pointer appearance-none focus:outline-none"
            />
            
            <span className="text-[8px] text-slate-600 font-orbitron text-center max-w-xs leading-normal">
              Drag scrubber to manually simulate hormone metrics and endometrial lining depth across your cycle.
            </span>
          </div>
        </section>

        {/* RIGHT SIDE: GLASSMORPHIC INFORMATION CARD */}
        <section className="lg:col-span-6 w-full max-w-xl mx-auto animate-float-medium delay-1">
          <div className={`bg-slate-900/40 border rounded-3xl backdrop-blur-xl shadow-2xl overflow-hidden transition-all duration-700 glass-rim-${phase.color}`}>
            
            {/* Card Triple Header Navigation */}
            <nav className="flex border-b border-slate-900/60 bg-slate-950/30">
              {[
                { id: 'overview', label: 'Overview', icon: Activity },
                { id: 'scan', label: 'Lining Scan', icon: Layers },
                { id: 'calendar', label: 'Log Calendar', icon: CalendarIcon }
              ].map(t => {
                const Icon = t.icon;
                const isSelected = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`flex-1 py-4 flex items-center justify-center gap-2 text-xs md:text-sm font-medium font-orbitron tracking-wider uppercase border-b-2 transition-all duration-300 ${
                      isSelected 
                        ? 'border-white text-white font-semibold' 
                        : 'border-transparent text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" style={{ color: isSelected ? phase.hex : 'currentColor' }} />
                    {t.label}
                  </button>
                );
              })}
            </nav>

            {/* Card Body Panel */}
            <div className="p-6 md:p-8 min-h-[380px] flex flex-col justify-between">
              
              {/* TAB 1: OVERVIEW PANEL */}
              {activeTab === 'overview' && (
                <div className="space-y-5 animate-fade-in">
                  <div>
                    <h3 className="text-lg md:text-xl font-light text-white font-orbitron">ENDOMETRIAL PHYSIOLOGY</h3>
                    <p className="text-xs md:text-sm text-slate-400 leading-relaxed mt-2 font-sans font-light">
                      {phase.desc}
                    </p>
                  </div>
                  
                  {/* Hormone meters */}
                  <div className="space-y-3 pt-3 border-t border-slate-900/60">
                    <h4 className="text-[10px] text-slate-500 tracking-widest font-orbitron uppercase">HORMONE SERUM METRICS</h4>
                    
                    <div className="grid grid-cols-2 gap-4">
                      {/* Estrogen */}
                      <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/40">
                        <div className="flex justify-between text-[9px] font-orbitron uppercase mb-1">
                          <span className="text-slate-400">Estrogen</span>
                          <span className="text-pink-400 font-bold">{hormoneLevels.estrogen}%</span>
                        </div>
                        <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-pink-600 to-rose-400 h-full rounded-full transition-all duration-300"
                            style={{ width: `${hormoneLevels.estrogen}%` }}
                          />
                        </div>
                      </div>
                      
                      {/* Progesterone */}
                      <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/40">
                        <div className="flex justify-between text-[9px] font-orbitron uppercase mb-1">
                          <span className="text-slate-400">Progesterone</span>
                          <span className="text-purple-400 font-bold">{hormoneLevels.progesterone}%</span>
                        </div>
                        <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-purple-600 to-indigo-400 h-full rounded-full transition-all duration-300"
                            style={{ width: `${hormoneLevels.progesterone}%` }}
                          />
                        </div>
                      </div>
                      
                      {/* LH */}
                      <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/40">
                        <div className="flex justify-between text-[9px] font-orbitron uppercase mb-1">
                          <span className="text-slate-400">LH</span>
                          <span className="text-cyan-400 font-bold">{hormoneLevels.lh}%</span>
                        </div>
                        <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-cyan-600 to-blue-400 h-full rounded-full transition-all duration-300"
                            style={{ width: `${hormoneLevels.lh}%` }}
                          />
                        </div>
                      </div>

                      {/* FSH */}
                      <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/40">
                        <div className="flex justify-between text-[9px] font-orbitron uppercase mb-1">
                          <span className="text-slate-400">FSH</span>
                          <span className="text-teal-400 font-bold">{hormoneLevels.fsh}%</span>
                        </div>
                        <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-teal-600 to-emerald-400 h-full rounded-full transition-all duration-300"
                            style={{ width: `${hormoneLevels.fsh}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Physiological Info */}
                  <div className="bg-slate-950/40 border border-slate-800/40 p-3 rounded-2xl flex items-start gap-2.5 text-[11px] text-slate-400 font-light leading-relaxed">
                    <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-300 font-orbitron block text-[9px] tracking-widest mb-0.5">DIAGNOSTIC SUMMARY</span>
                      {activeDay <= periodDuration ? (
                        <span>Endometrial shedding active. Target high hydration, core temperature management, and moderate rest.</span>
                      ) : activeDay < ovDay - 1 ? (
                        <span>Regenerating stratum functionale. Estrogen levels rising. Metabolic baseline facilitates higher energy and cognitive focus.</span>
                      ) : activeDay <= ovDay + 1 ? (
                        <span>Luteinizing Hormone peak. High fertile window initialized. Cervical mucus elasticity reaches max values.</span>
                      ) : (
                        <span>Secretory luteal phase. Progesterone dominant. Endometrium prepared for implantation. Focus on recovery and nutrition.</span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: LINING SCAN PANEL */}
              {activeTab === 'scan' && (
                <div className="space-y-4 animate-fade-in w-full">
                  <div className="flex justify-between items-center">
                    <h3 className="text-sm font-semibold text-white tracking-widest font-orbitron uppercase">STRATUM ENDOMETRIUM SCANNER</h3>
                    <span className="text-[9px] px-2 py-0.5 rounded border border-cyan-500/20 text-cyan-400 font-orbitron bg-cyan-950/20 animate-pulse">
                      ONLINE
                    </span>
                  </div>
                  
                  <LiningScanCanvas activeDay={activeDay} cycleLength={cycleLength} periodDuration={periodDuration} />
                  
                  <div className="grid grid-cols-2 gap-3 text-[10px] text-slate-400 font-light leading-relaxed">
                    <div className="bg-slate-950/30 p-2.5 rounded-xl border border-slate-900">
                      <span className="font-semibold text-slate-300 font-orbitron block text-[8px] tracking-widest mb-0.5">STRATUM BASALE</span>
                      <span>Stable bottom layer serving as the regenerative stem-cell foundation.</span>
                    </div>
                    <div className="bg-slate-950/30 p-2.5 rounded-xl border border-slate-900">
                      <span className="font-semibold text-slate-300 font-orbitron block text-[8px] tracking-widest mb-0.5">STRATUM FUNCTIONALE</span>
                      <span>The dynamic hormone-responsive layer that thickens and coils spiral arteries.</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: CALENDAR LOG PANEL */}
              {activeTab === 'calendar' && (
                <div className="space-y-4 animate-fade-in flex flex-col justify-between h-full">
                  
                  {/* Calendar controls & missed period log option */}
                  <div className="flex justify-between items-center mb-1">
                    <div className="flex items-center space-x-2">
                      <button 
                        onClick={handlePrevMonth}
                        className="p-1 rounded-lg border border-slate-900 bg-slate-950/40 hover:bg-slate-900 transition text-slate-400"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-semibold text-white tracking-widest font-orbitron w-28 text-center">
                        {monthNames[currentMonth]} {currentYear}
                      </span>
                      <button 
                        onClick={handleNextMonth}
                        className="p-1 rounded-lg border border-slate-900 bg-slate-950/40 hover:bg-slate-900 transition text-slate-400"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    
                    {/* Log Missed Period Option */}
                    <button
                      onClick={() => {
                        setMissedPeriods(prev => {
                          const updated = { ...prev, [currentMonthKey]: !prev[currentMonthKey] };
                          localStorage.setItem('astraMissedPeriods', JSON.stringify(updated));
                          return updated;
                        });
                        setActiveLogDay(null);
                      }}
                      className={`px-2.5 py-1 rounded-xl border text-[8px] font-orbitron tracking-widest transition-all ${
                        isCurrentMonthMissed
                          ? 'bg-amber-950/40 text-amber-400 border-amber-500 shadow-md shadow-amber-500/10'
                          : 'bg-slate-950/40 text-slate-500 border-slate-900 hover:border-slate-800'
                      }`}
                    >
                      {isCurrentMonthMissed ? '⚠️ MISSED PERIOD ACTIVE' : 'LOG MISSED PERIOD'}
                    </button>
                  </div>

                  {isCurrentMonthMissed && (
                    <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-2 flex items-center gap-2 text-[10px] text-amber-400">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Missed period flagged for this cycle. Predicted bleeding ranges suppressed.</span>
                    </div>
                  )}

                  {/* Calendar Grid Matrix */}
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-orbitron">
                    {/* Headers */}
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((h, i) => (
                      <div key={i} className="text-slate-600 font-bold py-1">{h}</div>
                    ))}
                    
                    {/* Calendar cells */}
                    {calendarDays.map((c, i) => {
                      if (c.dummy) {
                        return <div key={i} className="p-1"></div>;
                      }
                      
                      const dateLog = logs[c.dateString] || {};
                      const hasBleedingLog = dateLog.bleeding;
                      
                      // Highlight rule: Logged bleeding, or predicted menstruation (only if NOT missed)
                      const isPeriodDay = hasBleedingLog || (c.phase === 'menstrual' && !c.isMonthMissed);
                      const isFertileDay = c.phase === 'ovulatory';
                      
                      // Decide styling
                      let cellClass = "bg-slate-950/50 hover:bg-slate-900 border border-slate-900 text-slate-400";
                      
                      if (c.isToday) {
                        cellClass = "bg-cyan-950/20 border-2 border-cyan-400 text-white font-bold";
                      }
                      
                      if (isPeriodDay) {
                        // Mark period days with red/rose glowing styles
                        cellClass = hasBleedingLog 
                          ? "bg-rose-950/30 border border-rose-500/80 text-rose-300 font-bold shadow-[0_0_12px_rgba(244,63,94,0.3)]"
                          : "bg-rose-950/10 border border-rose-900/40 text-rose-400/80 border-dashed";
                      } else if (isFertileDay) {
                        cellClass = c.cycleDay === ovDay
                          ? "bg-cyan-950/20 border border-cyan-500/80 text-cyan-300 font-bold shadow-[0_0_12px_rgba(6,182,212,0.15)]"
                          : "bg-slate-950/20 border border-cyan-950/40 text-cyan-400/60 border-dashed";
                      }
                      
                      return (
                        <div 
                          key={i} 
                          onClick={() => {
                            setActiveLogDay(c.dateString);
                            // Also sync active day with calendar cell's cycle day
                            if (c.cycleDay) {
                              setActiveDay(c.cycleDay);
                            }
                          }}
                          className={`p-2 rounded-xl cursor-pointer transition-all duration-300 relative ${cellClass} flex flex-col items-center justify-center`}
                        >
                          <span>{c.dayNumber}</span>
                          
                          {/* Small visual logs feedback */}
                          <div className="flex gap-0.5 mt-0.5 h-1">
                            {hasBleedingLog && <div className="w-1 h-1 rounded-full bg-rose-500" />}
                            {dateLog.cramps && <div className="w-1 h-1 rounded-full bg-amber-500" />}
                            {dateLog.bloating && <div className="w-1 h-1 rounded-full bg-teal-500" />}
                          </div>
                          
                          {/* Ovulation star indicator */}
                          {c.cycleDay === ovDay && !isCurrentMonthMissed && (
                            <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse shadow-md shadow-cyan-400" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* ACTIVE LOGGER DETAILS AND SELECTION OPTIONS */}
                  <div className="mt-4 pt-3 border-t border-slate-900/60">
                    {activeLogDay ? (
                      <div className="bg-slate-950/40 border border-slate-800/40 rounded-2xl p-3 flex flex-col gap-3 text-[11px] animate-fade-in text-left">
                        <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                          <div>
                            <span className="font-semibold text-slate-300 font-orbitron block text-[9px] tracking-widest">
                              LOG ENTRY DETAILS // {activeLogDay}
                            </span>
                            <span className="text-[9px] text-slate-500 uppercase">Estimated Cycle Day: <span className="text-cyan-400 font-bold font-orbitron">{activeDay}</span></span>
                          </div>
                          
                          {/* Option to choose/set start cycle */}
                          <button
                            onClick={() => {
                              handleSaveConfig(periodDuration, cycleLength, activeLogDay);
                            }}
                            className="bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 px-2 py-1 rounded-lg text-[8px] font-orbitron hover:bg-cyan-900/50 transition"
                          >
                            ⭐ START PERIOD ON THIS DAY
                          </button>
                        </div>

                        {/* Symptom selection grid */}
                        <div className="flex flex-wrap gap-2 items-center">
                          {/* Option to choose period days manually */}
                          <button
                            onClick={() => toggleBleeding(activeLogDay)}
                            className={`px-2.5 py-1.5 rounded-xl border font-orbitron flex items-center gap-1.5 transition-all text-[9px] ${
                              logs[activeLogDay]?.bleeding 
                                ? 'bg-rose-950/40 text-rose-400 border-rose-500 shadow-md shadow-rose-500/20' 
                                : 'bg-slate-950/20 text-slate-500 border-slate-900 hover:border-slate-800'
                            }`}
                          >
                            <Droplet className="w-3 h-3" />
                            🩸 PERIOD DAY
                          </button>
                          
                          <button
                            onClick={() => toggleSymptom(activeLogDay, 'cramps')}
                            className={`px-2.5 py-1.5 rounded-xl border font-orbitron flex items-center gap-1.5 transition-all text-[9px] ${
                              logs[activeLogDay]?.cramps 
                                ? 'bg-amber-950/40 text-amber-400 border-amber-500 shadow-md' 
                                : 'bg-slate-950/20 text-slate-500 border-slate-900 hover:border-slate-800'
                            }`}
                          >
                            <Heart className="w-3 h-3" />
                            CRAMPS
                          </button>

                          <button
                            onClick={() => toggleSymptom(activeLogDay, 'bloating')}
                            className={`px-2.5 py-1.5 rounded-xl border font-orbitron flex items-center gap-1.5 transition-all text-[9px] ${
                              logs[activeLogDay]?.bloating 
                                ? 'bg-teal-950/40 text-teal-400 border-teal-500 shadow-md' 
                                : 'bg-slate-950/20 text-slate-500 border-slate-900 hover:border-slate-800'
                            }`}
                          >
                            <Smile className="w-3 h-3" />
                            BLOATING
                          </button>
                          
                          <button
                            onClick={() => {
                              const curr = logs[activeLogDay]?.energy || 'medium';
                              const next = curr === 'low' ? 'medium' : curr === 'medium' ? 'high' : 'low';
                              setEnergyLevel(activeLogDay, next);
                            }}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-900 bg-slate-950/20 text-slate-400 hover:border-slate-800 font-orbitron text-[9px] flex items-center gap-1 transition"
                          >
                            <Zap className="w-3 h-3 text-yellow-400" />
                            ENERGY: {logs[activeLogDay]?.energy?.toUpperCase() || 'MEDIUM'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center text-[9px] text-slate-500 font-orbitron py-2 tracking-wider">
                        SELECT A CALENDAR CELL DAY TO SPECIFY PERIOD FLOW AND LOG BIO-METRICS
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          </div>
        </section>
      </main>

      {/* FOOTER INFO STRUCTURE */}
      <footer className="text-center text-[8px] md:text-[9px] text-slate-600 tracking-widest font-orbitron uppercase border-t border-slate-900 pt-4 mt-6 flex justify-between items-center relative z-10">
        <span>BIOMETRIC DATA MATRIX V1.12.98</span>
        <span>ASTRA TRACKING SYSTEMS INC.</span>
      </footer>
    </div>
  );
}

export default App;
