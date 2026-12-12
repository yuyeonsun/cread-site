/* 첫 화면 츄데레 회전 — 한 바퀴 도는 영상에서 뽑은 48장면(img/chu-turn.jpg, 8칸×6줄)을 점으로 그린다.
   장면마다 밝기는 처음(또는 화면 크기가 바뀔 때) 한 번만 읽고,
   스크롤로 각도가 바뀔 때만 다시 그린다. 쉬지 않고 그리는 반복이 없어 휴대폰에서도 가볍다. */
window.ChuTurn = (function () {
  function create(canvas, sheet, opt) {
    const ctx = canvas.getContext('2d');
    const img = new Image(); img.src = sheet.src;
    const N = sheet.n, cols = sheet.cols;
    let W = 0, H = 0, cell = 6, gx = 0, gy = 0, box = null, grids = null, accMask = null;
    let ink = '#111', ang = 0, ta = 0, raf = 0;
    const acc = '#F07A1E';

    function prep() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = canvas.clientWidth; H = canvas.clientHeight;
      if (!W || !H) return;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ink = getComputedStyle(canvas).color || ink;
      grids = null;
      if (!img.complete || !img.naturalWidth) return;
      const fw = img.naturalWidth / cols, fh = img.naturalHeight / Math.ceil(N / cols);
      const mob = W < 700, c = mob ? opt.centerM : opt.center, sc = mob ? opt.scaleM : opt.scale;
      cell = mob ? 4.6 : 6;
      const ih = H * sc, iw = ih * fw / fh;
      gx = Math.ceil(iw / cell); gy = Math.ceil(ih / cell);
      box = { x: c[0] * W - gx * cell / 2, y: c[1] * H - gy * cell / 2 };
      const off = document.createElement('canvas'); off.width = gx; off.height = gy;
      const oc = off.getContext('2d', { willReadFrequently: true });
      grids = [];
      for (let k = 0; k < N; k++) {
        oc.fillStyle = '#fff'; oc.fillRect(0, 0, gx, gy);
        oc.drawImage(img, (k % cols) * fw, Math.floor(k / cols) * fh, fw, fh, 0, 0, gx, gy);
        const d = oc.getImageData(0, 0, gx, gy).data, g = new Float32Array(gx * gy);
        for (let i = 0; i < g.length; i++) {
          const v = Math.min(1, Math.max(0, (.95 - d[i * 4] / 255) / .88));
          g[i] = Math.pow(v, 1.5);
        }
        grids.push(g);
      }
      accMask = new Uint8Array(gx * gy);
      for (let i = 0; i < accMask.length; i++) accMask[i] = Math.random() < .006 ? 1 : 0;
      draw();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (!grids) return;
      const t = (((ang % 360) + 360) % 360) / 360 * N, k = Math.floor(t) % N, b = (k + 1) % N, f = t - Math.floor(t);
      const A = grids[k], B = grids[b], half = cell * .53;
      const pInk = new Path2D(), pAcc = new Path2D();
      for (let y = 0, i = 0; y < gy; y++) {
        const py = box.y + (y + .5) * cell;
        for (let x = 0; x < gx; x++, i++) {
          const l = A[i] + (B[i] - A[i]) * f;
          if (l < .04) continue;
          const r = Math.sqrt(l) * half, px = box.x + (x + .5) * cell, p = accMask[i] ? pAcc : pInk;
          p.moveTo(px + r, py); p.arc(px, py, r, 0, 6.2832);
        }
      }
      ctx.fillStyle = ink; ctx.fill(pInk);
      ctx.fillStyle = acc; ctx.fill(pAcc);
    }

    function tick() {
      ang += (ta - ang) * .14;
      if (Math.abs(ta - ang) < .2) ang = ta;
      draw();
      raf = ang !== ta ? requestAnimationFrame(tick) : 0;
    }

    img.addEventListener('load', prep);
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(prep, 150); });
    new MutationObserver(() => setTimeout(prep, 50)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    prep();
    return { turnTo(d) { ta = d; if (!raf) raf = requestAnimationFrame(tick); } };
  }
  return { create };
})();
