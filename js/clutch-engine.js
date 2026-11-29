// Moteur du combat « line-up » de Clutch TCG : partagé par le navigateur (mode démo / entraînement)
// et par le serveur (fonction « pvp »). Aucune dépendance : les cartes viennent de clutch-data.js / .json.
//
// Règles :
// - chaque deck = 5 joueurs (le line-up, tous sur le terrain dès le départ) ;
// - chaque joueur a 1 à 3 lignes : des capacités (avec recharge) et des passifs ; à ton tour, tu lances
//   toutes les capacités prêtes que tu veux, dans l'ordre que tu veux ;
// - tu gagnes de la Hype à chaque tour ; tous les 2 tours la Boutique te propose 3 cartes au hasard parmi
//   tes cartes non-joueur (collection), de plus en plus rares au fil du match : effets immédiats, terrain (map),
//   club (passif d'équipe), objets (attachés à un joueur) ;
// - synergies : plusieurs joueurs du même jeu / de la même famille / du même club se renforcent ;
// - tu gagnes quand les 5 joueurs adverses sont éliminés ; à partir de la manche OT, Prolongation.
(function (root) {
  'use strict';
  const DEFS = {}; (root.CLUTCH_CARDS || []).forEach(function (d) { DEFS[d.id] = d; });
  const CLUBS = root.CLUTCH_CLUBS || {};
  const LINEUP = 5, RESERVE = 0, SHOP_EVERY = 2, FIRST_ACTS = (root.CLUTCH_FIRST_ACTS != null ? root.CLUTCH_FIRST_ACTS : 99), OFFERS = 3, KO_HYPE = 3, SECOND_HYPE = 2, OT = 10, MAX_TURNS = 60, REROLL = 1;
  // Éléments : lancer une capacité donne +1 charge de son élément à l'équipe ; chaque charge ajoute +CH_K
  // aux dégâts / soins / armure des capacités de cet élément (+CH_K/2 en zone ou en coups multiples).
  // Un élément n'a pas d'effet propre : il sert seulement à cumuler les charges.
  const EL = ['aim', 'rush', 'tac', 'mental', 'clutch'], CH_K = 2, CH_MAX = 999;
  const ELN = { aim: 'Aim', rush: 'Rush', tac: 'Tactique', mental: 'Mental', clutch: 'Clutch' };
  const KWN = { taunt: 'Provocation', shield: 'Bouclier', stealth: 'Camouflage', wind: 'Double frappe', life: 'Vol de vie', init: 'Initiative' };
  const KWTIP = {
    taunt: 'Les dégâts adverses sur une cible doivent le viser en premier.', shield: 'Annule entièrement les prochains dégâts reçus.',
    stealth: 'Ne peut pas être ciblé tant qu\'il n\'a pas agi.', wind: 'Ses coups sur une cible la touchent deux fois (60 % chacun) : idéal contre les Boucliers.',
    life: 'Se soigne de la moitié des dégâts qu\'il inflige.', init: 'Toutes ses capacités sont prêtes dès le premier tour.',
  };
  const GN = { CS: 'CS', LoL: 'LoL', Dota: 'Dota', Val: 'Valorant', CoD: 'CoD', RL: 'Rocket League', SC2: 'StarCraft II', BW: 'Brood War',
    WC3: 'Warcraft III', OW: 'Overwatch', FN: 'Fortnite', Quake: 'Quake', Halo: 'Halo', R6: 'Rainbow Six', Smash: 'Smash',
    SF: 'Street Fighter', FGC: 'jeux de combat', Tekken: 'Tekken', Multi: 'multi-jeux' };
  const FN = { FPS: 'FPS', MOBA: 'MOBA', RTS: 'Stratégie', COMBAT: 'Combat', SPORT: 'Rocket League', MULTI: 'multi-jeux' };
  const D = function (m) { return DEFS[m.c]; };

  // ---------- hasard reproductible ----------
  function rnd(st) { let t = (st.rng = (st.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function pick(st, a) { return a.length ? a[Math.floor(rnd(st) * a.length)] : null; }

  // ---------- filtres : '*', 'J', famille, jeu, 'club:X', 'id:N', 'kw:taunt', combinés par '&' ----------
  function test1(t, d, m) {
    if (t === '*' || t === 'J') return true;
    if (t.indexOf('club:') === 0) return (d.tags || []).indexOf(t) >= 0;
    if (t.indexOf('id:') === 0) return d.id === +t.slice(3);
    if (t.indexOf('kw:') === 0) return !!(m && m.kw && m.kw[t.slice(3)]);
    return d.fam === t || d.g === t;
  }
  function match(f, cid, m) { const d = DEFS[cid]; return !!d && String(f || '*').split('&').every(function (t) { return test1(t, d, m); }); }

  // ---------- textes ----------
  function fLabel(f, sing) {
    const parts = String(f || '*').split('&').filter(function (t) { return t !== 'J' && t !== '*'; });
    if (!parts.length) return sing ? 'joueur' : 'joueurs';
    const q = parts.map(function (t) {
      if (t.indexOf('club:') === 0) return CLUBS[t.slice(5)] || t.slice(5);
      if (t.indexOf('id:') === 0) return root.CLUTCH_NAMES ? root.CLUTCH_NAMES[+t.slice(3)] : '#' + t.slice(3);
      if (t.indexOf('kw:') === 0) return 'avec ' + KWN[t.slice(3)];
      return FN[t] || GN[t] || t;
    });
    if (parts[0].indexOf('id:') === 0) return q.join(' ');
    return (sing ? 'joueur ' : 'joueurs ') + q.join(' ');
  }
  function stat(a, h) { const s = []; if (a) s.push((a > 0 ? '+' : '') + a + ' dégâts'); if (h) s.push((h > 0 ? '+' : '') + h + ' PV'); return s.join(' et '); }
  function tgtText(t, f, sing) {
    const grp = f ? fLabel(f) : 'joueurs';
    return {
      enemy: 'un ennemi', ally: 'un allié', self: 'lui-même', allEnemy: 'tous les ennemis', allAlly: 'tous tes ' + grp,
      randEnemy: 'un ennemi au hasard', randAlly: 'un allié au hasard', lowEnemy: 'l\'ennemi le plus faible', lowAlly: 'ton joueur le plus blessé',
      all: 'tous les joueurs (des deux équipes)',
    }[t] || t;
  }
  function opText(e) {
    const T = tgtText(e.t, e.f);
    switch (e.o) {
      case 'dmg': return 'Inflige ' + e.n + ' dégâts à ' + T + (e.times > 1 ? ', ' + e.times + ' fois' : '');
      case 'heal': return e.t === 'self' ? 'Se soigne de ' + e.n + ' PV' : 'Soigne ' + T + ' de ' + e.n + ' PV';
      case 'buff': return e.t === 'self' ? 'Gagne ' + stat(e.a, e.h) : 'Donne ' + stat(e.a, e.h) + ' à ' + T;
      case 'kw': return e.t === 'self' ? 'Gagne ' + KWN[e.k] : 'Donne ' + KWN[e.k] + ' à ' + T;
      case 'freeze': return 'Met ' + T + ' en Timeout (ses capacités sont bloquées à son prochain tour)';
      case 'silence': return 'Réduit ' + T + ' au silence (il perd ses mots-clés et ses passifs)';
      case 'arm': return e.t === 'self' ? 'Gagne ' + e.n + ' d\'armure' : 'Donne ' + e.n + ' d\'armure à ' + T;
      case 'hype': return '+' + e.n + ' Hype';
      case 'charge': return '+' + e.n + ' charge' + (e.n > 1 ? 's' : '') + ' ' + (e.el === 'own' ? 'de son élément' : ELN[e.el]);
      case 'inc': return '+' + e.n + ' Hype à chaque tour';
      case 'cdr': return (e.n >= 5 ? 'Recharge entièrement les capacités de ' : 'Avance de ' + e.n + ' tour' + (e.n > 1 ? 's' : '') + ' les capacités de ') + T;
      case 'exe': return 'Élimine un ennemi qui a ' + e.n + ' PV ou moins, sinon lui inflige ' + e.d + ' dégâts';
      case 'duel': return 'Duel : inflige ' + e.n + ' dégâts à un ennemi, qui riposte avec ' + Math.round(e.n / 3);
      case 'revive': return 'Ramène ' + (e.n > 1 ? e.n + ' joueurs éliminés' : 'un joueur éliminé') + ' avec ' + e.pct + ' % de ses PV';
      case 'buffPer': return 'Gagne ' + stat(e.a, e.h) + ' par ' + fLabel(e.f, true) + ' de ton line-up';
      case 'stat': return e.f ? stat(e.a, e.h) + ' de plus si c\'est un ' + fLabel(e.f, true) : stat(e.a, e.h);
    }
    return e.o;
  }
  function sentence(list) { return list.filter(Boolean).map(function (s, i) { return i ? s.charAt(0).toLowerCase() + s.slice(1) : s; }).join(', puis ') + '.'; }
  function pasText(x, where) {
    switch (x.w) {
      case 'aura': return where === 'map' ? 'Les ' + fLabel(x.f) + ' (des deux équipes) ont ' + stat(x.a, x.h) + '.'
        : (where === 'club' ? 'Tes ' : where === 'obj' ? 'Les autres ' : 'Tes autres ') + fLabel(x.f) + ' ont ' + stat(x.a, x.h) + '.';
      case 'solo': return 'Solo : ' + stat(x.a, x.h) + ' si aucun autre joueur de son jeu dans ton line-up.';
      case 'cond': return stat(x.a, x.h) + ' si ton line-up a un ' + (x.f.indexOf('id:') === 0 ? '' : 'autre ') + fLabel(x.f, true) + '.';
      case 'hurt': return stat(x.a, x.h) + ' quand il a moins de la moitié de ses PV.';
      case 'start': return (where === 'map' ? 'Au début de chaque tour, pour le joueur dont c\'est le tour : ' : 'Au début de ton tour : ') + sentence(x.fx.map(opText)).replace(/^./, function (c) { return c.toLowerCase(); });
      case 'death': return 'Quand il est éliminé : ' + sentence(x.fx.map(opText)).replace(/^./, function (c) { return c.toLowerCase(); });
      case 'stat': return stat(x.a, x.h) + '.';
      case 'mult': return 'Multiplie par ' + x.x + ' tous les dégâts qu\'il inflige.';
      case 'haste': return 'Ses capacités se rechargent un tour plus vite.';
      case 'kill': return 'Quand il élimine un ennemi : ' + sentence(x.fx.map(opText)).replace(/^./, function (c) { return c.toLowerCase(); }).replace('recharge entièrement les capacités de lui-même', 'toutes ses capacités sont rechargées');
      case 'grow': return 'Chaque capacité lancée lui donne +' + x.a + ' dégâts jusqu\'à la fin du match.';
      case 'kw': return 'Gagne ' + KWN[x.k] + ' : ' + KWTIP[x.k].charAt(0).toLowerCase() + KWTIP[x.k].slice(1);
    }
    return '';
  }
  function capText(cap) { return sentence(cap.fx.map(opText)); }
  function cardText(cid) {
    const d = DEFS[cid]; if (!d) return '';
    if (d.k === 'U') return d.ab ? 'Capacité « ' + d.ab.n + ' » (recharge ' + d.ab.cd + ') : ' + capText(d.ab) : pasText(d.pas);
    if (d.k === 'J') return (d.pas || []).map(function (x) { return pasText(x); }).join(' ');
    if (d.m === 'act') return sentence(d.fx.map(opText));
    if (d.m === 'obj') return 'Objet à équiper : ' + d.fx.map(function (x) { return x.w ? pasText(x, 'obj') : x.o === 'kw' ? 'gagne ' + KWN[x.k] : opText(x); }).join(' ; ') + '.';
    return (d.m === 'map' ? 'Terrain : ' : 'Club : ') + d.fx.map(function (x) { return pasText(x, d.m); }).join(' ');
  }
  const MTYPE = { act: 'Action', map: 'Terrain', club: 'Club', obj: 'Objet' };
  // Résumé court d'une capacité pour sa ligne sur la carte : { i: icône, v: valeur }
  function abBrief(ab) {
    const e = ab.fx[0], x = ab.fx.find(function (f) { return f.o === 'dmg' || f.o === 'duel' || f.o === 'exe'; }) || e;
    if (x.o === 'dmg' || x.o === 'duel') return { i: 'dmg', v: x.n + (x.times > 1 ? '×' + x.times : '') + (x.t === 'allEnemy' || x.t === 'all' ? ' zone' : '') };
    if (x.o === 'exe') return { i: 'dmg', v: x.d };
    if (x.o === 'heal') return { i: 'heal', v: '+' + x.n };
    if (x.o === 'arm') return { i: 'arm', v: x.n };
    if (x.o === 'buff' || x.o === 'buffPer') return { i: 'buff', v: '+' + (x.a || x.h) };
    if (x.o === 'freeze') return { i: 'ctrl', v: 'Timeout' };
    if (x.o === 'silence') return { i: 'ctrl', v: 'Silence' };
    if (x.o === 'kw') return { i: 'buff', v: KWN[x.k] };
    if (x.o === 'hype') return { i: 'hype', v: '+' + x.n };
    if (x.o === 'cdr') return { i: 'buff', v: '⟳−' + x.n };
    return { i: 'buff', v: '' };
  }

  // ---------- synergies ----------
  function synergies(ids) {
    const J = ids.map(function (c) { return DEFS[c]; }).filter(function (d) { return d && d.k === 'J'; });
    const out = [], by = function (key) { const g = {}; J.forEach(function (d) { (key(d) || []).forEach(function (k) { (g[k] = g[k] || []).push(d.id); }); }); return g; };
    const games = by(function (d) { return [d.g]; });
    Object.keys(games).forEach(function (g) {
      const n = games[g].length; if (n < 2) return;
      const b = n >= 5 ? [10, 150] : n >= 4 ? [10, 120] : n >= 3 ? [5, 60] : [0, 60];
      out.push({ k: 'g', l: n + ' joueurs ' + (GN[g] || g), a: b[0], h: b[1], ids: games[g] });
    });
    const fams = by(function (d) { return [d.fam]; });
    Object.keys(fams).forEach(function (f) {
      const n = fams[f].length; if (n < 3) return;
      if (fams[f].every(function (id) { return DEFS[id].g === DEFS[fams[f][0]].g; })) return;   // déjà compté par jeu
      const b = n >= 5 ? [10, 60] : [5, 0];
      out.push({ k: 'f', l: n + ' joueurs ' + (FN[f] || f), a: b[0], h: b[1], ids: fams[f] });
    });
    const clubs = by(function (d) { return (d.tags || []).filter(function (t) { return t.indexOf('club:') === 0; }); });
    const best = {};
    Object.keys(clubs).forEach(function (c) {
      const n = clubs[c].length; if (n < 2) return;
      const b = n >= 3 ? [10, 100] : [5, 60];
      clubs[c].forEach(function (id) { if (!best[id] || best[id].a < b[0]) best[id] = { c: c, n: n, a: b[0], h: b[1] }; });
    });
    const grp = {};
    Object.keys(best).forEach(function (id) { const b = best[id]; (grp[b.c] = grp[b.c] || { k: 'c', l: b.n + ' joueurs ' + (CLUBS[b.c.slice(5)] || b.c), a: b.a, h: b.h, ids: [] }).ids.push(+id); });
    Object.keys(grp).forEach(function (c) { out.push(grp[c]); });
    return out;
  }

  // ---------- état ----------
  function unitOf(st, p, c, i) {
    const d = DEFS[c], kw = {};
    (d.kw || []).forEach(function (k) { kw[k] = true; });
    return { u: ++st.uid, c: c, o: p, i: i, dmg: 0, da: 0, dh: 0, arm: 0, kw: kw, sil: false, frz: 0, out: false, cds: d.ab.map(function (a) { return kw.init ? 0 : a.cd; }), dead: false, obj: null, sa: 0, sh: 0,
      abl: d.ab.map(function (a) { return Object.assign({}, a); }), pasl: (d.pas || []).map(function (x) { return Object.assign({}, x); }), up: [] };
  }
  function split(deck) {
    const J = [], M = [];
    (deck || []).forEach(function (c) { const d = DEFS[c]; if (!d) return; (d.k === 'J' ? J : M).push(c); });
    return { J: J, M: M };
  }
  function defaultPool(rarOk) { return Object.keys(DEFS).map(Number).filter(function (id) { return DEFS[id].k === 'M' && (rarOk || 'CP').indexOf(DEFS[id].r) >= 0; }); }
  function newMatch(deckA, deckB, opts) {
    opts = opts || {};
    const st = { v: 4, rng: (opts.seed >>> 0) || 1, uid: 0, turn: 0, cur: 0, over: false, res: null, map: null, pl: [] };
    [deckA, deckB].forEach(function (deck, p) {
      const s = split(deck), pool = ((opts.pools || [])[p] || []).filter(function (id) { return DEFS[id] && DEFS[id].k === 'M'; });
      const pl = { name: (opts.names || [])[p] || (p ? 'Adversaire' : 'Toi'), line: [], pool: pool.length >= 3 ? pool : defaultPool(), offer: [], hype: 0, inc: 0, club: null, turns: 0, rr: 0, casts: 0, syn: synergies(s.J), ch: chZero() };
      s.J.slice(0, LINEUP).forEach(function (c, i) { pl.line.push(unitOf(st, p, c, i)); });
      pl.syn.forEach(function (x) { pl.line.forEach(function (m) { if (x.ids.indexOf(m.c) >= 0) { m.sa += x.a; m.sh += x.h; } }); });
      st.pl.push(pl);
    });
    st.first = st.cur = rnd(st) < .5 ? 0 : 1;
    st.pl[1 - st.first].hype = SECOND_HYPE;
    const ev = [{ t: 'start', first: st.first }];
    startTurn(st, st.first, ev);
    st.ev0 = ev;
    return st;
  }

  function chZero() { const o = {}; EL.forEach(function (e) { o[e] = 0; }); return o; }
  // bonus par charge : plus il y a de joueurs de cet élément dans ton line-up, plus les charges montent vite, donc moins chacune rapporte
  const CH_PER = [0, 3, 2, 1.5, 1.25, 1];
  function elCount(st, p, el) { return st.pl[p].line.filter(function (m) { return D(m).el === el; }).length; }
  function perCh(st, p, el) { return CH_PER[Math.min(5, Math.max(1, elCount(st, p, el)))]; }
  function chOf(st, p, el) { const c = st.pl[p].ch; return el && c ? (c[el] || 0) * perCh(st, p, el) / 2 : 0; }
  function addCh(st, p, el, n, ev) { const pl = st.pl[p]; if (!pl.ch) pl.ch = chZero(); if (!el || !(el in pl.ch) || !n) return; n = Math.min(n, CH_MAX - pl.ch[el]); if (n <= 0) return; pl.ch[el] += n; ev.push({ t: 'charge', p: p, el: el, n: n }); }
  // ---------- stats ----------
  function alive(st, p) { return st.pl[p].line.filter(function (m) { return !m.dead; }); }
  function bonus(st, m) {
    const d = D(m), pl = st.pl[m.o]; let a = m.sa + m.da, h = m.sh + m.dh;
    if (!m.sil) m.pasl.forEach(function (x) {
      if (x.w === 'stat') { a += x.a || 0; h += x.h || 0; }
      if (x.w === 'solo' && !pl.line.some(function (o) { return o !== m && D(o).g === d.g; })) { a += x.a; h += x.h; }
      if (x.w === 'cond' && pl.line.some(function (o) { return o !== m && !o.dead && match(x.f, o.c, o); })) { a += x.a; h += x.h; }
    });
    pl.line.forEach(function (o) {
      if (o === m || o.dead) return;
      if (!o.sil) o.pasl.forEach(function (x) { if (x.w === 'aura' && match(x.f, m.c, m)) { a += x.a; h += x.h; } });
      if (o.obj) DEFS[o.obj].fx.forEach(function (x) { if (x.w === 'aura' && match(x.f, m.c, m)) { a += x.a; h += x.h; } });
    });
    if (pl.club) DEFS[pl.club].fx.forEach(function (x) { if (x.w === 'aura' && match(x.f, m.c, m)) { a += x.a; h += x.h; } });
    if (st.map) DEFS[st.map.c].fx.forEach(function (x) { if (x.w === 'aura' && match(x.f, m.c, m)) { a += x.a; h += x.h; } });
    if (m.obj) DEFS[m.obj].fx.forEach(function (x) { if (x.o === 'stat' && (!x.f || match(x.f, m.c, m))) { a += x.a; h += x.h; } });
    return [a, h];
  }
  function maxHpOf(st, m) { return Math.max(1, D(m).pv + bonus(st, m)[1]); }
  function hurtOn(st, m) { return !m.sil && m.pasl.some(function (x) { return x.w === 'hurt'; }) && (maxHpOf(st, m) - m.dmg) * 2 < maxHpOf(st, m); }
  function multOf(m) { let x = 1; if (!m.sil) m.pasl.forEach(function (p) { if (p.w === 'mult') x *= p.x; }); return x; }
  function hasPas(m, w) { return !m.sil && m.pasl.some(function (p) { return p.w === w; }); }
  // bonus de dégâts du joueur (synergies, auras, objets, buffs…) ajouté à ses capacités de dégâts
  function atkOf(st, m) {
    let a = bonus(st, m)[0];
    if (hurtOn(st, m)) m.pasl.forEach(function (x) { if (x.w === 'hurt') a += x.a; });
    return a;
  }
  function hpOf(st, m) { return maxHpOf(st, m) - m.dmg; }
  function findU(st, u) { for (let p = 0; p < 2; p++) { const m = st.pl[p].line.find(function (x) { return x.u === u; }); if (m) return m; } return null; }

  // ---------- dégâts, soins ----------
  function damage(st, m, n, ev, src) {
    if (!m || m.dead || n <= 0) return 0;
    if (m.kw.shield) { m.kw.shield = false; ev.push({ t: 'shield', u: m.u }); return 0; }
    const a = Math.min(m.arm, n); m.arm -= a; n -= a; m.dmg += n; if (src != null) m.hit = src;
    ev.push({ t: 'dmg', u: m.u, n: n, arm: a, src: src });
    return n + a;
  }
  function heal(st, m, n, ev) {
    if (!m || m.dead) return;
    const k = Math.min(n, m.dmg); if (k <= 0) return; m.dmg -= k; ev.push({ t: 'heal', u: m.u, n: k });
  }
  function resolve(st, ev) {
    for (let loop = 0; loop < 10; loop++) {
      const dying = [];
      st.pl.forEach(function (pl) { pl.line.forEach(function (m) { if (!m.dead && hpOf(st, m) <= 0) dying.push(m); }); });
      if (!dying.length) break;
      dying.forEach(function (m) {
        m.dead = true; m.arm = 0; ev.push({ t: 'die', u: m.u, c: m.c, o: m.o });
        st.pl[m.o].hype += KO_HYPE; ev.push({ t: 'hype', p: m.o, n: KO_HYPE, why: 'ko' });
      });
      dying.forEach(function (m) {
        const k = typeof m.hit === 'number' ? findU(st, m.hit) : null;
        if (k && k.o !== m.o && !k.dead && !k.sil) k.pasl.forEach(function (x) { if (x.w === 'kill') x.fx.forEach(function (e) { runOp(st, k.o, e, null, k, ev); }); });
      });
      dying.forEach(function (m) { if (!m.sil) m.pasl.forEach(function (x) { if (x.w === 'death') x.fx.forEach(function (e) { runOp(st, m.o, e, null, m, ev); }); }); });
    }
    // une aura perdue ne tue pas : on garde au moins 1 PV
    st.pl.forEach(function (pl) { pl.line.forEach(function (m) { if (!m.dead && hpOf(st, m) < 1) m.dmg = maxHpOf(st, m) - 1; }); });
    checkEnd(st, ev);
  }
  function checkEnd(st, ev) {
    if (st.over) return;
    const a = alive(st, 0).length, b = alive(st, 1).length;
    if (a && b && st.turn <= MAX_TURNS) return;
    st.over = true; st.res = { w: !a && !b ? null : !a ? 1 : !b ? 0 : null };
    ev.push({ t: 'end', w: st.res.w });
  }

  // ---------- cibles ----------
  const CHOICE = { enemy: 'e', ally: 'a' };
  function canTarget(st, p, m) { return m && !m.dead && (m.o === p || !m.kw.stealth); }
  function choiceOf(fx) { const e = fx.find(function (x) { return CHOICE[x.t]; }); return e ? CHOICE[e.t] : null; }
  function choiceTargets(st, p, kind, fx) {
    if (kind === 'e') {
      let l = alive(st, 1 - p).filter(function (m) { return canTarget(st, p, m); });
      const hurts = fx.some(function (e) { return e.t === 'enemy' && (e.o === 'dmg' || e.o === 'duel' || e.o === 'exe'); });
      const taunts = l.filter(function (m) { return m.kw.taunt; });
      if (hurts && taunts.length) l = taunts;
      return l.map(function (m) { return m.u; });
    }
    if (kind === 'a') return alive(st, p).map(function (m) { return m.u; });
    return null;
  }
  function autoTargets(st, p, e, self, tgt) {
    const foes = alive(st, 1 - p), mine = alive(st, p), f = e.f;
    const filt = function (l) { return f ? l.filter(function (m) { return match(f, m.c, m); }) : l; };
    switch (e.t) {
      case 'enemy': case 'ally': { const m = findU(st, tgt); return m && !m.dead ? [m] : []; }
      case 'self': return self && !self.dead ? [self] : [];
      case 'allEnemy': return filt(foes);
      case 'allAlly': return filt(mine);
      case 'all': return filt(mine.concat(foes));
      case 'randEnemy': { const l = foes.filter(function (m) { return !m.kw.stealth; }); const x = pick(st, l.length ? l : foes); return x ? [x] : []; }
      case 'randAlly': { const x = pick(st, filt(mine)); return x ? [x] : []; }
      case 'lowEnemy': { const l = foes.filter(function (m) { return !m.kw.stealth; }).sort(function (a, b) { return hpOf(st, a) - hpOf(st, b); }); return l.length ? [l[0]] : []; }
      case 'lowAlly': { const l = mine.slice().sort(function (a, b) { return (hpOf(st, a) / maxHpOf(st, a)) - (hpOf(st, b) / maxHpOf(st, b)); }); return l.length ? [l[0]] : []; }
    }
    return [];
  }
  function runOp(st, p, e, tgt, self, ev, el) {
    const pl = st.pl[p];
    switch (e.o) {
      case 'charge': addCh(st, p, e.el === 'own' ? (el || (self && D(self).el)) : e.el, e.n, ev); return;
      case 'hype': pl.hype += e.n; ev.push({ t: 'hype', p: p, n: e.n }); return;
      case 'inc': pl.inc += e.n; ev.push({ t: 'inc', p: p, n: e.n }); return;
      case 'buffPer': {
        if (!self) return; const k = pl.line.filter(function (o) { return !o.dead && match(e.f, o.c, o); }).length;
        self.da += e.a * k; self.dh += e.h * k; ev.push({ t: 'buff', u: self.u, a: e.a * k, h: e.h * k }); return;
      }
      case 'revive': {
        const dead = pl.line.filter(function (m) { return m.dead; }).slice(0, e.n);
        dead.forEach(function (m) { m.dead = false; m.kw = {}; (D(m).kw || []).forEach(function (k) { m.kw[k] = true; }); m.sil = false; m.frz = 0; m.out = true; m.arm = 0; m.cds = m.abl.map(function (a) { return a.cd; }); m.dmg = 0; m.dmg = Math.round(maxHpOf(st, m) * (1 - e.pct / 100)); ev.push({ t: 'revive', u: m.u }); });
        return;
      }
    }
    const times = e.times || 1;
    for (let k = 0; k < times; k++) {
      const list = autoTargets(st, p, e, self, tgt);
      const multi = list.length > 1 || e.t === 'allEnemy' || e.t === 'all';
      const eb = chOf(st, p, el) * (multi || times > 1 ? CH_K / 2 : CH_K);
      list.forEach(function (m) {
        switch (e.o) {
          case 'dmg': case 'duel': {
            if (!self) { damage(st, m, e.n + eb, ev, null); break; }
            const n = Math.max(0, Math.round((e.n + eb + (m.o !== self.o ? Math.round(atkOf(st, self) / (multi ? 2 : 1)) : 0)) * (m.o !== self.o ? multOf(self) : 1)));
            let dealt = 0;
            if (self.kw.wind && !multi && m.o !== self.o) { const h = Math.round(n * .6); dealt = damage(st, m, h, ev, self.u); if (!m.dead && hpOf(st, m) > 0) dealt += damage(st, m, h, ev, self.u); }
            else dealt = damage(st, m, n, ev, self.u);
            if (self.kw.life && m.o !== self.o) heal(st, self, Math.round(dealt / 2), ev);
            if (e.o === 'duel' && !m.dead && hpOf(st, m) > 0) damage(st, self, Math.round(e.n / 3), ev, m.u);
            break;
          }
          case 'heal': heal(st, m, e.n + eb, ev); break;
          case 'buff': m.da += e.a; m.dh += e.h; ev.push({ t: 'buff', u: m.u, a: e.a, h: e.h }); break;
          case 'kw': if (e.k === 'init') { m.cds = m.cds.map(function () { return 0; }); } else m.kw[e.k] = true; ev.push({ t: 'kw', u: m.u, k: e.k }); break;
          case 'freeze': m.frz = 1; ev.push({ t: 'freeze', u: m.u }); break;
          case 'silence': m.sil = true; m.kw = {}; ev.push({ t: 'silence', u: m.u }); break;
          case 'arm': m.arm += e.n + eb; ev.push({ t: 'arm', u: m.u, n: e.n + eb }); break;
          case 'cdr': m.cds = m.cds.map(function (c) { return Math.max(0, c - e.n); }); ev.push({ t: 'cdr', u: m.u, n: e.n }); break;
          case 'exe': if (hpOf(st, m) <= e.n) { m.dmg = maxHpOf(st, m); m.arm = 0; ev.push({ t: 'exe', u: m.u }); } else damage(st, m, e.d + eb, ev, self ? self.u : null); break;
        }
      });
      if (e.o === 'dmg' || e.o === 'duel' || e.o === 'exe') resolve(st, ev);
    }
  }
  function runFx(st, p, fx, tgt, self, ev, el) { fx.forEach(function (e) { if (!st.over) runOp(st, p, e, tgt, self, ev, el); }); resolve(st, ev); }

  // ---------- tours ----------
  function startTurn(st, p, ev) {
    const pl = st.pl[p];
    st.turn++; st.cur = p; pl.turns++; pl.rr = 0; pl.casts = 0;
    const round = Math.ceil(st.turn / 2);
    ev.push({ t: 'turn', p: p, turn: st.turn, round: round });
    const gain = Math.min(pl.turns, 3) + pl.inc;
    pl.hype += gain; ev.push({ t: 'hype', p: p, n: gain, why: 'tour' });
    pl.line.forEach(function (m) {
      if (m.dead) return;
      m.out = m.frz > 0; m.frz = 0;
      m.cds = m.cds.map(function (c) { return c > 0 ? c - 1 : 0; });
    });
    if (round >= OT) {
      const pct = 0.08 * (round - OT + 1);
      ev.push({ t: 'ot', round: round, pct: Math.round(pct * 100) });
      alive(st, p).forEach(function (m) { const n = Math.round(maxHpOf(st, m) * pct); m.dmg += n; ev.push({ t: 'dmg', u: m.u, n: n, arm: 0, src: 'ot' }); });
      resolve(st, ev); if (st.over) return;
    }
    const starts = [];
    pl.line.forEach(function (m) { if (!m.dead && !m.sil) m.pasl.forEach(function (x) { if (x.w === 'start') starts.push([x.fx, m]); }); });
    if (pl.club) DEFS[pl.club].fx.forEach(function (x) { if (x.w === 'start') starts.push([x.fx, null]); });
    if (st.map) DEFS[st.map.c].fx.forEach(function (x) { if (x.w === 'start') starts.push([x.fx, null]); });
    starts.forEach(function (s) { if (!st.over) runFx(st, p, s[0], null, s[1], ev); });
    if (st.over) return;
    pl.offer = []; pl.shop = false;
    if (pl.turns % SHOP_EVERY === 0) { deal(st, p, ev); pl.shop = pl.offer.length > 0; }
  }
  // Boutique : 3 cartes au hasard dans le pool du joueur ; la « chance » (son nombre de tours) rend les raretés plus fréquentes
  const RW = { C: [10, 0], P: [6, .3], E: [2.5, .5], L: [.6, .35], S: [.4, .3], G: [.2, .25] };
  const UPGS = Object.keys(DEFS).map(Number).filter(function (id) { return DEFS[id].k === 'U'; });
  function deal(st, p, ev) {
    const pl = st.pl[p], ch = pl.turns, out = [];
    for (let k = 0; k < OFFERS; k++) {
      // 2 chances sur 3 : une amélioration (équipement) ; sinon une carte non-joueur de ta collection
      const src = UPGS.length && (rnd(st) < .67 || !pl.pool.length) ? UPGS : pl.pool;
      const cand = src.filter(function (id) { return out.indexOf(id) < 0; }); if (!cand.length) break;
      const w = cand.map(function (id) { const r = RW[DEFS[id].r] || RW.C; return r[0] + r[1] * ch; });
      let x = rnd(st) * w.reduce(function (a, b) { return a + b; }, 0), i = 0;
      while (i < cand.length - 1 && x >= w[i]) { x -= w[i]; i++; }
      out.push(cand[i]);
    }
    pl.offer = out;
    ev.push({ t: 'offer', p: p, cards: out.slice() });
  }
  function endTurn(st, p, ev) {
    const pl = st.pl[p];
    pl.offer = []; pl.shop = false;
    pl.line.forEach(function (m) { m.out = false; });
    ev.push({ t: 'endturn', p: p });
    if (st.turn >= MAX_TURNS * 2) { st.over = true; st.res = { w: null }; ev.push({ t: 'end', w: null }); return; }
    startTurn(st, 1 - p, ev);
  }

  // ---------- actions ----------
  // {t:'cap', from, k, tgt} · {t:'buy', i, tgt} · {t:'reroll'} · {t:'end'}
  function canCast(st, p, m, k) {
    return m && m.o === p && !m.dead && !m.out && m.abl[k] && m.cds[k] === 0 && !st.pl[p].shop && !(st.turn === 1 && st.pl[p].casts >= FIRST_ACTS);
  }
  function capTargets(st, p, m, k) {
    if (!canCast(st, p, m, k)) return null;
    const fx = m.abl[k].fx, c = choiceOf(fx);
    if (!c) return [];
    return choiceTargets(st, p, c, fx);
  }
  function rowsOf(m) { return m.abl.length + m.pasl.length; }
  function buyTargets(st, p, c) {
    const d = DEFS[c];
    if (d.k === 'U' || d.m === 'obj') return alive(st, p).map(function (m) { return m.u; });
    if (d.m !== 'act') return [];
    const k = choiceOf(d.fx);
    if (!k) return [];
    return choiceTargets(st, p, k, d.fx);
  }
  function check(st, p, a) {
    if (!a || typeof a !== 'object') return 'Action inconnue.';
    if (st.over) return 'Le match est terminé.';
    if (st.cur !== p) return 'Ce n\'est pas ton tour.';
    const pl = st.pl[p];
    if (a.t === 'end') return null;
    if (a.t === 'shop') return pl.shop ? null : 'La boutique est fermée.';
    if (a.t === 'reroll') return !pl.shop ? 'La boutique est fermée.' : pl.hype < REROLL ? 'Pas assez de Hype.' : pl.rr >= 2 ? 'Deux relances maximum par tour.' : null;
    if (a.t === 'cap') {
      const m = findU(st, a.from), k = a.k | 0;
      if (!m || m.o !== p || m.dead || !m.abl[k]) return 'Capacité introuvable.';
      if (pl.shop) return 'Termine d\'abord la boutique (achète ou passe).';
      if (m.out) return 'Ce joueur est en Timeout ce tour-ci.';
      if (m.cds[k] > 0) return 'Capacité en recharge (' + m.cds[k] + ' tour' + (m.cds[k] > 1 ? 's' : '') + ').';
      if (st.turn === 1 && pl.casts >= FIRST_ACTS) return 'Échauffement : ' + FIRST_ACTS + ' capacités maximum au premier tour.';
      const tg = capTargets(st, p, m, k);
      if (tg.length && tg.indexOf(a.tgt) < 0) return 'Choisis une cible.';
      if (!tg.length && choiceOf(m.abl[k].fx)) return 'Aucune cible possible.';
      return null;
    }
    if (a.t === 'buy') {
      if (!pl.shop) return 'La boutique est fermée.';
      const c = pl.offer[a.i]; if (c == null) return 'Carte introuvable.';
      if (DEFS[c].prix > pl.hype) return 'Pas assez de Hype.';
      if (DEFS[c].k === 'U') {
        const m = findU(st, a.tgt); if (!m || m.o !== p || m.dead) return 'Choisis un de tes joueurs.';
        if (rowsOf(m) >= 3 && (a.slot == null || a.slot < 0 || a.slot >= rowsOf(m))) return 'Ce joueur a déjà 3 lignes : choisis celle à remplacer.';
        return null;
      }
      const tg = buyTargets(st, p, c);
      if (tg.length && tg.indexOf(a.tgt) < 0) return 'Choisis une cible.';
      if (!tg.length && (DEFS[c].m === 'obj' || choiceOf(DEFS[c].fx))) return 'Aucune cible possible.';
      if (DEFS[c].m === 'act' && DEFS[c].fx.some(function (e) { return e.o === 'revive'; }) && !pl.line.some(function (m) { return m.dead; })) return 'Aucun joueur à ramener.';
      return null;
    }
    return 'Action inconnue.';
  }
  function act(st, p, a) {
    const err = check(st, p, a); if (err) throw new Error(err);
    const ev = [], pl = st.pl[p];
    if (a.t === 'end') { endTurn(st, p, ev); return ev; }
    if (a.t === 'shop') { pl.shop = false; pl.offer = []; ev.push({ t: 'shopdone', p: p }); return ev; }
    if (a.t === 'reroll') {
      pl.hype -= REROLL; pl.rr++; pl.offer = [];
      ev.push({ t: 'reroll', p: p }); deal(st, p, ev); return ev;
    }
    if (a.t === 'cap') {
      const m = findU(st, a.from), k = a.k | 0, ab = m.abl[k];
      m.kw.stealth = false; m.cds[k] = hasPas(m, 'haste') ? Math.max(1, ab.cd - 1) : ab.cd; pl.casts++;
      ev.push({ t: 'cap', u: m.u, c: m.c, k: k, n: ab.n, atk: !!ab.atk, tgt: a.tgt });
      runFx(st, p, ab.fx, a.tgt, m, ev, ab.el);
      if (!st.over) {
        addCh(st, p, ab.el, 1, ev);
        if (!m.dead && !m.sil) m.pasl.forEach(function (x) { if (x.w === 'grow') { m.da += x.a; ev.push({ t: 'buff', u: m.u, a: x.a, h: 0 }); } });
      }
      return ev;
    }
    if (a.t === 'buy') {
      const c = pl.offer[a.i], d = DEFS[c];
      pl.hype -= d.prix; pl.offer.splice(a.i, 1);
      ev.push({ t: 'buy', p: p, c: c, m: d.k === 'U' ? 'up' : d.m, tgt: a.tgt });
      if (d.k === 'U') {
        const m = findU(st, a.tgt), full = rowsOf(m) >= 3;
        if (full) {          // remplace une ligne : les capacités d'abord, puis les passifs
          if (a.slot < m.abl.length) { m.abl.splice(a.slot, 1); m.cds.splice(a.slot, 1); } else m.pasl.splice(a.slot - m.abl.length, 1);
        }
        if (d.ab) { m.abl.push(Object.assign({}, d.ab, { up: c, el: D(m).el })); m.cds.push(0); }
        else { m.pasl.push(Object.assign({}, d.pas, { up: c })); if (d.pas.w === 'kw') m.kw[d.pas.k] = true; }
        m.up.push(c);
        ev.push({ t: 'up', u: m.u, c: c, slot: full ? a.slot : null }); resolve(st, ev); return ev;
      }
      if (d.m === 'act') runFx(st, p, d.fx, a.tgt, null, ev);
      else if (d.m === 'map') { st.map = { c: c, o: p }; ev.push({ t: 'map', p: p, c: c }); resolve(st, ev); }
      else if (d.m === 'club') { pl.club = c; ev.push({ t: 'club', p: p, c: c }); resolve(st, ev); }
      else if (d.m === 'obj') {
        const m = findU(st, a.tgt); m.obj = c;
        d.fx.forEach(function (x) { if (x.o === 'kw') m.kw[x.k] = true; });
        ev.push({ t: 'obj', u: m.u, c: c }); resolve(st, ev);
      }
      return ev;
    }
    return ev;
  }

  // ---------- ordinateur ----------
  function clone(st) { return JSON.parse(JSON.stringify(st)); }
  function unitVal(st, m) {
    if (m.dead) return 0;
    const ready = m.cds.reduce(function (s, c) { return s + (c === 0 ? 40 : 20 / (1 + c)); }, 0), pw = (D(m).atq + atkOf(st, m)) * multOf(m) + m.abl.length * 25 + (hasPas(m, 'haste') ? 60 : 0) + m.pasl.reduce(function (s, x) { return s + (x.w === 'start' ? 30 : 0); }, 0);
    return 250 + hpOf(st, m) + m.arm * .8 + pw * 3.2 + ready + (m.kw.shield ? pw * 1.2 + 80 : 0) + (m.kw.taunt ? 40 : 0) + (m.kw.wind ? pw * .6 : 0) + (m.kw.stealth ? 40 : 0) - (m.frz ? 80 : 0);
  }
  function evalFor(st, p) {
    if (st.over) return st.res.w === p ? 1e7 : st.res.w === 1 - p ? -1e7 : 0;
    let s = 0;
    st.pl[p].line.forEach(function (m) { s += unitVal(st, m); });
    st.pl[1 - p].line.forEach(function (m) { s -= unitVal(st, m) * 1.15; });
    s += st.pl[p].hype * 35 + st.pl[p].inc * 120;
    const ch = st.pl[p].ch || {};
    st.pl[p].line.forEach(function (m) { if (!m.dead) m.abl.forEach(function (ab) { if (ab.el) s += (ch[ab.el] || 0) * CH_K * 1.6 / ab.cd; }); });
    if (st.pl[p].club) s += 60; if (st.map && st.map.o === p) s += 20;
    return s;
  }
  function candidates(st, p) {
    const out = [], pl = st.pl[p];
    pl.offer.forEach(function (c, i) {
      if (DEFS[c].prix > pl.hype) return;
      const tg = buyTargets(st, p, c);
      (tg.length ? tg : [undefined]).forEach(function (t) {
        const m = t != null && findU(st, t);
        if (DEFS[c].k === 'U' && m && rowsOf(m) >= 3) { for (let r = 0; r < rowsOf(m); r++) out.push({ t: 'buy', i: i, tgt: t, slot: r }); }
        else out.push({ t: 'buy', i: i, tgt: t });
      });
    });
    pl.line.forEach(function (m) {
      m.abl.forEach(function (ab, k) {
        const ct = capTargets(st, p, m, k);
        if (ct) (ct.length ? ct : [undefined]).forEach(function (t) { out.push({ t: 'cap', from: m.u, k: k, tgt: t }); });
      });
    });
    return out.filter(function (a) { return !check(st, p, a); });
  }
  function aiStep(st, p) {
    if (st.over || st.cur !== p) return null;
    const base = evalFor(st, p); let best = null, bv = -Infinity;
    candidates(st, p).forEach(function (a) {
      const s = clone(st); try { act(s, p, a); } catch (e) { return; }
      let v = evalFor(s, p) - base;
      if (a.t === 'cap') v += 25;                                  // agir vaut mieux que ne rien faire
      if (a.t === 'buy' && DEFS[st.pl[p].offer[a.i]].m === 'act' && st.pl[p].hype - DEFS[st.pl[p].offer[a.i]].prix < 0) v -= 999;
      if (v > bv) { bv = v; best = a; }
    });
    if (best && bv > 0) return best;
    if (!check(st, p, { t: 'reroll' }) && st.pl[p].hype >= 5) return { t: 'reroll' };   // boutique décevante : on relance
    if (st.pl[p].shop) return { t: 'shop' };
    return { t: 'end' };
  }
  function aiTurn(st, p, viewFor) {
    const steps = [];
    for (let k = 0; k < 60 && !st.over && st.cur === p; k++) {
      const a = aiStep(st, p); if (!a) break;
      const ev = act(st, p, a);
      steps.push({ a: a, ev: ev, view: view(st, viewFor === undefined ? 1 - p : viewFor) });
      if (a.t === 'end') break;
    }
    return steps;
  }

  // ---------- vue envoyée à un joueur ----------
  function unitView(st, m, p) {
    const mine = m.o === p && st.cur === p && !st.over;
    const d = D(m), bonusDmg = atkOf(st, m);
    return { u: m.u, c: m.c, o: m.o, i: m.i, a: bonusDmg, h: Math.max(0, hpOf(st, m)), mh: maxHpOf(st, m), bh: d.pv, arm: m.arm,
      kw: Object.keys(m.kw).filter(function (k) { return m.kw[k] && k !== 'init'; }), sil: m.sil, frz: m.frz, out: m.out, dead: m.dead, obj: m.obj, hurt: hurtOn(st, m), sa: m.sa, sh: m.sh,
      pas: m.sil ? [] : m.pasl, rows: rowsOf(m), mult: multOf(m), up: m.up,
      ab: m.abl.map(function (ab, k) {
        const b = abBrief(ab), x = ab.fx.find(function (f) { return f.o === 'dmg' || f.o === 'duel' || f.o === 'exe'; }) || ab.fx[0];
        const zone = x.t === 'allEnemy' || x.t === 'all', many = zone || x.times > 1 || x.t === 'randEnemy';
        const eb = chOf(st, m.o, ab.el) * (many ? CH_K / 2 : CH_K);
        let v = b.v, up = false;
        if (b.i === 'dmg') {
          const add = eb + (x.o !== 'exe' ? Math.round(bonusDmg / (zone ? 2 : 1)) : 0), base = x.o === 'exe' ? x.d : x.n;
          v = String(Math.round((base + add) * (x.o !== 'exe' ? multOf(m) : 1))) + (x.times > 1 ? '×' + x.times : '') + (zone ? ' zone' : ''); up = add > 0 || multOf(m) > 1;
        } else if ((b.i === 'heal' || b.i === 'arm') && eb) { v = (b.i === 'heal' ? '+' : '') + (x.n + eb); up = true; }
        return { k: k, n: ab.n, cd: m.cds[k], cdMax: ab.cd, i: b.i, v: v, el: ab.el || null,
          up: up, kind: choiceOf(ab.fx), tg: mine ? capTargets(st, p, m, k) : null, def: ab };
      }) };
  }
  function view(st, p) {
    const me = st.pl[p];
    return {
      me: p, cur: st.cur, mine: st.cur === p && !st.over, turn: st.turn, round: Math.ceil(st.turn / 2), ot: OT, over: st.over, res: st.res, first: st.first,
      map: st.map ? { c: st.map.c, o: st.map.o } : null,
      pl: st.pl.map(function (pl, i) {
        return { name: pl.name, hype: pl.hype, inc: pl.inc, club: pl.club, shop: !!pl.shop, shopIn: (SHOP_EVERY - (pl.turns + (st.cur === i ? 0 : 1)) % SHOP_EVERY) % SHOP_EVERY, syn: pl.syn, rr: pl.rr, casts: pl.casts, ch: pl.ch || chZero(), chp: (function () { const o = {}; EL.forEach(function (e) { o[e] = perCh(st, i, e); }); return o; })(),
          line: pl.line.map(function (m) { return unitView(st, m, p); }) };
      }),
      offer: me.offer.map(function (c, i) {
        const tg = st.cur === p ? buyTargets(st, p, c) : [];
        return { i: i, c: c, prix: DEFS[c].prix, ok: st.cur === p && !st.over && !check(st, p, { t: 'buy', i: i, tgt: tg.length ? tg[0] : undefined, slot: 0 }), tg: tg, k: DEFS[c].k === 'U' || DEFS[c].m === 'obj' ? 'a' : choiceOf(DEFS[c].fx), up: DEFS[c].k === 'U' };
      }),
      canReroll: st.cur === p && !check(st, p, { t: 'reroll' }),
    };
  }

  // ---------- decks ----------
  function deckError(deck, owned) {
    if (!Array.isArray(deck) || deck.length !== LINEUP) return 'Un deck contient exactement 5 joueurs.';
    const n = {}, who = {}; let j = 0;
    for (const c of deck) {
      const d = DEFS[c]; if (!d) return 'Carte inconnue.';
      n[c] = (n[c] || 0) + 1;
      if (d.k === 'J') { j++; if (who[d.nom]) return 'Un même joueur ne peut pas être deux fois dans le line-up (' + d.nom + ').'; who[d.nom] = 1; }
      const max = d.r === 'L' || d.r === 'S' || d.r === 'G' ? 1 : 2;
      if (n[c] > max) return max === 1 ? 'Une seule copie de chaque légendaire, secrète ou GOAT.' : '2 copies maximum par carte.';
      if (owned && (owned[c] || 0) < n[c]) return 'Tu ne possèdes pas assez d\'exemplaires de certaines cartes.';
    }
    if (j !== LINEUP) return 'Un deck ne contient que des joueurs (5).';
    return null;
  }
  function deckFamily(deck) {
    const n = {}; (deck || []).forEach(function (c) { const d = DEFS[c]; if (d && d.k === 'J') n[d.fam] = (n[d.fam] || 0) + 1; });
    let best = 'MULTI', bn = 0; Object.keys(n).forEach(function (f) { if (n[f] > bn) { bn = n[f]; best = f; } });
    return best;
  }

  // ---------- decks de l'ordinateur (« académies ») ----------
  const BOTS = [
    ['Académie Counter-Strike', function (d) { return d.g === 'CS'; }, 'FPS'],
    ['Académie League of Legends', function (d) { return d.g === 'LoL'; }, 'MOBA'],
    ['Académie Dota 2', function (d) { return d.g === 'Dota' || d.fam === 'MOBA'; }, 'MOBA'],
    ['Académie des solistes', function (d) { return d.fam === 'RTS' || d.fam === 'COMBAT'; }, 'RTS'],
    ['Académie Rocket League', function (d) { return d.g === 'RL'; }, 'SPORT'],
    ['Académie FPS', function (d) { return d.fam === 'FPS'; }, 'FPS'],
  ];
  function botDeck(i, rarOk, rand) {
    rand = rand || Math.random;
    const b = BOTS[i == null ? Math.floor(rand() * BOTS.length) : i], all = Object.keys(DEFS).map(function (k) { return DEFS[k]; });
    const pv = function (d) { return d.atq * 4 + d.pv + (d.r === 'G' ? 300 : 'LS'.indexOf(d.r) >= 0 ? 150 : 0) + rand() * 120; };
    const J = [], who = {};
    all.filter(function (d) { return d.k === 'J' && b[1](d) && rarOk.indexOf(d.r) >= 0; }).sort(function (x, y) { return pv(y) - pv(x); })
      .forEach(function (d) { if (J.length < LINEUP && !who[d.nom]) { who[d.nom] = 1; J.push(d.id); } });
    const fam = b[2], pool = all.filter(function (d) { return d.k === 'M' && (d.fam === fam || d.fam === 'MULTI') && rarOk.indexOf(d.r) >= 0; }).map(function (d) { return d.id; });
    return { nom: b[0], deck: J, pool: pool };
  }

  root.CLUTCH = { EL: EL, ELN: ELN, CH_K: CH_K, botDeck: botDeck, BOTS: BOTS, DEFS: DEFS, KWN: KWN, KWTIP: KWTIP, MTYPE: MTYPE, GN: GN, FN: FN, LINEUP: LINEUP, RESERVE: RESERVE, OT: OT, REROLL: REROLL, SHOP_EVERY: SHOP_EVERY, FIRST_ACTS: FIRST_ACTS, abBrief: abBrief, defaultPool: defaultPool,
    newMatch: newMatch, check: check, act: act, aiStep: aiStep, aiTurn: aiTurn, view: view, cardText: cardText, capText: capText, pasText: pasText, opText: opText,
    deckError: deckError, deckFamily: deckFamily, synergies: synergies, match: match, evalFor: evalFor };
})(typeof window !== 'undefined' ? window : globalThis);
