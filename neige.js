/* =====================================================================
   neige.js — Flocons « clé multifonction » qui tombent · La clé universElle
   Autonome : injecte son propre CSS, n'a besoin que de flocon-cle.png.
   Les flocons ne tournent pas sur eux-mêmes (pointe toujours en bas) :
   ils se balancent doucement comme un pendule.
   ===================================================================== */
(function () {
  'use strict';

  /* ============ RÉGLAGES ============ */
  var CFG = {
    image: 'flocon-cle.png',   /* chemin de l'image (relatif à la page) */
    from: [12, 1],             /* début : mois, jour (1er décembre) */
    to: [1, 6],                /* fin : mois, jour (6 janvier) */
    countDesktop: 30,
    countMobile: 15,
    mobileMax: 719,            /* largeur d'écran (px) en dessous de laquelle on est en « mobile » */
    sizeMin: 18, sizeMax: 50,  /* taille des flocons en px (sur mobile : 85 %) */
    fallMin: 12, fallMax: 24,  /* durée d'une chute, en secondes */
    opacityMin: 0.5, opacityMax: 0.95, /* opacité des flocons qui tombent : petits (loin) → grands (près) */
    /* Tas de clés au fond de la page */
    pileFirst: 800,            /* délai avant la première clé posée (ms) */
    pileEvery: 1200,           /* une clé se pose toutes les … ms */
    pileMaxDesktop: 44, pileMaxMobile: 28,   /* nombre maximum, ensuite le tas ne grossit plus */
    pileSizeMin: 16, pileSizeMax: 30,        /* taille des clés posées, en px (sur mobile : 85 %) */
    pileOpacityMin: 0.95, pileOpacityMax: 1, /* opacité des clés posées */
    swingDeg: 14,              /* amplitude du balancement, en degrés */
    zIndex: 80                 /* sous le bandeau de contact mobile (90) */
  };
  /* ================================== */

  /* Désactivé hors période */
  var now = new Date(), md = (now.getMonth() + 1) * 100 + now.getDate();
  var a = CFG.from[0] * 100 + CFG.from[1], b = CFG.to[0] * 100 + CFG.to[1];
  var actif = a <= b ? (md >= a && md <= b) : (md >= a || md <= b);
  if (!actif) return;

  /* Désactivé si la personne a demandé de réduire les animations */
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function rnd(min, max) { return min + Math.random() * (max - min); }

  function start() {
    var mobile = window.innerWidth <= CFG.mobileMax;
    var n = mobile ? CFG.countMobile : CFG.countDesktop;
    var k = mobile ? 0.85 : 1;

    var st = document.createElement('style');
    st.textContent =
      '.nf-wrap{position:fixed;inset:0;z-index:' + CFG.zIndex + ';overflow:hidden;pointer-events:none;contain:strict}' +
      '.nf{position:absolute;top:0;will-change:transform;animation:nf-fall linear infinite}' +
      '.nf img{display:block;width:100%;height:auto;animation:nf-swing ease-in-out infinite alternate;user-select:none;-webkit-user-drag:none}' +
      '@keyframes nf-fall{from{transform:translate3d(0,-14vh,0)}to{transform:translate3d(var(--dx),114vh,0)}}' +
      '@keyframes nf-swing{from{transform:rotate(calc(var(--sw) * -1))}to{transform:rotate(var(--sw))}}' +
      '.nf-pause .nf,.nf-pause .nf img{animation-play-state:paused}' +
      '.nf-pile{position:relative;height:0;z-index:' + CFG.zIndex + ';pointer-events:none}' +
      '.nf-lit{position:absolute;opacity:var(--op);animation:nf-land .9s cubic-bezier(.5,0,.9,.5) both}' +
      '.nf-lit img{display:block;width:100%;height:auto;user-select:none;-webkit-user-drag:none}' +
      '@keyframes nf-land{from{transform:translateY(-120px);opacity:0}20%{opacity:var(--op)}to{transform:none;opacity:var(--op)}}';
    document.head.appendChild(st);

    var wrap = document.createElement('div');
    wrap.className = 'nf-wrap';
    wrap.setAttribute('aria-hidden', 'true');

    for (var i = 0; i < n; i++) {
      var size = rnd(CFG.sizeMin, CFG.sizeMax) * k;
      var depth = (size / k - CFG.sizeMin) / (CFG.sizeMax - CFG.sizeMin);   /* 0 = petit/loin, 1 = grand/près */
      var f = document.createElement('div');
      f.className = 'nf';
      f.style.left = rnd(-2, 98).toFixed(1) + '%';
      f.style.width = size.toFixed(0) + 'px';
      f.style.opacity = (CFG.opacityMin + depth * (CFG.opacityMax - CFG.opacityMin)).toFixed(2);
      /* les petits tombent plus lentement (effet de profondeur) */
      var dur = CFG.fallMax - depth * (CFG.fallMax - CFG.fallMin) + rnd(-1.5, 1.5);
      f.style.animationDuration = dur.toFixed(1) + 's';
      f.style.animationDelay = (-rnd(0, dur)).toFixed(1) + 's';   /* déjà répartis à l'ouverture de la page */
      f.style.setProperty('--dx', rnd(-60, 60).toFixed(0) + 'px');

      var img = document.createElement('img');
      img.src = CFG.image; img.alt = ''; img.width = 160; img.height = 160;
      img.decoding = 'async'; img.draggable = false;
      img.style.animationDuration = rnd(2.8, 5.5).toFixed(1) + 's';
      img.style.animationDelay = (-rnd(0, 5)).toFixed(1) + 's';
      img.style.setProperty('--sw', (CFG.swingDeg * rnd(0.6, 1)).toFixed(0) + 'deg');

      f.appendChild(img);
      wrap.appendChild(f);
    }
    document.body.appendChild(wrap);

    /* Pause quand l'onglet est caché ou quand la fenêtre RDV est ouverte (page d'accueil) */
    var enPause = false;
    function maj() {
      var rdv = document.getElementById('rdv-overlay');
      var pause = document.hidden || (rdv && !rdv.hidden);
      enPause = !!pause;
      wrap.classList.toggle('nf-pause', enPause);
    }
    document.addEventListener('visibilitychange', maj);
    var rdv = document.getElementById('rdv-overlay');
    if (rdv && 'MutationObserver' in window) {
      new MutationObserver(maj).observe(rdv, { attributes: true, attributeFilter: ['hidden'] });
    }

    /* ---- Tas de clés au fond de la page ---- */
    var pile = document.createElement('div');
    pile.className = 'nf-pile';
    pile.setAttribute('aria-hidden', 'true');
    document.body.appendChild(pile);          /* dernier élément du flux : colle au bas de la page */
    var max = mobile ? CFG.pileMaxMobile : CFG.pileMaxDesktop, posees = 0, timer = null;
    /* La largeur est découpée en 'max' zones ; chaque clé prend une zone différente, tirée au hasard :
       jamais deux clés au même endroit, et le tas se remplit de façon régulière. */
    var zones = [];
    for (var z = 0; z < max; z++) zones.push(z);
    for (var j = zones.length - 1; j > 0; j--) {
      var r = Math.floor(Math.random() * (j + 1)), tmp = zones[j]; zones[j] = zones[r]; zones[r] = tmp;
    }

    function poser() {
      if (posees >= max) { clearInterval(timer); return; }
      if (enPause) return;
      var size = rnd(CFG.pileSizeMin, CFG.pileSizeMax) * k;
      var lit = document.createElement('div');
      lit.className = 'nf-lit';
      lit.style.width = size.toFixed(0) + 'px';
      lit.style.bottom = rnd(0, 8).toFixed(0) + 'px';
      /* reste entièrement dans la largeur de la page, même inclinée */
      var pos = (zones[posees] + rnd(0.15, 0.85)) / max;   /* position dans la zone, entre 0 et 1 */
      lit.style.left = 'calc((100% - ' + (size * 1.45).toFixed(0) + 'px) * ' + pos.toFixed(3) + ' + ' + (size * 0.22).toFixed(0) + 'px)';
      lit.style.setProperty('--op', rnd(CFG.pileOpacityMin, CFG.pileOpacityMax).toFixed(2));
      var im = document.createElement('img');
      im.src = CFG.image; im.alt = ''; im.width = 160; im.height = 160;
      im.decoding = 'async'; im.draggable = false;
      im.style.transform = 'rotate(' + rnd(0, 360).toFixed(0) + 'deg)';   /* couchée, inclinaison au hasard */
      lit.appendChild(im);
      pile.appendChild(lit);
      posees++;
    }
    setTimeout(function () { poser(); timer = setInterval(poser, CFG.pileEvery); }, CFG.pileFirst);
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
