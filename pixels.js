"use strict";

const Pixels = (() => {
  const ghost = document.getElementById("ghost");
  const ctx = ghost.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  // An instrument overlay with a quiet sweep; no frame loop when hidden.
  function trace(time) {
    ctx.clearRect(0, 0, 720, 460);
    ctx.fillStyle = "#72eaff";
    ctx.strokeStyle = "#4be6ff94";
    ctx.lineWidth = 2;
    ctx.font = "18px monospace";
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(i % 2 ? 668 : 52, i > 1 ? 420 : 40);
      ctx.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1);
      ctx.beginPath();
      ctx.moveTo(0,33);
      ctx.lineTo(0,0);
      ctx.lineTo(33,0);
      ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i <= 26; i++) {
      const w = i % 5 ? 6 : 14;
      ctx.fillRect(53,100 + i*10,w,1);
      ctx.fillRect(666-w,100 + i*10,w,1);
    }
    const y = 42 + Math.abs(time / 9 % 744 - 372);
    ctx.fillRect(48,y,28,5);
    ctx.fillRect(649,y,22,5);
    ctx.fillStyle = "#24fff559";
    ctx.fillRect(76,y,571,2);
    ctx.fillStyle = "#45e7ff0a";
    ctx.fillRect(76,y-30,571,30);
    for (let i=0; i<460; i+=7) ctx.fillRect(76,i,571,1);
    ctx.fillStyle = "#72eaff";
    ctx.fillText("G.06",90,76);
    ctx.fillText("◈",601,400);
  }

  let timer;
  function animate() {
    clearInterval(timer);
    trace(0);
    if (!reduce.matches && !document.hidden) timer = setInterval(() => trace(performance.now()), 65);
  }
  reduce.addEventListener("change", animate);
  document.addEventListener("visibilitychange", animate);
  animate();

  function wave(canvas) {
    const c = canvas.getContext("2d");
    c.fillStyle = "#0b313a";
    for (let i=0; i<=1280; i+=40) c.fillRect(i,0,1,240);
    for (let i=0; i<=240; i+=40) c.fillRect(0,i,1280,1);
    c.fillStyle = "#41e6eb66";
    c.fillRect(0,120,1280,2);
    for (let i=0; i<=1280; i+=80) {
      c.fillRect(i,115,2,12);
      c.fillRect(i,0,2,7);
    }
    for (let i=0; i<28; i++) {
      c.strokeStyle = i === 0 ? "#92fff6" : i < 14 ? "#32f8dc58" : "#0d9eff60";
      c.lineWidth = i ? 1.6 : 3;
      c.beginPath();
      for (let x=0; x<=1280; x+=2) {
        const env = Math.exp(-(((x-630)/330)**2));
        const y = 120 + (7 + env * 103) * Math.sin(x/39 + i*.14) * Math.cos(x/94 - i*.08) * (1-i*.018);
        c.lineTo(x,y);
      }
      c.stroke();
    }
    c.fillStyle = "#93cace";
    c.font = "bold 20px monospace";
    c.fillText("CH.06",22,36);
    c.fillText("STANDBY",1160,216);
  }
  return {wave};
})();
