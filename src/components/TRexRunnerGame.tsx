import React, { useEffect, useRef, useState } from "react";
import { 
  Play, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  Gamepad2, 
  Trophy, 
  Zap, 
  Sparkles,
  Sliders,
  Award
} from "lucide-react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
}

interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  type: "cactus_small" | "cactus_large" | "drone";
  passed: boolean;
  angle?: number; // For drone hovering oscillation
}

export const TRexRunnerGame: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Game States
  const [gameState, setGameState] = useState<"menu" | "playing" | "gameover">("menu");
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem("trex_high_score") || "0", 10);
    } catch {
      return 0;
    }
  });
  
  // Settings & Toggles
  const [difficulty, setDifficulty] = useState<"normal" | "turbo" | "hyper">("normal");
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [fps, setFps] = useState<number>(60);

  // References for the game loop to avoid React re-render lagging
  const stateRef = useRef({
    gameState,
    difficulty,
    score,
    highScore,
    soundEnabled,
    isMuted
  });

  // Keep stateRef in sync
  useEffect(() => {
    stateRef.current = {
      gameState,
      difficulty,
      score,
      highScore,
      soundEnabled,
      isMuted
    };
  }, [gameState, difficulty, score, highScore, soundEnabled, isMuted]);

  // Audio synthesis helper using Web Audio API
  const playSound = (type: "jump" | "crash" | "milestone") => {
    if (!stateRef.current.soundEnabled || stateRef.current.isMuted) return;
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === "jump") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else if (type === "crash") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(300, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(40, ctx.currentTime + 0.4);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
      } else if (type === "milestone") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08); // E5
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      }
    } catch (e) {
      console.warn("Audio synthesis context issue:", e);
    }
  };

  // Trigger sound when score passes 100, 200, 300, etc.
  useEffect(() => {
    if (score > 0 && score % 100 === 0) {
      playSound("milestone");
    }
  }, [score]);

  // Handle Game Controls
  const triggerJump = () => {
    const loop = gameLoopRef.current;
    if (!loop) return;
    
    if (stateRef.current.gameState === "menu") {
      startGame();
    } else if (stateRef.current.gameState === "gameover") {
      resetGame();
    } else if (stateRef.current.gameState === "playing") {
      if (!loop.player.isJumping) {
        loop.player.vy = loop.physics.jumpForce;
        loop.player.isJumping = true;
        playSound("jump");
      }
    }
  };

  const triggerDuck = (ducking: boolean) => {
    const loop = gameLoopRef.current;
    if (loop && stateRef.current.gameState === "playing") {
      loop.player.isDucking = ducking;
    }
  };

  // Keyboard controls listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["Space", "ArrowUp"].includes(e.code)) {
        e.preventDefault();
        triggerJump();
      } else if (e.code === "ArrowDown") {
        e.preventDefault();
        triggerDuck(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "ArrowDown") {
        e.preventDefault();
        triggerDuck(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Internal persistent game engine loop variables
  const gameLoopRef = useRef<{
    player: {
      y: number;
      vy: number;
      width: number;
      height: number;
      duckHeight: number;
      isJumping: boolean;
      isDucking: boolean;
      animFrame: number;
    };
    physics: {
      gravity: number;
      jumpForce: number;
      groundY: number;
    };
    obstacles: Obstacle[];
    particles: Particle[];
    stars: { x: number; y: number; speed: number; radius: number }[];
    speed: number;
    distance: number;
    obstacleTimer: number;
    obstacleInterval: number;
  } | null>(null);

  // Start & Setup Game Data
  const startGame = () => {
    setGameState("playing");
    setScore(0);
    
    const loop = gameLoopRef.current;
    if (!loop) return;

    loop.player.y = loop.physics.groundY;
    loop.player.vy = 0;
    loop.player.isJumping = false;
    loop.player.isDucking = false;
    loop.obstacles = [];
    loop.particles = [];
    loop.distance = 0;
    loop.obstacleTimer = 0;

    // Set speed based on difficulty choice
    if (difficulty === "turbo") {
      loop.speed = 6.2;
      loop.obstacleInterval = 75;
    } else if (difficulty === "hyper") {
      loop.speed = 8.5;
      loop.obstacleInterval = 60;
    } else {
      loop.speed = 4.8;
      loop.obstacleInterval = 90;
    }
  };

  const resetGame = () => {
    startGame();
  };

  const selectDifficulty = (diff: "normal" | "turbo" | "hyper") => {
    setDifficulty(diff);
    if (gameState !== "playing") {
      const loop = gameLoopRef.current;
      if (loop) {
        if (diff === "turbo") {
          loop.speed = 6.2;
          loop.obstacleInterval = 75;
        } else if (diff === "hyper") {
          loop.speed = 8.5;
          loop.obstacleInterval = 60;
        } else {
          loop.speed = 4.8;
          loop.obstacleInterval = 90;
        }
      }
    }
  };

  // Main canvas drawing and update engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;

    // Responsive Canvas Resize Observer
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: entryWidth, height: entryHeight } = entry.contentRect;
        width = entryWidth;
        height = entryHeight;
        canvas.width = entryWidth * window.devicePixelRatio;
        canvas.height = entryHeight * window.devicePixelRatio;
        canvas.style.width = `${entryWidth}px`;
        canvas.style.height = `${entryHeight}px`;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        
        // Update Ground Y position coordinates dynamically
        if (gameLoopRef.current) {
          gameLoopRef.current.physics.groundY = height - 35;
          if (stateRef.current.gameState === "menu") {
            gameLoopRef.current.player.y = gameLoopRef.current.physics.groundY;
          }
        }
      }
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    // Initialize Game Engine State Ref
    const groundY = 165; // Initial fallback
    gameLoopRef.current = {
      player: {
        y: groundY,
        vy: 0,
        width: 32,
        height: 42,
        duckHeight: 26,
        isJumping: false,
        isDucking: false,
        animFrame: 0
      },
      physics: {
        gravity: 0.65,
        jumpForce: -11.5,
        groundY: groundY
      },
      obstacles: [],
      particles: [],
      stars: Array.from({ length: 18 }).map(() => ({
        x: Math.random() * 800,
        y: Math.random() * 100,
        speed: 0.2 + Math.random() * 0.4,
        radius: 0.5 + Math.random() * 1.5
      })),
      speed: 4.8,
      distance: 0,
      obstacleTimer: 0,
      obstacleInterval: 95
    };

    let lastTime = performance.now();
    let frameCount = 0;

    // Game Core Render Function
    const render = () => {
      const loop = gameLoopRef.current;
      if (!loop) return;

      // Measure FPS and Frame timings
      const now = performance.now();
      frameCount++;
      if (now - lastTime >= 1000) {
        setFps(frameCount);
        frameCount = 0;
        lastTime = now;
      }

      ctx.clearRect(0, 0, width, height);

      // 1. BACKDROP: Deep Cyber Space Space background
      ctx.fillStyle = "rgba(10, 15, 26, 0.98)";
      ctx.fillRect(0, 0, width, height);

      // Parallax Stars / Clouds
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      loop.stars.forEach(star => {
        if (stateRef.current.gameState === "playing") {
          star.x -= star.speed * (loop.speed * 0.2);
          if (star.x < -10) star.x = width + 10;
        }
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      });

      // Digital Grid lines in far background (Parallax)
      ctx.strokeStyle = "rgba(99, 102, 241, 0.04)";
      ctx.lineWidth = 1;
      const verticalGridSpacing = 40;
      for (let x = 0; x < width; x += verticalGridSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      // Parallax cyber cityscape hills/mountains line
      ctx.fillStyle = "rgba(22, 17, 45, 0.4)";
      ctx.beginPath();
      ctx.moveTo(0, loop.physics.groundY);
      ctx.lineTo(0, loop.physics.groundY - 50);
      ctx.quadraticCurveTo(width * 0.2, loop.physics.groundY - 70, width * 0.35, loop.physics.groundY - 30);
      ctx.quadraticCurveTo(width * 0.55, loop.physics.groundY - 85, width * 0.7, loop.physics.groundY - 45);
      ctx.quadraticCurveTo(width * 0.85, loop.physics.groundY - 60, width, loop.physics.groundY - 30);
      ctx.lineTo(width, loop.physics.groundY);
      ctx.fill();

      // 2. GROUND: Glowing Neon Grid Ground Plane
      ctx.strokeStyle = "rgba(139, 92, 246, 0.35)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, loop.physics.groundY);
      ctx.lineTo(width, loop.physics.groundY);
      ctx.stroke();

      // Neon ground perspective horizontal accents
      ctx.strokeStyle = "rgba(139, 92, 246, 0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, loop.physics.groundY + 10);
      ctx.lineTo(width, loop.physics.groundY + 10);
      ctx.moveTo(0, loop.physics.groundY + 22);
      ctx.lineTo(width, loop.physics.groundY + 22);
      ctx.stroke();

      // Moving ground ticks (gives sensation of forward motion)
      ctx.strokeStyle = "rgba(139, 92, 246, 0.4)";
      ctx.lineWidth = 1.5;
      const groundTicksSpacing = 60;
      const scrollOffset = (loop.distance) % groundTicksSpacing;
      for (let x = -scrollOffset; x < width; x += groundTicksSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, loop.physics.groundY);
        ctx.lineTo(x - 12, loop.physics.groundY + 18);
        ctx.stroke();
      }

      // 3. GAMEPLAY LOGIC AND COLLISION (Only when playing)
      if (stateRef.current.gameState === "playing") {
        // Increase distance/score
        loop.distance += loop.speed * 0.1;
        const currentScore = Math.floor(loop.distance);
        setScore(currentScore);

        // Gradually accelerate speed to increase difficulty
        loop.speed += 0.0008;

        // Player Jump Physics
        loop.player.vy += loop.physics.gravity;
        loop.player.y += loop.player.vy;

        if (loop.player.y >= loop.physics.groundY) {
          loop.player.y = loop.physics.groundY;
          loop.player.vy = 0;
          loop.player.isJumping = false;
        }

        // Animate legs when running
        loop.player.animFrame += 0.15;

        // Obstacles spawner
        loop.obstacleTimer++;
        if (loop.obstacleTimer >= loop.obstacleInterval) {
          loop.obstacleTimer = 0;
          // Randomize spacing slightly
          loop.obstacleInterval = Math.floor(
            (loop.difficulty === "hyper" ? 45 : loop.difficulty === "turbo" ? 60 : 75) + 
            Math.random() * 50
          );

          // Type picker: cacti or drones (air drones appear only at medium/hyper levels or after score 150)
          const isDroneAllowed = loop.difficulty !== "normal" || currentScore > 150;
          const obstacleType = (isDroneAllowed && Math.random() > 0.65) ? "drone" : (Math.random() > 0.5 ? "cactus_large" : "cactus_small");
          
          let obsHeight = 32;
          let obsWidth = 16;
          let obsY = loop.physics.groundY;

          if (obstacleType === "cactus_small") {
            obsWidth = 14;
            obsHeight = 26;
            obsY = loop.physics.groundY - obsHeight;
          } else if (obstacleType === "cactus_large") {
            obsWidth = 24;
            obsHeight = 38;
            obsY = loop.physics.groundY - obsHeight;
          } else if (obstacleType === "drone") {
            obsWidth = 20;
            obsHeight = 16;
            // Drones hover in the air: can be ducks or high jumps
            obsY = loop.physics.groundY - obsHeight - (Math.random() > 0.5 ? 42 : 12);
          }

          loop.obstacles.push({
            x: width + 20,
            y: obsY,
            width: obsWidth,
            height: obsHeight,
            type: obstacleType,
            passed: false,
            angle: 0
          });
        }

        // Process Obstacles
        for (let i = loop.obstacles.length - 1; i >= 0; i--) {
          const obs = loop.obstacles[i];
          obs.x -= loop.speed;

          if (obs.type === "drone" && obs.angle !== undefined) {
            obs.angle += 0.15;
            // hover oscillation offset
            obs.y += Math.sin(obs.angle) * 0.4;
          }

          // Delete offscreen obstacles
          if (obs.x + obs.width < -30) {
            loop.obstacles.splice(i, 1);
            continue;
          }

          // AABB Collision Detection
          const px = 40; // Fixed player screen X coordinate offset
          const py = loop.player.y;
          const pWidth = loop.player.width;
          const pHeight = loop.player.isDucking ? loop.player.duckHeight : loop.player.height;
          
          // Adjusted player coordinates for bounding box checking
          const playerLeft = px + 4;
          const playerRight = px + pWidth - 4;
          const playerTop = py - pHeight + 4;
          const playerBottom = py;

          const obstacleLeft = obs.x + 2;
          const obstacleRight = obs.x + obs.width - 2;
          const obstacleTop = obs.y + 2;
          const obstacleBottom = obs.y + obs.height;

          const hasCollided = (
            playerRight > obstacleLeft &&
            playerLeft < obstacleRight &&
            playerBottom > obstacleTop &&
            playerTop < obstacleBottom
          );

          if (hasCollided) {
            // CRASH SYSTEM TRIGGER
            setGameState("gameover");
            playSound("crash");

            // Update High Score local storage
            if (currentScore > stateRef.current.highScore) {
              setHighScore(currentScore);
              try {
                localStorage.setItem("trex_high_score", currentScore.toString());
              } catch (e) {
                console.error("Local storage permission blocked:", e);
              }
            }

            // Create pixel explosion fragments!
            const colors = obs.type === "drone" ? ["#22d3ee", "#e11d48", "#ffffff"] : ["#10b981", "#34d399", "#a7f3d0"];
            for (let p = 0; p < 24; p++) {
              loop.particles.push({
                x: obs.x + obs.width / 2,
                y: obs.y + obs.height / 2,
                vx: -2 + Math.random() * 6 + (loop.speed * -0.4),
                vy: -6 + Math.random() * 8,
                radius: 1.5 + Math.random() * 3,
                color: colors[Math.floor(Math.random() * colors.length)],
                alpha: 1.0,
                life: 30 + Math.random() * 30
              });
            }

            // Also dino particle accents
            for (let p = 0; p < 16; p++) {
              loop.particles.push({
                x: px + pWidth / 2,
                y: py - pHeight / 2,
                vx: -3 + Math.random() * 6,
                vy: -5 + Math.random() * 7,
                radius: 2 + Math.random() * 2,
                color: "#c084fc", // Violet dino color way
                alpha: 1.0,
                life: 40 + Math.random() * 20
              });
            }
          }
        }
      }

      // Draw Obstacles
      loop.obstacles.forEach(obs => {
        if (obs.type === "cactus_small" || obs.type === "cactus_large") {
          // Glow green vector style cactus
          ctx.shadowBlur = 10;
          ctx.shadowColor = "rgba(16, 185, 129, 0.6)";
          ctx.fillStyle = "#10b981";
          ctx.strokeStyle = "#a7f3d0";
          ctx.lineWidth = 1.5;

          // Main body stem
          ctx.beginPath();
          ctx.roundRect(obs.x + obs.width * 0.3, obs.y, obs.width * 0.4, obs.height, 4);
          ctx.fill();
          ctx.stroke();

          // Left arms
          ctx.beginPath();
          ctx.moveTo(obs.x + obs.width * 0.3, obs.y + obs.height * 0.45);
          ctx.lineTo(obs.x + 1, obs.y + obs.height * 0.45);
          ctx.lineTo(obs.x + 1, obs.y + obs.height * 0.15);
          ctx.lineTo(obs.x + obs.width * 0.25, obs.y + obs.height * 0.15);
          ctx.stroke();

          // Right arms
          ctx.beginPath();
          ctx.moveTo(obs.x + obs.width * 0.7, obs.y + obs.height * 0.35);
          ctx.lineTo(obs.x + obs.width - 1, obs.y + obs.height * 0.35);
          ctx.lineTo(obs.x + obs.width - 1, obs.y + obs.height * 0.1);
          ctx.lineTo(obs.x + obs.width * 0.75, obs.y + obs.height * 0.1);
          ctx.stroke();

          // Disable shadows
          ctx.shadowBlur = 0;
        } else if (obs.type === "drone") {
          // Floating flying cyber scout drone
          ctx.shadowBlur = 12;
          ctx.shadowColor = "rgba(6, 182, 212, 0.8)";
          ctx.fillStyle = "#06b6d4";
          
          // Outer shell ring
          ctx.beginPath();
          ctx.arc(obs.x + obs.width / 2, obs.y + obs.height / 2, obs.width * 0.45, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(6, 182, 212, 0.5)";
          ctx.lineWidth = 2;
          ctx.stroke();

          // Core Sphere
          ctx.beginPath();
          ctx.arc(obs.x + obs.width / 2, obs.y + obs.height / 2, obs.width * 0.25, 0, Math.PI * 2);
          ctx.fill();

          // Red danger laser eye dots
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(obs.x + obs.width / 2 - 2, obs.y + obs.height / 2, 2, 0, Math.PI * 2);
          ctx.fill();

          // Cyber metallic wings or rotors on top and sides
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(obs.x, obs.y + obs.height / 2);
          ctx.lineTo(obs.x - 4, obs.y + obs.height / 2 - 2);
          ctx.moveTo(obs.x + obs.width, obs.y + obs.height / 2);
          ctx.lineTo(obs.x + obs.width + 4, obs.y + obs.height / 2 - 2);
          ctx.stroke();

          ctx.shadowBlur = 0;
        }
      });

      // 4. DRAW PLAYER (T-Rex Cyber Dino)
      const px = 40;
      const py = loop.player.y;
      const pW = loop.player.width;
      const pH = loop.player.isDucking ? loop.player.duckHeight : loop.player.height;
      const runningLegToggle = Math.floor(loop.player.animFrame) % 2 === 0;

      // Glow shader for Cyber Dino
      ctx.shadowBlur = 14;
      ctx.shadowColor = "rgba(168, 85, 247, 0.75)"; // Premium violet neon glow
      ctx.fillStyle = "#c084fc"; // Outer skin
      ctx.strokeStyle = "#f3e8ff"; // Highlight vector borders
      ctx.lineWidth = 1.8;

      if (!loop.player.isDucking) {
        // --- Normal Standing Dino Path ---
        // Tail
        ctx.beginPath();
        ctx.moveTo(px, py - 18);
        ctx.quadraticCurveTo(px - 14, py - 26, px - 18, py - 14);
        ctx.quadraticCurveTo(px - 8, py - 10, px, py - 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Main Body / Torso
        ctx.beginPath();
        ctx.moveTo(px + 4, py - 12);
        ctx.lineTo(px + 18, py - 12);
        ctx.lineTo(px + 14, py - 30);
        ctx.lineTo(px + 2, py - 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cybernetic Neck & Large T-Rex Head
        ctx.beginPath();
        ctx.moveTo(px + 10, py - 30);
        ctx.lineTo(px + 24, py - 42); // Top nose
        ctx.lineTo(px + 34, py - 42);
        ctx.lineTo(px + 34, py - 34); // Jaw tip
        ctx.lineTo(px + 22, py - 30); // Mouth inner
        ctx.lineTo(px + 26, py - 26); // Lower jaw base
        ctx.lineTo(px + 14, py - 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cyber optical eye tracker visors (Cyan)
        ctx.fillStyle = "#06b6d4";
        ctx.beginPath();
        ctx.fillRect(px + 24, py - 40, 6, 2.5);
        
        // Cyber Tiny robotic arm/claw
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px + 18, py - 22);
        ctx.lineTo(px + 24, py - 22);
        ctx.lineTo(px + 24, py - 19);
        ctx.stroke();

        // Leg Animations (alternative steps)
        ctx.strokeStyle = "#c084fc";
        ctx.lineWidth = 3;

        if (loop.player.isJumping) {
          // Leg 1 tucked
          ctx.beginPath();
          ctx.moveTo(px + 6, py - 12);
          ctx.lineTo(px + 5, py - 4);
          ctx.stroke();
          // Leg 2 stretched down
          ctx.beginPath();
          ctx.moveTo(px + 14, py - 12);
          ctx.lineTo(px + 16, py - 2);
          ctx.stroke();
        } else {
          // Leg 1 step
          ctx.beginPath();
          ctx.moveTo(px + 6, py - 12);
          ctx.lineTo(runningLegToggle ? px + 2 : px + 10, py);
          ctx.stroke();
          // Leg 2 step
          ctx.beginPath();
          ctx.moveTo(px + 14, py - 12);
          ctx.lineTo(runningLegToggle ? px + 16 : px + 10, py);
          ctx.stroke();
        }
      } else {
        // --- Ducking Cyber Dino Path (Squished for low tunnels) ---
        ctx.fillStyle = "#c084fc";
        // Squished tail-body combo
        ctx.beginPath();
        ctx.moveTo(px - 14, py - 12);
        ctx.quadraticCurveTo(px - 2, py - 24, px + 15, py - 18);
        ctx.lineTo(px + 32, py - 22); // head extended forward
        ctx.lineTo(px + 32, py - 14); // Extended jaw base
        ctx.lineTo(px + 15, py - 8);
        ctx.lineTo(px - 4, py - 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cyan visor on ducking head
        ctx.fillStyle = "#06b6d4";
        ctx.beginPath();
        ctx.fillRect(px + 24, py - 20, 6, 2.5);

        // Low running legs
        ctx.strokeStyle = "#c084fc";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px + 2, py - 8);
        ctx.lineTo(runningLegToggle ? px : px + 6, py);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(px + 14, py - 8);
        ctx.lineTo(runningLegToggle ? px + 16 : px + 12, py);
        ctx.stroke();
      }

      // Disable shadow map glow
      ctx.shadowBlur = 0;

      // 5. UPDATE AND DRAW PARTICLES
      for (let i = loop.particles.length - 1; i >= 0; i--) {
        const p = loop.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15; // minimal gravity gravity
        p.vx *= 0.98; // speed drag friction
        p.life--;
        p.alpha = Math.max(0, p.life / 50);

        if (p.life <= 0) {
          loop.particles.splice(i, 1);
          continue;
        }

        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0; // Reset alpha

      // 6. OVERLAYS (MENU, GAMEOVER, INSTRUCTIONS)
      if (stateRef.current.gameState === "menu") {
        // Draw centered Cyber Start screen
        ctx.fillStyle = "rgba(10, 15, 26, 0.75)";
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        
        ctx.fillStyle = "#c084fc";
        ctx.shadowBlur = 10;
        ctx.shadowColor = "#a855f7";
        ctx.font = "900 18px 'Space Grotesk', sans-serif";
        ctx.fillText("CYBER T-REX RUNNER", width / 2, height / 2 - 25);
        ctx.shadowBlur = 0;

        ctx.fillStyle = "#94a3b8";
        ctx.font = "500 11px 'Inter', sans-serif";
        ctx.fillText("TAP SCREEN OR PRESS SPACE TO START MISSION", width / 2, height / 2 + 10);
        
        ctx.fillStyle = "rgba(139, 92, 246, 0.15)";
        ctx.strokeStyle = "rgba(139, 92, 246, 0.3)";
        ctx.beginPath();
        ctx.roundRect(width / 2 - 95, height / 2 + 25, 190, 24, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#c084fc";
        ctx.font = "bold 9px 'JetBrains Mono', monospace";
        ctx.fillText("SPACE: JUMP  |  ARROW DOWN: DUCK", width / 2, height / 2 + 40);
      } else if (stateRef.current.gameState === "gameover") {
        // Draw centered Game Over overlay
        ctx.fillStyle = "rgba(15, 10, 20, 0.82)";
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = "#ef4444";
        ctx.shadowBlur = 12;
        ctx.shadowColor = "#ef4444";
        ctx.font = "900 20px 'Space Grotesk', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("NEURAL SYNAPSE CRASHED", width / 2, height / 2 - 30);
        ctx.shadowBlur = 0;

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px 'JetBrains Mono', monospace";
        ctx.fillText(`SCORE: ${Math.floor(loop.distance)}`, width / 2, height / 2);

        ctx.fillStyle = "#a855f7";
        ctx.fillText(`RECORD HIGH: ${stateRef.current.highScore}`, width / 2, height / 2 + 18);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "500 11px 'Inter', sans-serif";
        ctx.fillText("CLICK HERE OR PRESS SPACE TO REBOOT", width / 2, height / 2 + 45);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, [difficulty]);

  return (
    <div className="bg-slate-950 border border-slate-900 rounded-2xl overflow-hidden p-6 relative shadow-2xl">
      {/* Top Banner / HUD */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-4">
        {/* FPS & Audio controller indicator */}
        <div className="flex items-center gap-2 bg-slate-900/80 border border-slate-800/80 px-2.5 py-1 rounded-lg text-[9px] font-mono text-slate-400">
          <span className="w-1.5 h-1.5 bg-cyan-500 rounded-full animate-ping" />
          <span>CYBER CORE: {fps} FPS</span>
        </div>
        
        {/* Sound toggle button */}
        <button
          onClick={() => setIsMuted(prev => !prev)}
          className={`p-1.5 rounded-lg border cursor-pointer transition-all ${
            isMuted 
              ? "bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300" 
              : "bg-slate-900/80 border-slate-800 text-violet-400 hover:bg-slate-800 hover:text-violet-300"
          }`}
          title={isMuted ? "Unmute Retro Synthesizer Sounds" : "Mute Retro Synthesizer Sounds"}
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-center relative z-10">
        
        {/* Game Area Wrapper (Left - 7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-violet-500/10 border border-violet-500/30 rounded-lg">
              <Gamepad2 className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-100 tracking-wider uppercase">Neural Cyber T-Rex Runner</h4>
              <p className="text-[10px] text-slate-500 font-sans">Dodge high-voltage cyber-spikes and floating drones in this retro physics game loop.</p>
            </div>
          </div>

          <div 
            ref={containerRef}
            onClick={triggerJump}
            className="w-full relative bg-slate-950 border border-slate-900 rounded-xl overflow-hidden shadow-inner cursor-pointer select-none group"
            style={{ height: "230px" }}
          >
            <canvas 
              ref={canvasRef}
              className="w-full h-full block"
            />
            
            {/* Screen Taps Instruction indicator for desktop/mobile */}
            {gameState === "playing" && (
              <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 bg-slate-900/90 border border-slate-800/80 text-[8px] text-slate-400 font-mono py-1 px-3 rounded-full pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 shadow-md">
                <Sparkles className="w-3 h-3 text-amber-400" />
                <span>TAP SCREEN TO JUMP | SQUISH TO DUCK</span>
              </div>
            )}
          </div>
        </div>

        {/* Real-time Game statistics and configuration (Right - 5 Cols) */}
        <div className="lg:col-span-5 bg-slate-900/40 border border-slate-900/60 p-5 rounded-xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-indigo-400" />
              Game Center Panel
            </span>
            {gameState !== "menu" && (
              <button 
                onClick={startGame}
                className="text-[9px] text-slate-500 hover:text-white flex items-center gap-1 transition-all cursor-pointer"
                title="Restart running progress"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                Quick Restart
              </button>
            )}
          </div>

          {/* Core HUD Scores display */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-950/80 border border-slate-900/80 p-3 rounded-xl flex flex-col justify-center items-center relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-12 h-12 bg-cyan-500/5 rounded-full blur-md pointer-events-none" />
              <div className="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                <Zap className="w-3 h-3 text-cyan-400 animate-pulse" />
                <span>ACTIVE SCORE</span>
              </div>
              <span className="text-xl font-black text-cyan-400 tracking-tight font-mono mt-1">
                {score}
              </span>
            </div>

            <div className="bg-slate-950/80 border border-slate-900/80 p-3 rounded-xl flex flex-col justify-center items-center relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-12 h-12 bg-violet-500/5 rounded-full blur-md pointer-events-none" />
              <div className="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                <Trophy className="w-3 h-3 text-amber-400" />
                <span>PERSONAL BEST</span>
              </div>
              <span className="text-xl font-black text-amber-400 tracking-tight font-mono mt-1">
                {highScore}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {/* Velocity settings selection */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <Sliders className="w-3 h-3 text-violet-400" />
                Core Difficulty Velocity
              </span>
              <div className="grid grid-cols-3 gap-2 bg-slate-950/80 p-1 rounded-xl border border-slate-900">
                {[
                  { id: "normal", label: "Normal", color: "from-emerald-600 to-teal-600 border-emerald-500 shadow-emerald-500/20" },
                  { id: "turbo", label: "Turbo", color: "from-violet-600 to-indigo-600 border-violet-500 shadow-violet-500/20" },
                  { id: "hyper", label: "Hyper", color: "from-rose-600 to-pink-600 border-rose-500 shadow-rose-500/20" }
                ].map((diff) => (
                  <button
                    key={diff.id}
                    type="button"
                    onClick={() => selectDifficulty(diff.id as any)}
                    className={`py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer outline-none border
                      ${difficulty === diff.id
                        ? `bg-gradient-to-r ${diff.color} text-white border shadow-lg`
                        : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 border-transparent"
                      }`}
                  >
                    {diff.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick action buttons / gameplay state controls */}
            <div className="space-y-2">
              {gameState === "menu" ? (
                <button
                  onClick={startGame}
                  className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-widest transition-all cursor-pointer shadow-lg shadow-violet-600/20 flex items-center justify-center gap-2"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  Initialize Synapse Runner
                </button>
              ) : gameState === "gameover" ? (
                <button
                  onClick={resetGame}
                  className="w-full bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-widest transition-all cursor-pointer shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reboot Runner Module
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => triggerJump()}
                    className="flex-1 bg-slate-950/80 hover:bg-slate-900 border border-slate-800 text-white font-bold py-2 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                  >
                    JUMP (Space)
                  </button>
                  <button
                    onMouseDown={() => triggerDuck(true)}
                    onMouseUp={() => triggerDuck(false)}
                    onMouseLeave={() => triggerDuck(false)}
                    onTouchStart={() => triggerDuck(true)}
                    onTouchEnd={() => triggerDuck(false)}
                    className="flex-1 bg-slate-950/80 hover:bg-slate-900 border border-slate-800 text-white font-bold py-2 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                  >
                    DUCK (Hold)
                  </button>
                </div>
              )}
            </div>

            {/* Instructions Footer list */}
            <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-900 text-[10px] text-slate-500 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-400">
                <Award className="w-3 h-3 text-amber-500" />
                <span>Mission Parameters</span>
              </div>
              <p>• Avoid spikes on the ground. Duck underneath cyber-drones hovering high.</p>
              <p>• Hit space or tap game screen to trigger booster jumps.</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
