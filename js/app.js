/* Interactive J-K Counter Simulator — application logic
   Single entry point, loaded with <script src="js/app.js" defer>.
   Pure counter logic (jkNext, carryValues, syncInputs) is kept
   separate from rendering (renderCircuit, renderWave, ...) so the
   logic can be unit-tested without the DOM.
   No inline onclick handlers — all events are wired with
   addEventListener at the bottom of this file.
*/
"use strict";
      var SUB = ["\u2080","\u2081","\u2082","\u2083"];
      var QB = "Q\u0304"; // Q with overline
      var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      var sim = { mode: "async", bits: 3, dir: "up", q: [0,0,0], pulses: 0, busy: false, running: false, timer: null, period: 1200 };
      var waves = null;
      var logEntries = [];

      function $(id){ return document.getElementById(id); }
      function jkNext(J,K,q){ return ((J && !q) || (!K && q)) ? 1 : 0; }
      function countOf(q){ var v=0; for (var i=0;i<q.length;i++) v += q[i] * Math.pow(2,i); return v; }
      function bitsStr(q){ var s=""; for (var i=q.length-1;i>=0;i--) s += q[i]; return s; }
      function configName(){ return sim.bits + "-bit " + (sim.mode==="async" ? "asynchronous" : "synchronous") + " " + sim.dir + " counter"; }

      /* Feed (enable) value for each stage in synchronous mode:
         c[0] = 1; c[i] = AND of s_0..s_{i-1}, s_j = Q_j (up) or Qbar_j (down). */
      function carryValues(){
        var c=[1], up = sim.dir==="up";
        for (var i=1;i<sim.bits;i++){
          var s = up ? sim.q[i-1] : (sim.q[i-1]^1);
          c.push(c[i-1] && s ? 1 : 0);
        }
        return c;
      }
      function syncInputs(){
        var c = carryValues(), inp=[];
        for (var i=0;i<sim.bits;i++) inp.push({ J:c[i], K:c[i] });
        return inp;
      }

      /* ---------------- clock pulse ---------------- */
      /* The count advances in ONE atomic step: the final state is computed
         first, then applied and rendered once. The main LEDs, the 7-segment
         display and the decimal readout therefore always move straight to
         the next count (0, 1, 2, 3, ...) and never flash the brief ripple
         transients. Those transients are still recorded - in the timing
         diagram and the event log - and the ripple itself is shown as a
         light pulse travelling along the circuit's clock wires, not as
         wrong numbers on the display. */
      function pulse(){
        var n = sim.bits, p = sim.pulses;
        waves.clk.push([p,1],[p+0.5,0]);
        var before = sim.q.slice();
        var steps = [], transients = [], i, nv;
        if (sim.mode === "sync"){
          var inp = syncInputs();
          var next = [];
          for (i=0;i<n;i++){ nv = jkNext(inp[i].J, inp[i].K, sim.q[i]); next.push(nv); if (nv !== sim.q[i]) steps.push({ i:i, t:p+0.5, val:nv }); }
          sim.q = next;
        } else {
          var work = sim.q.slice();
          for (i=0;i<n;i++){
            var fell;
            if (i===0) fell = true;
            else {
              var sb = sim.dir==="up" ? before[i-1] : (before[i-1]^1);
              var sa = sim.dir==="up" ? work[i-1]   : (work[i-1]^1);
              fell = (sb===1 && sa===0);
            }
            if (fell){ work[i] ^= 1; steps.push({ i:i, t:p+0.52 + i*0.08, val:work[i] }); transients.push(work.slice()); }
          }
          sim.q = work;
        }
        sim.pulses++;
        steps.forEach(function(s){ waves.q[s.i].push([s.t, s.val]); });
        var inter = transients.slice(0,-1).map(bitsStr);
        var html = '<span class="dim">#' + (p+1) + '</span> CLK\u2193&nbsp; ' + bitsStr(before) +
                   ' \u2192 <b>' + bitsStr(sim.q) + '</b> <span class="dim">(' + countOf(sim.q) + ')</span>';
        if (sim.mode==="async" && inter.length) html += ' <span class="trans">ripple passed briefly through ' + inter.join(", ") + ' \u2014 recorded in the waveform, not flashed on the LEDs</span>';
        if (sim.mode==="sync") html += ' <span class="dim">all bits switch together</span>';
        logEntries.unshift(html);
        if (logEntries.length > 30) logEntries.pop();
        renderAll();
        animateRipple(steps);
      }

      /* Light pulse along the clock wiring only - never touches Q values. */
      function animateRipple(steps){
        if (reduced || !steps.length) return;
        var k, els;
        if (sim.mode === "sync"){
          els = document.querySelectorAll(".clkwire");
          for (k=0;k<els.length;k++) els[k].classList.add("ripple-flash");
          setTimeout(function(){
            var e2 = document.querySelectorAll(".ripple-flash");
            for (var m=0;m<e2.length;m++) e2[m].classList.remove("ripple-flash");
          }, 240);
          return;
        }
        steps.forEach(function(s, idx){
          setTimeout(function(){
            var e3 = document.querySelectorAll('[data-chain="' + s.i + '"]');
            for (var m=0;m<e3.length;m++) e3[m].classList.add("ripple-flash");
          }, 110 * idx);
        });
        setTimeout(function(){
          var e4 = document.querySelectorAll(".ripple-flash");
          for (var m=0;m<e4.length;m++) e4[m].classList.remove("ripple-flash");
        }, 110 * steps.length + 280);
      }

      function stopAuto(){
        if (sim.timer){ clearTimeout(sim.timer); sim.timer = null; }
        sim.running = false;
        var b = $("btnAuto");
        b.classList.remove("on"); b.setAttribute("aria-pressed","false");
        $("autoLabel").textContent = "Auto run";
      }
      function startAuto(){
        stopAuto();
        sim.running = true;
        var b = $("btnAuto");
        b.classList.add("on"); b.setAttribute("aria-pressed","true");
        $("autoLabel").textContent = "Stop";
        var tick = function(){
          if (!sim.running) return;
          pulse();
          sim.timer = setTimeout(tick, sim.period);
        };
        sim.timer = setTimeout(tick, sim.period);
      }

      function resetSim(msg){
        stopAuto();
        sim.q = []; for (var i=0;i<sim.bits;i++) sim.q.push(0);
        sim.pulses = 0; sim.busy = false;
        waves = { clk: [[0,0]], q: sim.q.map(function(){ return [[0,0]]; }) };
        logEntries = msg ? ['<span class="dim">' + msg + '</span>'] : [];
        renderAll();
      }

      /* ---------------- circuit SVG ----------------
         Textbook layout:
         - J-K boxes in a row, LSB on the left, MSB on the right. Every
           stage's LED sits on a tap above the box, always in the same
           place, lit straight from that stage's Q.
         - The clock enters the BOTTOM of each flip-flop (triangle +
           bubble = negative-edge triggered), so clock wiring never
           crosses the J / K feed wires on the left of the boxes.
         - Asynchronous: the external clock drives only stage 0; each
           later stage is clocked from the previous Q (up) or Q-bar
           (down), routed on a labelled lane underneath the boxes.
         - Synchronous: one clock bus underneath drives every stage at
           once. J = K of stage 1 comes straight from Q0 / Q-bar0;
           stages 2+ are fed through an AND gate combining the previous
           stage's enable with the previous Q / Q-bar (the carry wire
           hops over the clock tap - a hop means "not connected"). */
      function ffX(i){ return 74 + i*204; }

      function renderCircuit(){
        var n = sim.bits, up = sim.dir==="up", sync = sim.mode==="sync";
        var W = ffX(n-1) + 120 + 58, H = sync ? 280 : 262;
        var c = carryValues();
        var s = "", i, x, rx;
        var Y = 86, BH = 104, BOT = Y + BH;
        var JY = 112, CY = 138, KY = 164;
        var LANE = 228, BUS = 252;
        var srcY = function(i){ return up ? JY : KY; };
        var srcHot = function(i){ return up ? sim.q[i]===1 : sim.q[i]===0; };
        var srcName = function(i){ return (up ? "Q" : QB) + SUB[i]; };

        /* ----- wiring (drawn first, underneath the boxes) ----- */
        if (!sync){
          s += '<path class="wire clkwire" data-chain="0" d="M36 ' + LANE + ' H' + (ffX(0)+28) + ' V' + (BOT+9.5) + '"/>';
          s += '<text class="pin-label" x="36" y="' + (LANE-10) + '">CLK</text>';
          s += '<polyline class="wire clkwire" points="36,246 46,246 46,238 56,238 56,246 66,246"/>';
          for (i=0;i<n-1;i++){
            rx = ffX(i) + 120;
            var nx = ffX(i+1);
            s += '<path class="wire' + (srcHot(i) ? " hot" : "") + '" data-chain="' + (i+1) + '" d="M' + rx + ' ' + srcY(i) + ' H' + (rx+30) + ' V' + LANE + ' H' + (nx+28) + ' V' + (BOT+9.5) + '"/>';
            s += '<circle class="junction' + (srcHot(i) ? " hot" : "") + '" cx="' + rx + '" cy="' + srcY(i) + '" r="3"/>';
            s += '<text class="svg-note" x="' + ((rx+30+nx+28)/2) + '" y="' + (LANE-7) + '" text-anchor="middle">' + srcName(i) + ' \u2192 CLK' + SUB[i+1] + '</text>';
          }
        } else {
          s += '<path class="wire clkwire" d="M36 ' + BUS + ' H' + (ffX(n-1)+28) + '"/>';
          s += '<text class="pin-label" x="36" y="' + (BUS+20) + '">CLK \u2014 the same clock reaches every flip-flop at once</text>';
          for (i=0;i<n;i++){
            s += '<path class="wire clkwire" data-chain="' + i + '" d="M' + (ffX(i)+28) + ' ' + BUS + ' V' + (BOT+9.5) + '"/>';
            s += '<circle class="junction" cx="' + (ffX(i)+28) + '" cy="' + BUS + '" r="3"/>';
          }
          /* stage 1 feed: straight from Q0 / Q-bar0 */
          if (n > 1){
            var fx1 = ffX(1) - 26, r0 = ffX(0) + 120;
            if (up) s += '<path class="wire' + (sim.q[0]===1 ? " hot" : "") + '" d="M' + r0 + ' ' + JY + ' H' + fx1 + '"/>';
            else    s += '<path class="wire' + (sim.q[0]===0 ? " hot" : "") + '" d="M' + r0 + ' ' + KY + ' H' + (r0+34) + ' V' + JY + ' H' + fx1 + '"/>';
          }
          /* AND gates for stages >= 2 */
          for (i=2;i<n;i++){
            var gx = ffX(i) - 70, prx = ffX(i-1) + 120, fxP = ffX(i-1) - 26, tapX = ffX(i-1) + 28;
            if (up) s += '<path class="wire' + (sim.q[i-1]===1 ? " hot" : "") + '" d="M' + prx + ' ' + JY + ' H' + (gx-10) + ' V125 H' + gx + '"/>';
            else    s += '<path class="wire' + (sim.q[i-1]===0 ? " hot" : "") + '" d="M' + prx + ' ' + KY + ' H' + (gx-10) + ' V125 H' + gx + '"/>';
            s += '<path class="wire' + (c[i-1]===1 ? " hot" : "") + '" d="M' + fxP + ' ' + KY + ' V224 H' + (tapX-7) + ' A7 7 0 0 1 ' + (tapX+7) + ' 224 H' + (gx-22) + ' V151 H' + gx + '"/>';
            s += '<path class="gate" d="M' + gx + ' 112 H' + (gx+8) + ' A26 26 0 0 1 ' + (gx+8) + ' 164 H' + gx + ' Z"/>';
            s += '<text class="svg-note" x="' + (gx+17) + '" y="184" text-anchor="middle">AND</text>';
            s += '<path class="wire' + (c[i]===1 ? " hot" : "") + '" d="M' + (gx+34) + ' ' + CY + ' H' + (ffX(i)-26) + '"/>';
          }
          /* feed verticals into J and K of stages >= 1 */
          for (i=1;i<n;i++){
            x = ffX(i); var fx = x - 26;
            s += '<path class="wire' + (c[i]===1 ? " hot" : "") + '" d="M' + fx + ' ' + JY + ' V' + KY + ' M' + fx + ' ' + JY + ' H' + x + ' M' + fx + ' ' + KY + ' H' + x + '"/>';
            s += '<circle class="junction' + (c[i]===1 ? " hot" : "") + '" cx="' + fx + '" cy="' + CY + '" r="2.6"/>';
          }
        }

        /* ----- flip-flop boxes ----- */
        for (i=0;i<n;i++){
          x = ffX(i); rx = x + 120;
          /* J = K = 1 tie (async: every stage; sync: stage 0 only) */
          if (!sync || i===0){
            s += '<path class="wire hot" d="M' + (x-16) + ' ' + JY + ' V' + KY + ' M' + (x-16) + ' ' + JY + ' H' + x + ' M' + (x-16) + ' ' + KY + ' H' + x + '"/>';
            s += '<text class="svg-note hot" x="' + (x-21) + '" y="' + (CY+4) + '" text-anchor="end">1</text>';
          }
          /* Q output line (some cases are already drawn as routed wires) */
          var qDrawn = false;
          if (!sync && up && i<n-1) qDrawn = true;
          if (sync && up && i<n-1) qDrawn = true;
          if (!qDrawn){
            var qLen = (sync && !up && i>=1 && i<n-1) ? 10 : 28;
            s += '<path class="wire' + (sim.q[i]===1 ? " hot" : "") + '" d="M' + rx + ' ' + JY + ' H' + (rx+qLen) + '"/>';
          }
          /* Q-bar stub (when it is not already a routed wire) */
          var qbDrawn = (!sync && !up && i<n-1) || (sync && !up && i<n-1);
          if (!qbDrawn) s += '<path class="wire' + (sim.q[i]===0 ? " hot" : "") + '" d="M' + rx + ' ' + KY + ' H' + (rx+12) + '"/>';
          /* LED on a tap above the box - same place for every stage */
          s += '<path class="wire' + (sim.q[i]===1 ? " hot" : "") + '" d="M' + (rx+4) + ' 69 V' + JY + '"/>';
          s += '<circle class="junction' + (sim.q[i]===1 ? " hot" : "") + '" cx="' + (rx+4) + '" cy="' + JY + '" r="2.6"/>';
          s += '<circle class="led' + (sim.q[i]===1 ? " on" : "") + '" cx="' + (rx+4) + '" cy="62" r="6.5"/>';
          s += '<text class="svg-note' + (sim.q[i]===1 ? " hot" : "") + '" x="' + (rx+15) + '" y="66">Q' + SUB[i] + '</text>';
          /* box */
          s += '<rect class="ff-box" x="' + x + '" y="' + Y + '" width="120" height="' + BH + '" rx="8"/>';
          s += '<path class="gate" d="M' + (x+21) + ' ' + BOT + ' H' + (x+35) + ' L' + (x+28) + ' ' + (BOT-9) + ' Z"/>';
          s += '<circle class="bubble" cx="' + (x+28) + '" cy="' + (BOT+5) + '" r="4.5"/>';
          s += '<text class="ff-title" x="' + (x+60) + '" y="' + (Y+16) + '" text-anchor="middle" style="font-size:10px;letter-spacing:.04em">JK FLIP-FLOP</text>';
          s += '<text class="ff-q" x="' + (x+60) + '" y="' + (Y+58) + '" text-anchor="middle">' + sim.q[i] + '</text>';
          s += '<text class="pin-label" x="' + (x+9) + '" y="' + (JY+4) + '">J</text>';
          s += '<text class="pin-label" x="' + (x+9) + '" y="' + (KY+4) + '">K</text>';
          s += '<text class="pin-label" x="' + (rx-9) + '" y="' + (JY+4) + '" text-anchor="end">Q</text>';
          s += '<text class="pin-label" x="' + (rx-9) + '" y="' + (KY+4) + '" text-anchor="end">' + QB + '</text>';
          s += '<text class="pin-label" x="' + (x+28) + '" y="' + (BOT-14) + '" text-anchor="middle" style="font-size:9px">CLK</text>';
          s += '<text class="pin-label" x="' + (rx-8) + '" y="' + (BOT-8) + '" text-anchor="end" style="font-size:10px">stage Q' + SUB[i] + '</text>';
          if (i===0) s += '<text class="svg-note" x="' + (x+60) + '" y="' + (Y-46) + '" text-anchor="middle">LSB \u00B7 first bit</text>';
          if (i===n-1 && n>1) s += '<text class="svg-note" x="' + (x+60) + '" y="' + (Y-46) + '" text-anchor="middle">MSB \u00B7 last bit</text>';
          var cap;
          if (!sync) cap = i===0 ? "J = K = 1" : ("CLK \u2190 " + srcName(i-1));
          else if (i===0) cap = "J = K = 1";
          else { var parts=[]; for (var j=0;j<i;j++) parts.push((up ? "Q" : QB) + SUB[j]); cap = "J = K = " + parts.join("\u00B7"); }
          s += '<text class="svg-note" x="' + (x+40) + '" y="208">' + cap + '</text>';
        }

        $("circuitWrap").innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Circuit diagram">' + s + '</svg>';

        var name = configName();
        $("circuitTitle").textContent = "Circuit \u2014 " + name.charAt(0).toUpperCase() + name.slice(1);
        $("circuitNote").textContent =
          sim.mode==="async"
            ? (up ? "The external clock drives only the first flip-flop; each later stage is clocked by the previous stage's Q, routed on the lane underneath. The change ripples stage by stage in the wiring \u2014 the display above always shows the settled count."
                  : "The external clock drives only the first flip-flop; each later stage is clocked by the previous stage's " + QB + ", routed on the lane underneath, which makes the count run backwards. The display above always shows the settled count.")
            : (up ? "One clock bus underneath drives every flip-flop at the same instant. A stage toggles only when all lower bits are 1: stage 1 is fed straight from Q\u2080, later stages through AND gates."
                  : "One clock bus underneath drives every flip-flop at the same instant. A stage toggles only when all lower bits are 0: stage 1 is fed straight from " + QB + "\u2080, later stages through AND gates.");
      }

      /* ---------------- readout ---------------- */
      var SEG_MAP = {0:"abcdef",1:"bc",2:"abged",3:"abgcd",4:"fgbc",5:"afgcd",6:"afgedc",7:"abc",8:"abcdefg",9:"abfgcd"};
      function digitSVG(dx, d){
        var on = SEG_MAP[d], g = '<g transform="translate(' + dx + ',0)">';
        var seg = { a:[6,0,24,6], b:[30,6,6,22], c:[30,36,6,22], d:[6,58,24,6], e:[0,36,6,22], f:[0,6,6,22], g:[6,29,24,6] };
        for (var k in seg){
          var r = seg[k];
          g += '<rect class="seg' + (on.indexOf(k) >= 0 ? " on" : "") + '" x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" rx="3"/>';
        }
        return g + "</g>";
      }
      function renderReadout(){
        var v = countOf(sim.q);
        $("outDec").textContent = v;
        $("outBin").textContent = bitsStr(sim.q);
        $("outHex").textContent = v.toString(16).toUpperCase();
        $("segDisplay").innerHTML = '<svg viewBox="0 0 82 64" width="118" height="92" aria-hidden="true">' +
          digitSVG(0, Math.floor(v/10)) + digitSVG(46, v % 10) + "</svg>";
        var lr = "";
        for (var i=sim.bits-1;i>=0;i--)
          lr += '<div class="led-cell"><span class="led-dot' + (sim.q[i]===1 ? " on" : "") + '"></span><span>Q' + SUB[i] + " = " + sim.q[i] + "</span></div>";
        $("ledRow").innerHTML = lr;
        $("pulseCount").textContent = sim.pulses;
      }

      /* ---------------- state table ---------------- */
      function renderTable(){
        var n = sim.bits, max = Math.pow(2,n), cur = countOf(sim.q), up = sim.dir==="up";
        var head = ""; for (var i=n-1;i>=0;i--) head += "Q" + SUB[i] + " ";
        $("seqBitsHead").textContent = head.trim();
        $("seqNote").textContent = up ? ("Counts 0 \u2192 " + (max-1) + ", then wraps back to 0.") : ("Counts " + (max-1) + " \u2192 0, then wraps back to " + (max-1) + ".");
        var rows = "";
        for (var k=0;k<max;k++){
          var v = up ? k : (max-1-k);
          var q = []; for (var b=0;b<n;b++) q.push((v >> b) & 1);
          var nxt = (v + (up ? 1 : -1) + max) % max;
          rows += '<tr' + (v===cur ? ' class="current"' : "") + '><td>' + v + '</td><td class="mono">' +
                  bitsStr(q) + '</td><td class="mono">' + nxt + (v===cur ? ' <span class="next-arrow">\u2190 next</span>' : "") + "</td></tr>";
        }
        $("seqBody").innerHTML = rows;
      }

      /* ---------------- waveform ---------------- */
      function tracePath(events, start, end, X, yH, yL){
        var v = 0, i;
        for (i=0;i<events.length;i++){ if (events[i][0] <= start) v = events[i][1]; else break; }
        var d = "M " + X(start).toFixed(1) + " " + (v ? yH : yL);
        for (i=0;i<events.length;i++){
          var t = events[i][0]; if (t <= start || t > end) continue;
          d += " H " + X(t).toFixed(1) + " V " + (events[i][1] ? yH : yL);
        }
        return d + " H " + X(end).toFixed(1);
      }
      function renderWave(){
        var n = sim.bits, W = 720, labelW = 54, rowH = 36, top = 12;
        var H = top + (n+1)*rowH + 22;
        var end = Math.max(sim.pulses, 8), start = end - 8;
        var X = function(t){ return labelW + (t - start)/8 * (W - labelW - 10); };
        var s = "", t, r;
        for (t = Math.ceil(start); t <= end; t++){
          s += '<line class="wave-grid" x1="' + X(t) + '" y1="' + top + '" x2="' + X(t) + '" y2="' + (H-20) + '"/>';
          s += '<text class="wave-num" x="' + (X(t)+3) + '" y="' + (H-6) + '">' + t + '</text>';
        }
        var labels = ["CLK"]; for (var i=0;i<n;i++) labels.push("Q" + SUB[i]);
        for (r=0;r<labels.length;r++){
          var y0 = top + r*rowH, yH = y0 + 8, yL = y0 + 26;
          s += '<text class="wave-label" x="4" y="' + (y0+21) + '">' + labels[r] + '</text>';
          s += '<line class="wave-grid" x1="' + labelW + '" y1="' + yL + '" x2="' + (W-6) + '" y2="' + yL + '"/>';
          var ev = r===0 ? waves.clk : waves.q[r-1];
          s += '<path class="wave-line' + (r===0 ? " clk" : "") + '" d="' + tracePath(ev, start, end, X, yH, yL) + '"/>';
        }
        s += '<text class="wave-num" x="' + labelW + '" y="' + (H-6) + '"></text>';
        $("waveWrap").innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Timing diagram">' + s + "</svg>";
      }

      /* ---------------- log ---------------- */
      function renderLog(){
        if (!logEntries.length){ $("logList").innerHTML = '<li class="log-empty">No pulses yet.</li>'; return; }
        $("logList").innerHTML = logEntries.map(function(e){ return "<li>" + e + "</li>"; }).join("");
      }

      /* ---------------- counting-order strip ---------------- */
      function renderStrip(){
        var n = sim.bits, max = Math.pow(2,n), cur = countOf(sim.q), up = sim.dir==="up";
        var html = "";
        for (var k=0;k<max;k++){
          var v = up ? k : (max-1-k);
          html += '<span class="seq-chip' + (v===cur ? " current" : "") + '">' + v + '</span>';
          if (k<max-1) html += '<span class="seq-arrow">\u2192</span>';
        }
        $("seqStrip").innerHTML = html;
        var nxt = (cur + (up ? 1 : -1) + max) % max;
        var wraps = (up && cur===max-1) || (!up && cur===0);
        $("nextLine").textContent = "Now showing " + cur + "  \u00B7  next pulse \u2192 " + nxt + (wraps ? "  (wraps around)" : "");
      }

      function renderAll(){ renderCircuit(); renderReadout(); renderTable(); renderWave(); renderLog(); renderStrip(); }

      /* ---------------- controls ---------------- */
      function segWire(id, key, apply){
        $(id).addEventListener("click", function(e){
          var btn = e.target.closest("button"); if (!btn) return;
          var sibs = $(id).querySelectorAll("button");
          for (var i=0;i<sibs.length;i++) sibs[i].classList.remove("on");
          btn.classList.add("on");
          apply(btn.getAttribute(key));
        });
      }
      segWire("segMode", "data-mode", function(v){ sim.mode = v; resetSim("Reconfigured: " + configName() + ". Counter reset to 0."); });
      segWire("segBits", "data-bits", function(v){ sim.bits = parseInt(v,10); resetSim("Reconfigured: " + configName() + ". Counter reset to 0."); });
      segWire("segDir", "data-dir", function(v){ sim.dir = v; resetSim("Reconfigured: " + configName() + ". Counter reset to 0."); });

      $("btnPulse").addEventListener("click", pulse);
      $("btnReset").addEventListener("click", function(){ resetSim("Reset \u2014 all flip-flops cleared to 0."); });
      $("btnAuto").addEventListener("click", function(){ sim.running ? stopAuto() : startAuto(); });
      $("speed").addEventListener("input", function(){
        sim.period = parseInt(this.value, 10);
        $("speedOut").textContent = "1 pulse / " + (sim.period/1000).toFixed(1) + " s";
        if (sim.running) startAuto();
      });
      document.addEventListener("keydown", function(e){
        if (e.code !== "Space") return;
        var t = e.target, tag = t && t.tagName;
        if (tag === "TEXTAREA" || tag === "INPUT" || tag === "BUTTON") return;
        e.preventDefault(); pulse();
      });

      /* ---------------- playground ---------------- */
      var pg = { J: 1, K: 1, Q: 0 };
      var PG_MODES = { "00": "Hold", "01": "Reset", "10": "Set", "11": "Toggle" };
      function pgRender(){
        var key = "" + pg.J + pg.K, mode = PG_MODES[key], nx = jkNext(pg.J, pg.K, pg.Q);
        $("pgJ").textContent = pg.J; $("pgJ").classList.toggle("on", pg.J===1); $("pgJ").setAttribute("aria-pressed", pg.J===1);
        $("pgK").textContent = pg.K; $("pgK").classList.toggle("on", pg.K===1); $("pgK").setAttribute("aria-pressed", pg.K===1);
        $("pgQ").textContent = pg.Q; $("pgQb").textContent = pg.Q ^ 1;
        $("pgLed").classList.toggle("on", pg.Q===1);
        $("pgStatus").innerHTML = "J = " + pg.J + ", K = " + pg.K + " \u2192 <b>" + mode + "</b> mode: on the next clock edge Q will " +
          (mode==="Hold" ? "stay at <b>" + pg.Q + "</b>." : mode==="Toggle" ? "flip to <b>" + nx + "</b>." : "become <b>" + nx + "</b>.");
        var rows = document.querySelectorAll("[data-jk]");
        for (var i=0;i<rows.length;i++) rows[i].classList.toggle("active-row", rows[i].getAttribute("data-jk") === key);
      }
      $("pgJ").addEventListener("click", function(){ pg.J ^= 1; pgRender(); });
      $("pgK").addEventListener("click", function(){ pg.K ^= 1; pgRender(); });
      $("pgClock").addEventListener("click", function(){ pg.Q = jkNext(pg.J, pg.K, pg.Q); pgRender(); });

      /* ---------------- copy buttons ---------------- */
      document.querySelectorAll("[data-copy]").forEach(function(btn){
        btn.addEventListener("click", function(){
          var ta = $(btn.getAttribute("data-copy")), st = $(btn.getAttribute("data-status"));
          var done = function(){ st.textContent = "Copied \u2713"; setTimeout(function(){ st.textContent = ""; }, 2200); };
          var fallback = function(){
            ta.focus(); ta.select();
            try { document.execCommand("copy"); done(); }
            catch (err) { st.textContent = "Select the text above and copy it manually."; }
          };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, fallback);
          else fallback();
        });
      });

      /* ---------------- init ---------------- */
      pgRender();
      resetSim("Ready \u2014 press Pulse clock (or Space) to send a clock edge.");
