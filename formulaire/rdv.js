/* =====================================================================
   rdv.js — Popup « Prendre RDV » · La clé universElle
   Pastille à gauche (#rdvBubble) + fenêtre de demande en 4 étapes
   (situation → adresse → créneau → devis et coordonnées).
   Tout est isolé dans une fonction : aucun conflit avec script.js.
   Dépend de : index.html (bloc #rdvBubble + #rdv-overlay) et rdv.css
   ===================================================================== */
(function () {
  'use strict';

  /* ============ RÉGLAGES À PERSONNALISER ============ */
  var CFG = {
    /* Zone d’intervention : distance maximale RÉELLE (par la route) depuis la gare Matabiau.
       L’API ne donne que les coordonnées : on calcule la distance à vol d’oiseau et on la
       compare à maxKm / detour (≈ 10,8 km à vol d’oiseau pour 14 km réels, coefficient 1,3).
       Pour élargir ou réduire la zone, changez maxKm (ou detour si l’écart réel est différent). */
    center: { lat: 43.6112, lon: 1.4538, name: 'Toulouse-Matabiau' },
    maxKm: 14,
    detour: 1.3,
    geoUrl: 'https://data.geopf.fr/geocodage/search/',   /* Base Adresse Nationale (IGN) */
    slotFrom: 9, slotTo: 23,       /* grille d’heures proposée */
    dayFrom: 8.5, eveningFrom: 18, nightFrom: 23,   /* jour : lun-ven 8h30-18h · soir : lun-ven 18h-23h · nuit/week-end : lun-ven 23h-8h30, sam, dim, fériés */
    daysAhead: 7,                  /* nombre de jours proposés, aujourd’hui compris */
    tiers: ['Jour', 'Soir', 'Nuit/Week-end'],
    precisionsMax: 180,
    precisionsRequired: false,     /* true = le champ Précisions devient obligatoire */
    photoHint: 'Pour envoyer des photos, de préférence par WhatsApp :', /* vide = masqué */
    waUrl: 'https://wa.me/33743990437?text=' + encodeURIComponent('Bonjour, je vous envoie des photos pour mon intervention.'),
    waIcon: '<svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="white"><path d="M17.6 6.32A8.86 8.86 0 0 0 12.04 4C7.5 4 3.78 7.72 3.78 12.26c0 1.5.4 2.92 1.1 4.16L4 20l3.7-.97a8.84 8.84 0 0 0 4.32 1.1h.01c4.54 0 8.26-3.72 8.26-8.26 0-2.21-.86-4.29-2.69-5.55zM12.04 18.6a6.9 6.9 0 0 1-3.5-.96l-.25-.15-2.6.68.7-2.53-.17-.26a6.86 6.86 0 0 1-1.05-3.65c0-3.8 3.09-6.9 6.9-6.9 1.84 0 3.57.72 4.87 2.02a6.84 6.84 0 0 1 2.02 4.87c0 3.8-3.1 6.9-6.92 6.9zm3.78-5.17c-.21-.1-1.22-.6-1.41-.67-.19-.07-.32-.1-.46.1-.13.2-.52.66-.64.8-.12.13-.24.15-.45.05-1.22-.61-2.02-1.08-2.83-2.46-.21-.37.21-.34.61-1.14.07-.13.03-.25-.03-.36-.06-.1-.46-1.1-.63-1.51-.16-.4-.33-.34-.46-.35-.12-.01-.26-.01-.4-.01-.13 0-.35.05-.54.25-.19.2-.71.7-.71 1.71 0 1 .73 1.97.83 2.1.1.13 1.4 2.14 3.4 2.92 1.7.67 2.05.54 2.42.51.37-.03 1.22-.5 1.39-.99.18-.49.18-.91.13-1-.05-.1-.18-.15-.39-.25z"/></svg>',
    phoneHref: 'tel:+33743990437',
    phoneLabel: '07 43 99 04 37',
    /* Envoi : même compte Web3Forms que le formulaire de contact */
    endpoint: 'https://api.web3forms.com/submit',
    accessKey: 'fcf4636a-36e5-420d-b365-c19f5a41d592',
    subject: 'Demande de RDV — La clé universElle',
    fromName: 'La clé universElle',
    alertText: 'Odeur de gaz, plaque allumée ou danger immédiat : appelez d’abord les pompiers (18 ou 112).',
    noteHtml: 'Devis indicatif, confirmé par la serrurière avant son intervention. Prix nets, TVA non applicable. Déplacement inclus dans un rayon de 5 km, majoration au kilomètre au-delà (voir les <a href="/cgv.html" target="_blank" rel="noopener">CGV</a>).',
    confirmText: 'Merci, votre demande est bien enregistrée. Nous vous rappelons très vite pour confirmer l’intervention.',
    /* work = [prix jour, prix soir, prix nuit/week-end] ; null = sans prix, pas urgent */
    situations: [
      { label: 'Porte claquée', sub: 'La clé est restée à l’intérieur', work: [120, 150, 190], prec: 'Type de porte (blindée, bois, vitrée…), étage, digicode ou interphone, présence d’un animal…' },
      { label: 'Porte fermée à clé', sub: 'Clé perdue, volée ou oubliée', work: [150, 180, 210], prec: 'Porte blindée ou standard, étage, digicode ou interphone, clé perdue ou volée…' },
      { label: 'Changer le cylindre / barillet', sub: 'Pièce non incluse', work: [110, 120, 150], extra: 'Pièce non incluse', prec: 'Marque ou longueur du cylindre si vous la connaissez, nombre de clés à remettre, type de porte…' },
      { label: 'Clé cassée / coincée dans la serrure', sub: 'Un morceau est resté dedans, ou elle ne tourne plus', work: [140, 180, 210], prec: 'Morceau resté dedans ou clé entière coincée, côté intérieur ou extérieur, type de porte…' },
      { label: 'Remplacer la serrure / le mécanisme', sub: 'Pièce non incluse, prix selon le modèle', work: [120, 140, 175], extra: 'Prix de départ (serrure monopoint), selon le modèle : confirmé au rappel', prec: 'Type de porte, nombre de points de fermeture, marque ou modèle si connu…' },
      { label: 'Installer / remplacer un verrou', sub: 'Pièce non incluse, prix selon le modèle', work: [100, 115, 145], extra: 'Prix de départ (verrou simple), selon le modèle : confirmé au rappel', prec: 'Type de porte, emplacement du verrou, marque si connue…' },
      { label: 'Autre situation, pas urgent', sub: 'Sans prix : nous vous rappelons pour en discuter', work: null }
    ]
  };
  /* ================================================== */

  var overlay = document.getElementById('rdv-overlay');
  var bubble = document.getElementById('rdvBubble');
  if (!overlay || !bubble) return;

  var view = document.getElementById('rdv-view');
  var bodyEl = document.getElementById('rdv-body');
  var backB = document.getElementById('rdv-back');
  var resetB = document.getElementById('rdv-reset');
  var closeB = document.getElementById('rdv-close');
  var stepEl = document.getElementById('rdv-step');
  var fillEl = document.getElementById('rdv-fill');
  var S, lastFocus = null;

  function $(id) { return document.getElementById('rdv-' + id); }
  function e(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function eur(n) { return n + ' €'; }

  function init() {
    S = {
      flow: ['sit', 'addr', 'when', 'quote'], i: 0, sit: null,
      addrOk: false, addrVerified: false, api: null, addr: '', num: '', street: false,
      day: 0, hour: null, asap: false,
      f: { p: '', n: '', t: '', m: '', c: '', rgpd: false }
    };
  }

  /* ---------- Ouverture / fermeture ---------- */
  function open() {
    if (S.flow[S.i] === 'done') { init(); render(); }
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    closeB.focus();
  }
  function close() {
    overlay.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  bubble.addEventListener('click', open);
  closeB.addEventListener('click', close);

  /* clic sur le fond (bureau) : ferme, sauf si on a commencé à cliquer dans la fenêtre */
  var downOnBackdrop = false;
  overlay.addEventListener('pointerdown', function (ev) { downOnBackdrop = ev.target === overlay; });
  overlay.addEventListener('click', function (ev) { if (ev.target === overlay && downOnBackdrop) close(); });

  function politiqueOuverte() {
    var p = document.getElementById('politique-overlay');
    return !!(p && p.classList.contains('open'));
  }
  document.addEventListener('keydown', function (ev) {
    if (overlay.hidden || politiqueOuverte()) return;
    if (ev.key === 'Escape') { close(); return; }
    if (ev.key !== 'Tab') return;
    var els = [].slice.call(overlay.querySelectorAll('button,a[href],input,textarea,select,[tabindex]:not([tabindex="-1"])')).filter(function (x) {
      return !x.disabled && !x.hidden && x.offsetParent !== null && x.type !== 'hidden';
    });
    if (!els.length) return;
    var first = els[0], last = els[els.length - 1], a = document.activeElement;
    if (!overlay.contains(a) || (ev.shiftKey && a === first)) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && a === last) { ev.preventDefault(); first.focus(); }
  });

  /* la fermeture de la politique de confidentialité remet le défilement du site à zéro :
     on le re-bloque si la fenêtre RDV est toujours ouverte */
  var pol = document.getElementById('politique-overlay');
  if (pol && 'MutationObserver' in window) {
    new MutationObserver(function () {
      if (!overlay.hidden && !pol.classList.contains('open')) document.body.style.overflow = 'hidden';
    }).observe(pol, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- Pastille : même logique que la bulle téléphone ---------- */
  var cible = document.querySelector('.hero-btn-call');
  if (!cible || !('IntersectionObserver' in window)) {
    bubble.classList.add('is-on');
  } else {
    new IntersectionObserver(function (en) {
      bubble.classList.toggle('is-on', !en[0].isIntersecting);
    }).observe(cible);
  }

  /* ---------- Tarifs : jour / soir / nuit-week-end ---------- */
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e2 = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e2 + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mo - 1, da);
  }
  function isHoliday(d) {
    var m = d.getMonth() + 1, j = d.getDate();
    if ([[1, 1], [5, 1], [5, 8], [7, 14], [8, 15], [11, 1], [11, 11], [12, 25]].some(function (x) { return x[0] === m && x[1] === j; })) return true;
    return [1, 39, 50].some(function (o) { var x = easter(d.getFullYear()); x.setDate(x.getDate() + o); return x.getMonth() + 1 === m && x.getDate() === j; });
  }
  function nowH() { return new Date().getHours(); }
  function nowT() { var n = new Date(); return n.getHours() + n.getMinutes() / 60; }   /* heure décimale : 8h15 = 8,25 */
  function chosenHour() { return S.asap ? nowT() : S.hour; }
  function tier() {
    var d = new Date(); d.setDate(d.getDate() + (S.asap ? 0 : S.day));
    var w = d.getDay(), h = chosenHour();
    if (w === 0 || w === 6 || isHoliday(d)) return 2;
    if (h < CFG.dayFrom || h >= CFG.nightFrom) return 2;
    return h >= CFG.eveningFrom ? 1 : 0;
  }
  function dayDate(d) { var x = new Date(); x.setDate(x.getDate() + d); return x; }
  function dayLabel(d) {
    var x = dayDate(d);
    var top = d === 0 ? 'Aujourd’hui' : d === 1 ? 'Demain' : x.toLocaleDateString('fr-FR', { weekday: 'short' });
    return '<b>' + top + '</b><small>' + x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + '</small>';
  }
  function whenText() {
    if (S.asap) return 'Le plus tôt possible';
    var jour = S.day === 0 ? 'Aujourd’hui' : S.day === 1 ? 'Demain' : dayDate(S.day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    return jour + ' à ' + S.hour + 'h';
  }

  /* ---------- Navigation entre étapes ---------- */
  function next() { S.i++; render(); }
  backB.onclick = function () { S.i--; render(); };
  resetB.onclick = function () { init(); render(); };

  function render() {
    var id = S.flow[S.i], n = S.flow.length;
    backB.hidden = S.i === 0 || id === 'done';
    resetB.hidden = S.i === 0 || id === 'done';
    stepEl.textContent = id === 'done' ? '' : 'Étape ' + (S.i + 1) + ' sur ' + n;
    fillEl.style.width = (id === 'done' ? 100 : (S.i + 1) / n * 100) + '%';
    ({ sit: vSit, addr: vAddr, when: vWhen, quote: vQuote, done: vDone })[id]();
    bodyEl.scrollTop = 0;
    var h = view.querySelector('h1');
    if (h && !overlay.hidden) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  /* ---------- Étape 1 : situation ---------- */
  function vSit() {
    view.innerHTML = '<h1>Quelle est votre situation ?</h1><p class="rdv-sub">Le prix s’affiche tout de suite.</p>' +
      CFG.situations.map(function (s, i) {
        return '<button type="button" class="rdv-opt" data-i="' + i + '"><div><b>' + e(s.label) + '</b><span>' + e(s.sub) + '</span></div>' +
          (s.work !== null ? '<em>dès ' + eur(s.work[0]) + '</em>' : '') + '</button>';
      }).join('') +
      '<p class="rdv-alert">' + e(CFG.alertText) + '</p>';
    view.querySelectorAll('.rdv-opt').forEach(function (b) {
      b.onclick = function () {
        S.sit = CFG.situations[+b.dataset.i];
        S.flow = S.sit.work === null ? ['sit', 'addr', 'quote'] : ['sit', 'addr', 'when', 'quote'];
        S.i = 0; next();
      };
    });
  }

  /* ---------- Étape 2 : adresse (Base Adresse Nationale) ---------- */
  function zoneTxt() { return 'à moins de ' + CFG.maxKm + ' km de ' + CFG.center.name; }
  function km(lat, lon) {   /* distance à vol d’oiseau (haversine) depuis le centre, en km */
    var r = Math.PI / 180, dLat = (lat - CFG.center.lat) * r, dLon = (lon - CFG.center.lon) * r;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(CFG.center.lat * r) * Math.cos(lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function inZone(f) {
    var c = f && f.geometry && f.geometry.coordinates;
    return !!c && km(c[1], c[0]) <= CFG.maxKm / CFG.detour;
  }

  function geo(q, type, lim) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 5000);
    return fetch(CFG.geoUrl + '?q=' + encodeURIComponent(q) + '&type=' + type + '&limit=' + lim + '&autocomplete=1&lat=' + CFG.center.lat + '&lon=' + CFG.center.lon, { signal: ctl.signal })
      .then(function (r) { clearTimeout(t); if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { return j.features || []; })
      .catch(function () { clearTimeout(t); return null; });
  }
  /* Saisie qui commence par un chiffre = adresse avec numéro ; sinon = recherche de rue (le numéro est facultatif) */
  function lookup(v) {
    var street = !/^\s*\d/.test(v);
    return geo(v, street ? 'street' : 'housenumber', street ? 20 : 10).then(function (r) {
      if (r === null) return null;
      var seen = {}, out = [], hors = 0;
      r.forEach(function (f) {
        var p = f.properties || {};
        if (!p.label || seen[p.label]) return;
        seen[p.label] = 1;
        if (!inZone(f)) { hors++; return; }
        out.push({ label: p.label, score: p.score || 0, street: p.type === 'street' });
      });
      out.sort(function (a, b) { return b.score - a.score; });
      out = out.slice(0, 6);
      out.hors = hors;
      return out;
    });
  }

  function fullAddr() { return (S.num ? S.num + ' ' : '') + S.addr; }

  function horsMsg() { return 'Cette adresse est hors de notre zone d’intervention (' + zoneTxt() + '). Appelez-nous au ' + CFG.phoneLabel + '.'; }

  function vAddr() {
    view.innerHTML = '<h1>À quelle adresse ?</h1><p class="rdv-sub">Intervention à Toulouse et alentours (' + e(zoneTxt()) + '). Déplacement inclus dans un rayon de 5 km.</p>' +
      '<label class="rdv-label" for="rdv-a">Rue ou adresse *</label><p class="rdv-ex">Exemple : rue de Metz, ou 12 rue Alsace-Lorraine</p>' +
      '<div class="rdv-ac"><input class="rdv-input" id="rdv-a" autocomplete="off" autocapitalize="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="rdv-lst" value="' + e(S.addr) + '" placeholder="Tapez le nom de la rue, puis choisissez dans la liste"><div class="rdv-lst" id="rdv-lst" role="listbox" hidden></div></div>' +
      '<div id="rdv-nw" hidden><label class="rdv-label" for="rdv-n">Numéro (facultatif)</label><input class="rdv-input" id="rdv-n" autocomplete="off" maxlength="8" style="max-width:9rem" placeholder="Ex. : 5 ou 12 bis"><p class="rdv-note">Conseil : indiquez le numéro pour gagner du temps. Vous pouvez continuer sans, nous vous le demanderons au rappel.</p></div>' +
      '<div class="rdv-hint" id="rdv-st"></div><div class="rdv-err" id="rdv-er" hidden></div><button type="button" class="rdv-btn" id="rdv-ok">Continuer</button>';
    var inp = $('a'), lst = $('lst'), st = $('st'), er = $('er'), nw = $('nw'), nin = $('n'), items = [], act = -1, timer, seq = 0;
    function showNum() { nin.value = S.num; nw.hidden = false; }
    function hideNum() { nw.hidden = true; nin.value = ''; }
    if (S.addrOk && S.street) showNum();

    function setErr(m) { er.textContent = m || ''; er.hidden = !m; inp.classList.toggle('bad', !!m); }
    function show() {
      lst.hidden = !items.length;
      inp.setAttribute('aria-expanded', items.length ? 'true' : 'false');
      lst.innerHTML = items.map(function (x, i) {
        return '<button type="button" role="option" data-i="' + i + '" class="' + (i === act ? 'act' : '') + '">' + e(x.label) + '</button>';
      }).join('');
      lst.querySelectorAll('button').forEach(function (b) { b.onmousedown = function (ev) { ev.preventDefault(); pick(+b.dataset.i); }; });
    }
    function pick(i) { S.addr = items[i].label; S.addrOk = true; S.street = !!items[i].street; S.num = ''; inp.value = S.addr; items = []; act = -1; show(); st.textContent = ''; setErr(''); if (S.street) { showNum(); nin.focus(); } else hideNum(); }
    function run(v) {
      var my = ++seq;
      return lookup(v).then(function (r) {
        if (my !== seq) return 'stale';
        S.api = r === null ? 'down' : 'ok'; items = r || []; act = -1; show();
        st.textContent = r === null ? 'Vérification des adresses indisponible : votre saisie sera acceptée telle quelle.' : (items.length ? '' : (r.hors ? horsMsg() : 'Aucune adresse trouvée ' + zoneTxt() + '.'));
        return r;
      });
    }
    inp.oninput = function () {
      S.addrOk = false; S.street = false; S.num = ''; hideNum(); S.addr = inp.value; setErr(''); clearTimeout(timer);
      var v = inp.value.trim();
      if (v.length < 3) { seq++; items = []; show(); st.textContent = ''; return; }
      timer = setTimeout(function () { run(v); }, 300);
    };
    inp.onkeydown = function (ev) {
      if (ev.key === 'ArrowDown' && items.length) { ev.preventDefault(); act = (act + 1) % items.length; show(); }
      else if (ev.key === 'ArrowUp' && items.length) { ev.preventDefault(); act = (act <= 0 ? items.length : act) - 1; show(); }
      else if (ev.key === 'Enter' && items.length) { ev.preventDefault(); pick(act >= 0 ? act : 0); }
      else if (ev.key === 'Escape' && items.length) { ev.stopPropagation(); items = []; show(); }
    };
    $('ok').onclick = function () {
      clearTimeout(timer);
      var v = inp.value.trim();
      if (S.addrOk && v === S.addr) {
        if (S.street) {
          var nv = nin.value.trim();
          if (nv && !/^\d{1,4}\s?(?:bis|ter|quater|[a-z])?$/i.test(nv)) { setErr('Numéro non reconnu (exemple : 5 ou 12 bis). Vous pouvez aussi le laisser vide.'); return; }
          S.num = nv; S.addrVerified = !!nv;
        } else { S.num = ''; S.addrVerified = true; }
        next(); return;
      }
      S.addrOk = false;
      if (!v) { setErr('Indiquez l’adresse de l’intervention.'); return; }
      run(v).then(function (r) {
        if (r === 'stale') return;
        if (r === null) { S.addr = v; S.num = ''; S.street = false; S.addrVerified = false; next(); return; }
        if (r.length) { setErr('Choisissez votre adresse dans la liste proposée.'); return; }
        setErr(r.hors ? horsMsg() : 'Adresse introuvable ' + zoneTxt() + '. Vérifiez l’orthographe ou appelez-nous.');
      });
    };
  }

  /* ---------- Étape 3 : créneau ---------- */
  function vWhen() {
    var today = nowH(), hasToday = today < CFG.slotTo;
    if (!hasToday && S.day === 0) S.day = 1;
    view.innerHTML = '<h1>Pour quand ?</h1><p class="rdv-sub">Tout de suite, ou à l’heure qui vous arrange.</p>' +
      '<button type="button" class="rdv-opt rdv-opt--asap" id="rdv-asap"><div><b>Le plus tôt possible</b><span>Dès que la serrurière est disponible</span></div></button>' +
      '<p class="rdv-sub rdv-sub--or">Ou choisissez un créneau</p>' +
      '<div class="rdv-tabs">' + (function () {
        var t = '';
        for (var d = 0; d < CFG.daysAhead; d++) {
          t += '<button type="button" class="rdv-tab' + (S.day === d ? ' on' : '') + '" data-d="' + d + '"' + (d === 0 && !hasToday ? ' disabled' : '') + '>' + dayLabel(d) + '</button>';
        }
        return t;
      })() + '</div>' +
      '<div class="rdv-grid">' + (function () {
        var h = '';
        for (var x = CFG.slotFrom; x <= CFG.slotTo; x++) {
          var dis = S.day === 0 && x <= today;
          h += '<button type="button" class="rdv-slot" data-h="' + x + '"' + (dis ? ' disabled' : '') + '>' + x + 'h</button>';
        }
        return h;
      })() + '</div>';
    $('asap').onclick = function () { S.asap = true; S.hour = null; next(); };
    view.querySelectorAll('.rdv-tab').forEach(function (b) { b.onclick = function () { S.day = +b.dataset.d; vWhen(); }; });
    view.querySelectorAll('.rdv-slot').forEach(function (b) { b.onclick = function () { S.asap = false; S.hour = +b.dataset.h; next(); }; });
  }

  /* ---------- Étape 4 : devis, coordonnées, envoi ---------- */
  var NAME = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’ -]*[A-Za-zÀ-ÖØ-öø-ÿ]$/;
  function phone(v) { return v.replace(/[\s.\-()]/g, '').replace(/^(\+33|0033)/, '0'); }
  var CHECK = {
    c: function (v) { return v.length >= 5 ? '' : 'Merci de donner quelques précisions (5 caractères minimum).'; },
    p: function (v) { return NAME.test(v) ? '' : 'Prénom : lettres uniquement, 2 caractères minimum.'; },
    n: function (v) { return NAME.test(v) ? '' : 'Nom : lettres uniquement, 2 caractères minimum.'; },
    t: function (v) { return /^0[1-9]\d{8}$/.test(phone(v)) ? '' : 'Numéro français à 10 chiffres, par exemple 06 12 34 56 78.'; },
    m: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Adresse e-mail invalide, par exemple nom@exemple.fr.'; }
  };
  function fld(id, label, ac, type) {
    return '<label class="rdv-label" for="rdv-' + id + '">' + label + '</label><input class="rdv-input" id="rdv-' + id + '" type="' + type + '" autocomplete="' + ac + '"' +
      (type === 'tel' ? ' inputmode="tel"' : '') + ' value="' + e(S.f[id]) + '"><div class="rdv-ferr" id="rdv-e_' + id + '" hidden></div>';
  }
  function check(id) {
    var el = $(id), v = el.value.trim(), m = v ? CHECK[id](v) : 'Ce champ est obligatoire.', er = $('e_' + id);
    er.textContent = m; er.hidden = !m; el.classList.toggle('bad', !!m); el.setAttribute('aria-invalid', m ? 'true' : 'false');
    if (!m && id === 't') el.value = phone(v).replace(/(\d{2})(?=\d)/g, '$1 ');
    if (!m && id === 'm') el.value = v.toLowerCase();
    S.f[id] = el.value;
    return !m;
  }
  function checkRgpd() {
    var ok = $('rgpd').checked, er = $('e_rgpd');
    er.textContent = ok ? '' : 'Cochez cette case pour envoyer votre demande.'; er.hidden = ok;
    return ok;
  }

  function vQuote() {
    var urgent = S.sit.work !== null, f = S.f;
    var rows = '<div class="rdv-b"><span>Situation</span><span>' + e(S.sit.label) + '</span></div>' +
      '<div><span>Adresse</span><span>' + e(fullAddr()) + (S.addrVerified ? '' : ' (à confirmer)') + '</span></div>';
    var head;
    if (urgent) {
      var t = tier(), total = S.sit.work[t];
      rows += '<div><span>Quand</span><span>' + e(whenText()) + '</span></div><div><span>Tarif</span><span>' + e(CFG.tiers[t]) + '</span></div>';
      head = '<h1>Votre devis indicatif</h1><div class="rdv-recap">' + rows +
        '<div class="rdv-total"><span>Total net, déplacement inclus</span><span>dès ' + eur(total) + '</span></div>' +
        (S.sit.extra ? '<div class="rdv-small">' + e(S.sit.extra) + '</div>' : '') + '</div>' +
        '<p class="rdv-note">' + CFG.noteHtml + '</p>';
    } else {
      head = '<h1>Vos coordonnées</h1><div class="rdv-recap">' + rows + '</div>';
    }
    view.innerHTML = head +
      '<h2 class="rdv-h2">Personne à contacter</h2><p class="rdv-sub rdv-sub--tight">Nous vous rappelons pour confirmer avant de partir. Prénom, nom, téléphone et e-mail sont obligatoires.</p>' +
      '<div class="rdv-row"><div>' + fld('p', 'Prénom *', 'given-name', 'text') + '</div><div>' + fld('n', 'Nom *', 'family-name', 'text') + '</div></div>' +
      '<div class="rdv-row"><div>' + fld('t', 'Téléphone *', 'tel', 'tel') + '</div><div>' + fld('m', 'E-mail *', 'email', 'email') + '</div></div>' +
      (urgent
        ? '<label class="rdv-label" for="rdv-c">Précisions sur l’intervention' + (CFG.precisionsRequired ? ' *' : ' (facultatif)') + '</label><p class="rdv-ex">Deux lignes suffisent. Exemple : ' + e(S.sit.prec || '') + '</p><textarea class="rdv-input" id="rdv-c" rows="2" maxlength="' + CFG.precisionsMax + '">' + e(f.c) + '</textarea><div class="rdv-cnt" id="rdv-cnt">' + f.c.length + ' / ' + CFG.precisionsMax + '</div><div class="rdv-ferr" id="rdv-e_c" hidden></div>' + (CFG.photoHint ? '<p class="rdv-hint">' + e(CFG.photoHint) + ' <a class="rdv-wa" href="' + CFG.waUrl + '" target="_blank" rel="noopener" aria-label="WhatsApp 07 43 99 04 37"><i>' + CFG.waIcon + '</i>' + CFG.phoneLabel + '</a></p>' : '')
        : '<label class="rdv-label" for="rdv-c">Votre demande (facultatif)</label><textarea class="rdv-input" id="rdv-c" rows="3" maxlength="' + CFG.precisionsMax + '">' + e(f.c) + '</textarea><div class="rdv-cnt" id="rdv-cnt">' + f.c.length + ' / ' + CFG.precisionsMax + '</div>') +
      '<input type="checkbox" id="rdv-bot" class="rdv-bot" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="rdv-rgpd"><label class="rdv-check"><input type="checkbox" id="rdv-rgpd"' + (f.rgpd ? ' checked' : '') + '><span>J’accepte que mes données soient utilisées pour traiter ma demande, conformément à la <button type="button" class="rdv-link" id="rdv-pc">politique de confidentialité</button>. *</span></label><div class="rdv-ferr" id="rdv-e_rgpd" hidden></div></div>' +
      '<div class="rdv-err" id="rdv-send-err" hidden></div>' +
      '<button type="button" class="rdv-btn rdv-btn--go" id="rdv-go">' + (urgent ? 'Demander l’intervention' : 'Envoyer ma demande') + '</button>';

    var ids = ['p', 'n', 't', 'm'].concat(urgent && CFG.precisionsRequired ? ['c'] : []);
    ids.forEach(function (id) {
      var el = $(id);
      el.onblur = function () { check(id); };
      el.oninput = function () { S.f[id] = el.value; if (el.classList.contains('bad')) check(id); };
    });
    $('c').addEventListener('input', function () { S.f.c = this.value; $('cnt').textContent = this.value.length + ' / ' + CFG.precisionsMax; });
    $('rgpd').onchange = function () { S.f.rgpd = this.checked; if (this.checked) checkRgpd(); };
    $('pc').onclick = function () { if (window.openPolitiqueConfidentialite) window.openPolitiqueConfidentialite(); };

    $('go').onclick = function () {
      var bad = ids.filter(function (i) { return !check(i); });
      var okR = checkRgpd();
      if (bad.length) { $(bad[0]).focus(); return; }
      if (!okR) { $('rgpd').focus(); return; }
      send(urgent);
    };
  }

  function send(urgent) {
    var btn = $('go'), er = $('send-err'), label = btn.textContent;
    er.hidden = true; btn.disabled = true; btn.textContent = 'Envoi en cours…';
    var fd = new FormData(), t = urgent ? tier() : null;
    fd.append('access_key', CFG.accessKey);
    fd.append('subject', CFG.subject);
    fd.append('from_name', CFG.fromName);
    if ($('bot').checked) fd.append('botcheck', 'on');
    fd.append('situation', S.sit.label);
    fd.append('adresse', fullAddr() + (S.addrVerified ? '' : ' (à confirmer)'));
    if (urgent) {
      fd.append('creneau', whenText() + ' (tarif ' + CFG.tiers[t].toLowerCase() + ')');
      fd.append('prix_indicatif', 'dès ' + eur(S.sit.work[t]) + ' net, TVA non applicable');
    }
    fd.append('prenom', $('p').value.trim());
    fd.append('nom', $('n').value.trim());
    fd.append('telephone', phone($('t').value.trim()));
    fd.append('email', $('m').value.trim());
    fd.append('precisions', $('c').value.trim() || '(non renseigné)');
    fd.append('rgpd', 'accepté');

    function fail() {
      btn.disabled = false; btn.textContent = label;
      er.innerHTML = 'L’envoi a échoué. Réessayez, ou appelez le <a href="' + CFG.phoneHref + '">' + CFG.phoneLabel + '</a>.';
      er.hidden = false;
    }
    fetch(CFG.endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: fd })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.success) { S.flow[S.i] = 'done'; render(); } else fail(); })
      .catch(fail);
  }

  function vDone() {
    view.innerHTML = '<h1>Demande envoyée</h1><p class="rdv-sub">' + e(CFG.confirmText) + '</p>' +
      '<button type="button" class="rdv-btn" id="rdv-fin">Fermer</button>' +
      '<button type="button" class="rdv-btn rdv-btn--ghost" id="rdv-again">Nouvelle demande</button>';
    $('fin').onclick = function () { close(); };
    $('again').onclick = function () { init(); render(); };
  }

  init();
  render();
})();
