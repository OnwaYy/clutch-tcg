(function () {
  'use strict';
  // =====================================================================
  // Données de la série
  // =====================================================================
  const SETS = [
    { id: 'ori', code: 'ORI', name: 'Origines', edition: 'Édition 1', desc: 'Les grands moments de l\'histoire de l\'e-sport', games: 'Tous les jeux', size: 150, secret: 25, status: 'on', note: 'Série de base', c: '#f2c25b', p: ['#2b1d5e', '#4b2a8c', '#1a1238'], edge: ['#f2c25b', '#8c6420'] }
  ];
  const STATUS = { on: 'Disponible', soon: 'Bientôt', off: 'Terminée' };
  const RAR = [
    { id: 'common', name: 'Commune', color: 'var(--c-common)', pts: 1, odds: '50 %', note: 'Clubs, ligues, maps, joueurs' },
    { id: 'uncommon', name: 'Peu commune', color: 'var(--c-uncommon)', pts: 2, odds: '30 %', note: 'Jeux, grands clubs, lieux' },
    { id: 'epic', name: 'Épique', color: 'var(--c-epic)', pts: 10, odds: '15 %', note: 'Stars et grands rendez-vous' },
    { id: 'legend', name: 'Légendaire', color: 'var(--c-legend)', pts: 50, odds: '4,5 %', note: 'Moments historiques' },
    { id: 'secret', name: 'Secrète', color: 'var(--c-secret)', pts: 100, odds: '0,49 %', note: 'Hors numérotation, 151 à 175' },
    { id: 'goat', name: 'GOAT', color: 'var(--c-goat)', pts: 500, odds: '0,01 %', note: 'Les plus grands de l\'histoire' }
  ];
  const RORDER = { common: 0, uncommon: 1, epic: 2, legend: 3, secret: 4, goat: 5 };
  const RCODE = { C: 'common', P: 'uncommon', E: 'epic', L: 'legend', S: 'secret', G: 'goat' };
  // Chaque carte a un identifiant : 1 à 175 dans l'ordre de la série, puis les GOAT (176, 177…), puis les ajouts (181…).
  // Numéro affiché : les cartes normales d'abord (base puis ajouts), les secrètes ensuite.
  let goatN = 0;
  const ORI_ADD = window.ORIGINES ? window.ORIGINES.ajouts || [] : [];
  const ORI_ALL = window.ORIGINES ? window.ORIGINES.cards.concat(window.ORIGINES.goat || [], ORI_ADD) : [];
  const ORI_NUM = (function () {
    if (!window.ORIGINES) return {};
    const base = window.ORIGINES.cards.length, gn = (window.ORIGINES.goat || []).length, num = {};
    // ordre de la checklist : chaque ajout se range juste après la carte nommée dans son 7e champ
    let order = window.ORIGINES.cards.map(function (c, i) { return i; });
    ORI_ADD.forEach(function (c, k) { const at = c[6] ? order.findIndex(function (i) { return ORI_ALL[i][0] === c[6]; }) : -1; order.splice(at >= 0 ? at + 1 : order.length, 0, base + gn + k); });
    order = order.filter(function (i) { return ORI_ALL[i][1] !== 'S'; }).concat(order.filter(function (i) { return ORI_ALL[i][1] === 'S'; }));
    order.forEach(function (i, n) { num[i] = n + 1; });
    return num;
  })();
  const ORI_SIZE = ORI_ALL.filter(function (c) { return c[1] !== 'S' && c[1] !== 'G'; }).length;
  const CATALOG = ORI_ALL.map(function (c, i) {
    const A = window.ORIGINES.art || {}, art = (c[1] === 'G' && A[c[0] + ' (GOAT)']) || A[c[0]] || {};
    return { id: i + 1, set: 'ori', num: c[1] === 'G' ? 'GOAT' + (++goatN > 1 ? goatN : '') : ORI_NUM[i], rarity: RCODE[c[1]], name: c[0], type: c[2], game: c[3], year: c[4], note: c[5], img: art.img || null, color: art.color || null, dark: !!art.dark, map: !!art.map, fade: !!art.fade, player: !!art.player, photo: !!art.photo };
  });
  CATALOG.sort(function (a, b) { return (a.rarity === 'goat') - (b.rarity === 'goat') || (a.rarity === 'goat' ? a.id - b.id : a.num - b.num); });   // ordre de la checklist
  const BY_ID = {}; CATALOG.forEach(function (c) { BY_ID[c.id] = c; });
  if (window.ORIGINES) { SETS[0].size = ORI_SIZE; SETS[0].secret = ORI_ALL.filter(function (c) { return c[1] === 'S'; }).length; }
  const NAME_OK = /^[A-Za-z0-9_.-]{3,16}$/;

  // =====================================================================
  // Outils
  // =====================================================================
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  const fmt = function (n) { return Number(n || 0).toLocaleString('fr-FR'); };
  const esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  const initials = function (n) { n = n || '?'; const p = n.trim().split(/[\s_.-]+/).filter(Boolean); return ((p[0] || '?')[0] + (p[1] ? p[1][0] : (p[0] || '')[1] || '')).toUpperCase(); };
  const setById = function (id) { return SETS.find(function (s) { return s.id === id; }); };
  const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  const pad = function (n) { return String(n).padStart(2, '0'); };
  function countdown(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); }

  const toastEl = $('#toast');
  function toast(msg, err) {
    toastEl.textContent = msg; toastEl.classList.toggle('err', !!err); toastEl.classList.add('show');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.classList.remove('show'); }, 3000);
  }
  function bump(id) { const el = $(id); if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  function packHTML(s, mini) {
    return '<div class="pack' + (mini ? ' mini' : '') + (s.status === 'off' ? ' off' : '') + '" aria-label="Booster ' + esc(s.name) + '"><i class="pk-body"></i><i class="pk-top"></i><i class="pk-shine"></i></div>';
  }
  function gainHTML(p, b) {
    return (p ? '<span class="gain"><i class="coin"></i>+' + fmt(p) + '</span>' : '') + (b ? '<span class="gain"><i class="pk"></i>+' + b + ' booster' + (b > 1 ? 's' : '') + '</span>' : '');
  }

  // =====================================================================
  // Serveur : Supabase si branché, sinon mode démo dans le navigateur
  // =====================================================================
  const CFG = window.CLUTCH_CONFIG || {};
  const ONLINE = !!(CFG.url && CFG.cle && window.supabase);
  const sb = ONLINE ? window.supabase.createClient(CFG.url, CFG.cle, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } }) : null;
  const SITE = location.origin + location.pathname;

  // Mode démo : reproduit les règles du serveur, sans sécurité (sert seulement à tester le site)
  const DEMO = (function () {
    const K = 'clutch-demo-v3';
    const W = [0, 1, 2, 3, 4], WP = [10, 40, 30, 15, 5];
    const CH = { common: 50000, uncommon: 30000, epic: 15000, legend: 4500, secret: 490, goat: 10 };
    const QS = [['ouvrir3', 'Ouvrir 3 boosters', 3, 60, 0], ['gratuit2', 'Récupérer 2 boosters gratuits', 2, 0, 1], ['roue', 'Tourner la roue', 1, 30, 0], ['epique', 'Obtenir une carte épique ou mieux', 1, 80, 0], ['ouvrir10', 'Ouvrir 10 boosters', 10, 0, 2], ['match3', 'Jouer 3 matchs classés', 3, 60, 0], ['victoire', 'Gagner un match classé', 1, 0, 1]];
    const RW = [['ori:common', 'Toutes les communes', 'common', 0, 2], ['ori:uncommon', 'Toutes les peu communes', 'uncommon', 0, 3], ['ori:epic', 'Toutes les épiques', 'epic', 500, 5], ['ori:legend', 'Toutes les légendaires', 'legend', 1000, 10], ['ori:secret', 'Toutes les secrètes', 'secret', 2000, 10], ['ori:all', 'Série Origines complète', null, 5000, 20]];
    function load() { try { return JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return null; } }
    function save(d) { try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) {} }
    function day() { return new Date().toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' }); }
    function me() { const d = load(); if (!d) throw new Error('Connecte-toi pour jouer.'); if (d.qday !== day()) { d.qday = day(); d.q = {}; } return d; }
    function pick(w) { const t = Object.values(w).reduce(function (a, b) { return a + b; }, 0); let r = Math.floor(Math.random() * t); for (const k of Object.keys(w).sort(function (a, b) { return w[b] - w[a]; })) { if (r < w[k]) return k; r -= w[k]; } return 'common'; }
    // Marché de démo, généré une fois puis gardé dans le navigateur
    function mkSave(m) { try { localStorage.setItem(K + '-mk', JSON.stringify(m)); } catch (e) {} }
    function mkDemo() {
      let m = null; try { m = JSON.parse(localStorage.getItem(K + '-mk') || 'null'); } catch (e) {}
      if (m) return m;
      m = { n: 0, ann: [], ventes: [] }; const now = Date.now() / 1000, base = { common: 20, uncommon: 40, epic: 150, legend: 600, secret: 1500, goat: 20000 }, names = ['Kevin', 'Lea_99', 'Shadow', 'Nyx', 'Max.R', 'Zed'];
      CATALOG.filter(function (c, i) { return i % 6 === 0 || c.rarity === 'goat' || c.rarity === 'secret'; }).forEach(function (c) {
        let p = base[c.rarity] * (.7 + Math.random() * .8); const n = 6 + Math.floor(Math.random() * 18);
        for (let i = 0; i < n; i++) { p = Math.max(10, p * (1 + (Math.random() - .47) * .18)); m.ventes.push({ carte: c.id, prix: Math.round(p), t: now - (n - i) * (30 * 86400 / n) * (.8 + Math.random() * .4) }); }
        const k = Math.floor(Math.random() * 4); for (let j = 0; j < k; j++) m.ann.push({ id: ++m.n, carte: c.id, prix: Math.round(p * (1 + Math.random() * .25)), vendeur: names[Math.floor(Math.random() * names.length)] });
      });
      mkSave(m); return m;
    }
    const BOTS = ['Nyx', 'Kevin', 'Lea_99', 'Shadow'];
    function botCol(p) { let seed = 0; for (let i = 0; i < p.length; i++) seed = (seed * 31 + p.charCodeAt(i)) % 2147483647; seed = seed || 7; const r = function () { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; const col = {}; CATALOG.forEach(function (c) { if (r() < (c.rarity === 'goat' ? .3 : .45)) col[c.id] = 1 + (r() < .3 ? 1 : 0); }); return col; }
    function has(col, ids) { const n = {}; ids.forEach(function (x) { n[x] = (n[x] || 0) + 1; }); return Object.keys(n).every(function (k) { return (col[k] || 0) >= n[k]; }); }
    function move(col, ids, sgn) { ids.forEach(function (x) { col[x] = (col[x] || 0) + sgn; if (col[x] <= 0) delete col[x]; }); }
    // Première visite : un ami, une demande reçue et une proposition reçue, pour tout voir
    function soc(d) {
      if (d.amis) return d;
      d.amis = { Kevin: 'ami', Nyx: 'recue' }; d.ex = []; d.exN = 0;
      const mine = Object.keys(d.col).map(Number), kc = botCol('Kevin'), theirs = Object.keys(kc).map(Number).filter(function (x) { return !d.col[x]; }).sort(function (a, b) { return RORDER[BY_ID[b].rarity] - RORDER[BY_ID[a].rarity]; });
      if (theirs.length) d.ex.push({ id: ++d.exN, sens: 'recu', pseudo: 'Kevin', donne: theirs.slice(0, 1), demande: mine.slice(0, 2), statut: 'attente', cree_le: new Date(Date.now() - 600e3).toISOString() });
      return d;
    }
    function quest(d, id, n) { d.q[id] = d.q[id] || { p: 0, ok: false }; d.q[id].p += n; }
    function owned(d, rar) { return CATALOG.filter(function (c) { return c.rarity !== 'goat' && (!rar || c.rarity === rar); }).filter(function (c) { return d.col[c.id]; }).length; }
    function total(rar) { return CATALOG.filter(function (c) { return c.rarity !== 'goat' && (!rar || c.rarity === rar); }).length; }
    const api = {
      user: function () { const d = load(); return d ? { email: d.email } : null; },
      signup: function (email, pwd, pseudo) { save({ email: email, pseudo: pseudo, pieces: 300, boosters: 3, ouverts: 0, achetes: 0, depense: 0, cree: new Date().toISOString(), col: {}, lastFree: null, lastWheel: null, q: {}, qday: day(), rw: {} }); },
      logout: function () { try { localStorage.removeItem(K); } catch (e) {} },
      mon_etat: function () {
        const d = me(); save(d); const now = Date.now();
        return { pseudo: d.pseudo, pieces: d.pieces, boosters: d.boosters, ouverts: d.ouverts, achetes: d.achetes, depense: d.depense, cree_le: d.cree, maintenant: new Date(now).toISOString(),
          prochain_gratuit: new Date(d.lastFree ? d.lastFree + 3600e3 : now - 1000).toISOString(), prochaine_roue: new Date(d.lastWheel ? d.lastWheel + 86400e3 : now - 1000).toISOString(),
          prix: { un: 200, cinq: 900 }, collection: d.col, avatar: d.avatar || null, vitrine: d.vitrine || [], banniere: d.ban || 'g-nuit', titre: d.titre || 'recrue', titres: titresDe(d.col, d.ouverts, 0), notifs: (function () { const x = soc(d); return Object.keys(x.amis).filter(function (k) { return x.amis[k] === 'recue'; }).length + x.ex.filter(function (y) { return y.sens === 'recu' && y.statut === 'attente'; }).length; })(),
          quetes: QS.map(function (q) { const st = d.q[q[0]] || { p: 0, ok: false }; return { id: q[0], nom: q[1], objectif: q[2], pieces: q[3], boosters: q[4], progres: Math.min(st.p, q[2]), recuperee: st.ok }; }),
          recompenses: RW.map(function (r) { return { id: r[0], nom: r[1], rarete: r[2], pieces: r[3], boosters: r[4], total: total(r[2]), possede: owned(d, r[2]), recuperee: !!d.rw[r[0]] }; }) };
      },
      choisir_pseudo: function (a) { const d = me(); if (!NAME_OK.test(a.p)) throw new Error('Le pseudo doit faire 3 à 16 caractères : lettres, chiffres, point, _ ou -.'); d.pseudo = a.p; save(d); return a.p; },
      acheter_boosters: function (a) { const d = me(), prix = a.quantite === 5 ? 900 : 200; if (d.pieces < prix) throw new Error('Pas assez de pièces.'); d.pieces -= prix; d.boosters += a.quantite; d.achetes += a.quantite; d.depense += prix; save(d); return {}; },
      recuperer_gratuit: function () { const d = me(); if (d.lastFree && Date.now() - d.lastFree < 3600e3) throw new Error('Le booster gratuit n\'est pas encore prêt.'); d.lastFree = Date.now(); d.boosters++; quest(d, 'gratuit2', 1); save(d); return {}; },
      tourner_roue: function () { const d = me(); if (d.lastWheel && Date.now() - d.lastWheel < 86400e3) throw new Error('La roue n\'est pas encore prête.'); let r = Math.floor(Math.random() * 100), i = 0; while (r >= WP[i]) { r -= WP[i]; i++; } d.lastWheel = Date.now(); d.boosters += W[i]; quest(d, 'roue', 1); save(d); return { gagne: W[i], case: i }; },
      ouvrir_booster: function () {
        const d = me(); if (d.boosters < 1) throw new Error('Tu n\'as plus de booster à ouvrir.');
        d.boosters--; d.ouverts++; const cartes = [], nouvelles = []; let score = 0, best = false;
        for (let i = 1; i <= 5; i++) {
          const rar = (i === 5 && d.forced) ? d.forced : pick(CH), pool = CATALOG.filter(function (c) { return c.rarity === rar; }), c = pool[Math.floor(Math.random() * pool.length)];
          cartes.push(c.id); if (!d.col[c.id] && nouvelles.indexOf(c.id) < 0) nouvelles.push(c.id); d.col[c.id] = (d.col[c.id] || 0) + 1;
          score += RAR.find(function (r) { return r.id === rar; }).pts; if (RORDER[rar] >= 2) best = true;
        }
        d.forced = null;
        d.pieces += score; quest(d, 'ouvrir3', 1); quest(d, 'ouvrir10', 1); if (best) quest(d, 'epique', 1); save(d);
        return { cartes: cartes, nouvelles: nouvelles, score: score };
      },
      recuperer_quete: function (a) { const d = me(), q = QS.find(function (x) { return x[0] === a.q; }), st = d.q[a.q]; if (!q || !st || st.ok || st.p < q[2]) throw new Error('Quête pas encore terminée ou déjà récupérée.'); st.ok = true; d.pieces += q[3]; d.boosters += q[4]; save(d); return { pieces: q[3], boosters: q[4] }; },
      recuperer_recompense: function (a) { const d = me(), r = RW.find(function (x) { return x[0] === a.r; }); if (!r) throw new Error('Récompense inconnue.'); const m = total(r[2]) - owned(d, r[2]); if (m > 0) throw new Error('Il te manque encore ' + m + ' carte(s).'); if (d.rw[a.r]) throw new Error('Récompense déjà récupérée.'); d.rw[a.r] = 1; d.pieces += r[3]; d.boosters += r[4]; save(d); return { pieces: r[3], boosters: r[4] }; },
      classement: function () { const d = load(); if (!d) return []; let sc = 0, lg = 0, n = 0; Object.keys(d.col).forEach(function (id) { const c = BY_ID[id]; if (!c) return; n++; sc += RAR.find(function (r) { return r.id === c.rarity; }).pts; if (RORDER[c.rarity] >= 3) lg++; }); return [{ pseudo: d.pseudo, score: sc, legendaires: lg, cartes: n, avatar: d.col[d.avatar] ? d.avatar : null, titre: d.titre || 'recrue' }]; },
      pseudo_libre: function (a) { return NAME_OK.test(a.p); },
      suis_testeur: function () { return !!load(); },
      test_boosters: function (a) { const d = me(); d.boosters += a.n; save(d); return d.boosters; },
      // Marché simulé (démo locale) : quelques vendeurs fictifs et un historique de ventes
      marche: function () { const m = mkDemo(), now = Date.now() / 1000, ids = {};
        m.ann.forEach(function (a) { ids[a.carte] = 1; }); m.ventes.forEach(function (v) { ids[v.carte] = 1; });
        return Object.keys(ids).map(function (id) { id = +id; const an = m.ann.filter(function (a) { return a.carte === id; }), vs = m.ventes.filter(function (v) { return v.carte === id; }).sort(function (x, y) { return x.t - y.t; });
          const old = vs.filter(function (v) { return v.t <= now - 86400; });
          return { carte: id, annonces: an.length, prix_min: an.length ? Math.min.apply(null, an.map(function (a) { return a.prix; })) : null, dernier: vs.length ? vs[vs.length - 1].prix : null, ref_24h: old.length ? old[old.length - 1].prix : null, ventes_7j: vs.filter(function (v) { return v.t > now - 7 * 86400; }).length, spark: vs.slice(-20).map(function (v) { return v.prix; }) }; }); },
      fiche_marche: function (a) { const m = mkDemo(), vs = m.ventes.filter(function (v) { return v.carte === a.p_carte; }).sort(function (x, y) { return x.t - y.t; }), ps = vs.map(function (v) { return v.prix; });
        return { annonces: m.ann.filter(function (x) { return x.carte === a.p_carte; }).sort(function (x, y) { return x.prix - y.prix; }).map(function (x) { return { id: x.id, prix: x.prix, vendeur: x.vendeur, moi: !!x.moi }; }),
          cours: vs.filter(function (v) { return v.t > Date.now() / 1000 - 30 * 86400; }).map(function (v) { return [v.t, v.prix]; }), plus_haut: ps.length ? Math.max.apply(null, ps) : null, plus_bas: ps.length ? Math.min.apply(null, ps) : null, volume: vs.length, taxe: 5 }; },
      mes_annonces: function () { return mkDemo().ann.filter(function (a) { return a.moi; }); },
      mettre_en_vente: function (a) { const d = me(), m = mkDemo(); if (!d.col[a.p_carte]) throw new Error('Tu ne possèdes pas cette carte.'); if (a.p_prix < 10 || a.p_prix > 1e6) throw new Error('Prix entre 10 et 1000000 pièces.');
        d.col[a.p_carte]--; if (!d.col[a.p_carte]) delete d.col[a.p_carte]; save(d); m.ann.push({ id: ++m.n, carte: a.p_carte, prix: a.p_prix, vendeur: d.pseudo, moi: true }); mkSave(m); return m.n; },
      retirer_annonce: function (a) { const d = me(), m = mkDemo(), x = m.ann.find(function (y) { return y.id === a.p_id && y.moi; }); if (!x) throw new Error('Annonce introuvable.');
        m.ann = m.ann.filter(function (y) { return y !== x; }); d.col[x.carte] = (d.col[x.carte] || 0) + 1; save(d); mkSave(m); },
      acheter_annonce: function (a) { const d = me(), m = mkDemo(), x = m.ann.find(function (y) { return y.id === a.p_id; }); if (!x) throw new Error('Cette carte vient d\'être vendue ou retirée.'); if (x.moi) throw new Error('C\'est ta propre annonce.'); if (d.pieces < x.prix) throw new Error('Pas assez de pièces.');
        d.pieces -= x.prix; d.col[x.carte] = (d.col[x.carte] || 0) + 1; save(d); m.ann = m.ann.filter(function (y) { return y !== x; }); m.ventes.push({ carte: x.carte, prix: x.prix, t: Date.now() / 1000 }); mkSave(m); return { carte: x.carte, prix: x.prix }; },
      test_truquer: function (a) { const d = me(); d.forced = a.r || null; save(d); return a.r; },
      modifier_profil: function (a) {
        const d = me();
        if (a.p_avatar != null) { if (a.p_avatar === 0) d.avatar = null; else if (d.col[a.p_avatar]) d.avatar = a.p_avatar; else throw new Error('Tu ne possèdes pas cette carte.'); }
        if (a.p_vitrine) { if (a.p_vitrine.length > 5) throw new Error('La vitrine contient 5 cartes maximum.'); if (a.p_vitrine.some(function (x) { return !d.col[x]; })) throw new Error('Tu ne possèdes pas une des cartes de la vitrine.'); d.vitrine = a.p_vitrine.slice(); }
        if (a.p_banniere) d.ban = a.p_banniere;
        if (a.p_titre) { if (titresDe(d.col, d.ouverts, 0).indexOf(a.p_titre) < 0) throw new Error('Titre pas encore débloqué.'); d.titre = a.p_titre; }
        save(d); return { avatar: d.avatar || null, vitrine: d.vitrine || [], banniere: d.ban || 'g-nuit', titre: d.titre || 'recrue', titres: titresDe(d.col, d.ouverts, 0) };
      },
      profil_public: function (a) {
        const d = load(); if (!d || !d.pseudo || d.pseudo.toLowerCase() !== String(a.p_pseudo || '').toLowerCase()) return null;
        const pr = {}; let sc = 0, n = 0; Object.keys(d.col).forEach(function (id) { const c = BY_ID[id]; if (!c) return; n++; pr[c.rarity] = (pr[c.rarity] || 0) + 1; sc += RAR.find(function (r) { return r.id === c.rarity; }).pts; });
        return { pseudo: d.pseudo, cree_le: d.cree, ouverts: d.ouverts, avatar: d.col[d.avatar] ? d.avatar : null, vitrine: (d.vitrine || []).filter(function (x) { return d.col[x]; }), banniere: d.ban || 'g-nuit', titre: d.titre || 'recrue', titres: titresDe(d.col, d.ouverts, 0), score: sc, cartes: n, par_rarete: pr, ventes: 0, rang: 1, joueurs: 1 };
      },
      // Amis et échanges de démo : quelques joueurs fictifs qui acceptent tout
      mes_amis: function () { const d = soc(me()); return Object.keys(d.amis).map(function (p) { return { pseudo: p, etat: d.amis[p], titre: p === 'Nyx' ? 'legendes' : 'collectionneur', avatar: null, depuis: new Date().toISOString() }; }); },
      demander_ami: function (a) { const d = soc(me()), p = BOTS.find(function (b) { return b.toLowerCase() === String(a.p_pseudo).toLowerCase(); }); if (!p) throw new Error('Aucun joueur ne s\'appelle « ' + a.p_pseudo + ' ».'); if (d.amis[p] === 'ami') throw new Error('Vous êtes déjà amis.'); d.amis[p] = 'ami'; save(d); return 'ami'; },
      repondre_ami: function (a) { const d = soc(me()); if (d.amis[a.p_pseudo] !== 'recue') throw new Error('Demande introuvable.'); if (a.p_ok) d.amis[a.p_pseudo] = 'ami'; else delete d.amis[a.p_pseudo]; save(d); },
      retirer_ami: function (a) { const d = soc(me()); delete d.amis[a.p_pseudo]; d.ex.forEach(function (x) { if (x.pseudo === a.p_pseudo && x.statut === 'attente') { x.statut = 'annulee'; x.fini_le = new Date().toISOString(); } }); save(d); },
      collection_ami: function (a) { const d = soc(me()); if (d.amis[a.p_pseudo] !== 'ami') throw new Error('Vous n\'êtes pas amis.'); return botCol(a.p_pseudo); },
      proposer_echange: function (a) {
        const d = soc(me()); if (d.amis[a.p_pseudo] !== 'ami') throw new Error('Tu ne peux échanger qu\'avec tes amis.');
        if (a.p_donne.length > 5 || a.p_demande.length > 5) throw new Error('5 cartes maximum de chaque côté.');
        if (!has(d.col, a.p_donne)) throw new Error('Tu ne possèdes pas toutes les cartes proposées.');
        d.ex.unshift({ id: ++d.exN, sens: 'envoye', pseudo: a.p_pseudo, donne: a.p_donne.slice(), demande: a.p_demande.slice(), statut: 'attente', cree_le: new Date().toISOString() }); save(d); return d.exN;
      },
      mes_echanges: function () {
        const d = soc(me());
        d.ex.forEach(function (x) {   // les joueurs fictifs acceptent au bout de quelques secondes
          if (x.sens === 'envoye' && x.statut === 'attente' && Date.now() - Date.parse(x.cree_le) > 4000) {
            if (has(d.col, x.donne)) { move(d.col, x.donne, -1); move(d.col, x.demande, 1); x.statut = 'acceptee'; } else x.statut = 'annulee';
            x.fini_le = new Date().toISOString();
          }
        });
        save(d);
        return d.ex.map(function (x) { return Object.assign({}, x, { avatar: null, possible: x.statut === 'attente' ? has(d.col, x.sens === 'recu' ? x.demande : x.donne) : null }); });
      },
      repondre_echange: function (a) {
        const d = soc(me()), x = d.ex.find(function (y) { return y.id === a.p_id && y.sens === 'recu' && y.statut === 'attente'; });
        if (!x) throw new Error('Échange introuvable ou déjà traité.');
        x.fini_le = new Date().toISOString();
        if (!a.p_ok) { x.statut = 'refusee'; save(d); return { statut: 'refusee' }; }
        if (!has(d.col, x.demande)) { x.statut = 'annulee'; save(d); return { statut: 'annulee', raison: 'Une des cartes n\'est plus disponible : l\'échange est annulé.' }; }
        move(d.col, x.demande, -1); move(d.col, x.donne, 1); x.statut = 'acceptee'; save(d); return { statut: 'acceptee' };
      },
      annuler_echange: function (a) { const d = soc(me()), x = d.ex.find(function (y) { return y.id === a.p_id && y.sens === 'envoye' && y.statut === 'attente'; }); if (!x) throw new Error('Échange introuvable ou déjà traité.'); x.statut = 'annulee'; x.fini_le = new Date().toISOString(); save(d); },
      // Mode classé de démo : même moteur, adversaire académie, tout reste dans le navigateur
      choisir_depart: function (a) {
        const d = me(), c = DEPART[a.p_famille]; if (d.depart) throw new Error('Tu as déjà reçu ton deck de départ.'); if (!c) throw new Error('Famille inconnue.');
        c.forEach(function (x) { d.col[x] = (d.col[x] || 0) + 1; }); d.depart = true;
        d.decks = d.decks || []; d.deckN = d.deckN || 0; const x = { id: ++d.deckN, nom: DEPART_NOM[a.p_famille], cartes: c.slice(0, 5), pouvoir: a.p_famille, maj_le: new Date().toISOString() };
        d.decks.unshift(x); save(d); return x.id;
      },
      mes_decks: function () { const d = me(), D = window.CLUTCH.DEFS; (d.decks || []).forEach(function (x) { if (x.cartes.length === 15) { const j = x.cartes.filter(function (c) { return D[c] && D[c].k === 'J'; }); if (j.length === 5) x.cartes = j; } }); return (d.decks || []).map(function (x) { return Object.assign({}, x, { valide: !window.CLUTCH.deckError(x.cartes, d.col) }); }); },
      sauver_deck: function (a) {
        const d = me(), e = window.CLUTCH.deckError(a.p_cartes, d.col); if (e) throw new Error(e);
        d.decks = d.decks || []; d.deckN = d.deckN || 0;
        let x = a.p_id && d.decks.find(function (y) { return y.id === a.p_id; });
        if (!x) { if (d.decks.length >= 10) throw new Error('10 decks maximum.'); x = { id: ++d.deckN }; d.decks.unshift(x); }
        Object.assign(x, { nom: a.p_nom, cartes: a.p_cartes.slice(), pouvoir: a.p_pouvoir || null, maj_le: new Date().toISOString() }); save(d); return x.id;
      },
      supprimer_deck: function (a) { const d = me(); d.decks = (d.decks || []).filter(function (x) { return x.id !== a.p_id; }); save(d); },
      mon_pvp: function () {
        const d = me(), r = d.pvp || { points: 0, v: 0, l: 0, n: 0, serie: 0 }, fin = new Date(); fin.setMonth(fin.getMonth() + 1, 1); fin.setHours(0, 0, 0, 0);
        return { saison: new Date().toISOString().slice(0, 7), fin: fin.toISOString(), points: r.points, victoires: r.v, defaites: r.l, nuls: r.n, serie: r.serie, position: 1, depart: !!d.depart, en_cours: d.match && d.match.st.v === 4 && !d.match.st.over ? d.match.id : null, a_recuperer: [] };
      },
      classement_pvp: function () { const d = load(), r = d && d.pvp; return (r && d.pseudo ? [{ pseudo: d.pseudo, avatar: d.avatar || null, titre: d.titre || 'recrue', points: r.points, victoires: r.v, defaites: r.l }] : []).concat([{ pseudo: 'Nyx', avatar: null, titre: 'legendes', points: 120, victoires: 6, defaites: 3 }]).sort(function (a, b) { return b.points - a.points; }); },
      recuperer_saison: function () { throw new Error('Rien à récupérer pour cette saison.'); },
      mes_defis: function () { return []; },
      pvp_demo: function (a) {
        const P = window.CLUTCH, d = me();
        const pack = function (m) { return { id: m.id, seq: m.seq, view: P.view(m.st, 0), adv: m.adv, bot: true, training: !!m.training }; };
        if (a.action === 'queue') return { wait: true };
        if (a.action === 'unqueue') return { ok: true };
        if (a.action === 'state') return { match: d.match && d.match.st.v === 4 && (!a.id || d.match.id === a.id) ? pack(d.match) : null };
        if (a.action === 'start') {
          if (d.match && !d.match.st.over && d.match.st.v === 4) return { match: pack(d.match), resumed: true };
          const deck = (d.decks || []).find(function (x) { return x.id === a.deck; }); if (!deck) throw new Error('Deck introuvable.');
          const e = P.deckError(deck.cartes, d.col); if (e) throw new Error(e);
          const diff = a.training ? a.diff || 'normal' : 'normal';
          let bot, nom, bpool = null;
          if (diff === 'facile') { const fs = Object.keys(DEPART), f = fs[Math.floor(Math.random() * fs.length)]; bot = DEPART[f].slice(0, 5); bpool = DEPART[f].slice(5); nom = 'Recrue ' + FAMN[f]; }
          else { const b = P.botDeck(null, diff === 'difficile' ? 'CPELSG' : 'CPE'); bot = b.deck; bpool = b.pool; nom = b.nom + (diff === 'difficile' ? ' (élite)' : ''); }
          const mine = Object.keys(d.col).map(Number).filter(function (id) { return d.col[id] > 0 && P.DEFS[id] && P.DEFS[id].k === 'M'; });
          const m = { id: 'demo-' + Date.now(), seq: 1, training: !!a.training, adv: nom, st: P.newMatch(deck.cartes, bot, { seed: (Math.random() * 4e9) >>> 0, names: [d.pseudo || 'Toi', nom], pools: [mine, bpool] }) };
          const steps = m.st.cur === 1 ? P.aiTurn(m.st, 1, 0) : [];
          d.match = m; save(d); return { match: pack(m), steps: steps };
        }
        const m = d.match; if (!m || m.id !== a.id || m.st.over) throw new Error('Ce match est terminé.');
        if (a.seq !== m.seq) throw new Error('Le match a changé, on recharge.');
        const fin = function (res) {
          const r = d.pvp = d.pvp || { points: 0, v: 0, l: 0, n: 0, serie: 0 }, old = r.points;
          let pts = res === 1 ? 30 + Math.min(r.serie, 3) * 5 : res === 0 ? 5 : -20; pts = Math.max(pts, -r.points);
          r.points += pts; if (res === 1) { r.v++; r.serie++; } else { r.serie = 0; if (res === 0) r.n++; else r.l++; }
          const pcs = res === 1 ? 60 : res === 0 ? 30 : 20; d.pieces += pcs; quest(d, 'match3', 1); if (res === 1) quest(d, 'victoire', 1);
          const T = function (p) { return p >= 1000 ? 'Légende' : p >= 700 ? 'Diamant' : p >= 450 ? 'Platine' : p >= 250 ? 'Or' : p >= 100 ? 'Argent' : 'Bronze'; };
          return { points: pts, pieces: pcs, total: r.points, rang: T(r.points), ancien_rang: T(old) };
        };
        m.seq++;
        if (a.action === 'forfeit') { m.st.over = true; const f = m.training ? null : fin(-1); save(d); return { fin: f, res: -1 }; }
        const x = a.a || {};
        const err = P.check(m.st, 0, x); if (err) { m.seq--; throw new Error(err); }
        const steps = [{ a: x, ev: P.act(m.st, 0, x), view: P.view(m.st, 0) }];
        if (x.t === 'end' && !m.st.over && m.st.cur === 1) Array.prototype.push.apply(steps, P.aiTurn(m.st, 1, 0));
        let f = null, res = null;
        if (m.st.over) { res = m.st.res.w === 0 ? 1 : m.st.res.w === 1 ? -1 : 0; f = m.training ? null : fin(res); }
        save(d); return { steps: steps, view: P.view(m.st, 0), seq: m.seq, fin: f, res: res };
      },
      test_toutes_cartes: function () { const d = me(); let n = 0; CATALOG.forEach(function (c) { if (!d.col[c.id]) { d.col[c.id] = 1; n++; } }); save(d); return n; }
    };
    return api;
  })();

  // Appel d'une fonction du serveur
  async function rpc(fn, args) {
    if (!ONLINE) { await sleep(120); return DEMO[fn](args || {}); }
    const r = await sb.rpc(fn, args || {});
    if (r.error) throw new Error(cleanError(r.error.message));
    return r.data;
  }
  function cleanError(m) {
    m = String(m || 'Erreur inconnue.');
    if (/JWT|token|not authenticated|Connecte-toi/i.test(m)) return 'Ta session a expiré, reconnecte-toi.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Connexion au serveur impossible. Vérifie ta connexion internet.';
    return m;
  }
  function authError(e) {
    const m = String((e && e.message) || e || '');
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
    if (/Email not confirmed/i.test(m)) return 'Confirme d\'abord ton e-mail avec le lien reçu.';
    if (/already registered|already been registered|User already/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
    if (/Password should be|password.*characters/i.test(m)) return 'Mot de passe trop faible : 8 caractères minimum, avec lettres et chiffres.';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Trop de tentatives. Réessaie dans quelques minutes.';
    if (/valid email|invalid email|Unable to validate email/i.test(m)) return 'Adresse e-mail invalide.';
    if (/provider is not enabled|Unsupported provider/i.test(m)) return 'Cette méthode de connexion n\'est pas encore activée.';
    return cleanError(m);
  }

  // =====================================================================
  // État du joueur
  // =====================================================================
  let USER = null;      // { email } quand connecté
  let S = null;         // état renvoyé par le serveur (mon_etat)
  let skew = 0;         // décalage entre l'horloge du serveur et celle du navigateur
  const now = function () { return Date.now() + skew; };
  const owns = function (id) { return !!(S && S.collection && S.collection[id]); };
  const ownedCount = function () { return S ? Object.keys(S.collection || {}).length : 0; };
  function collScore() { let s = 0; if (S) Object.keys(S.collection || {}).forEach(function (id) { const c = BY_ID[id]; if (c) s += RAR.find(function (r) { return r.id === c.rarity; }).pts; }); return s; }

  async function refresh() {
    if (!USER) { S = null; renderAll(); return; }
    try {
      S = await rpc('mon_etat');
      skew = Date.parse(S.maintenant) - Date.now();
      if (!S.pseudo) openModal('#pseudoModal');
    } catch (e) { toast(e.message, true); }
    renderAll();
  }

  const n3 = function (n) { return String(n).padStart(3, '0'); };
  const numText = function (c) { return c.rarity === 'goat' ? 'GOAT' : n3(c.num) + '/' + setById(c.set).size; };
  const initialsOf = function (name) {
    const w = name.split(' — ')[0].replace(/[^A-Za-z0-9À-ÿ ]/g, '').split(' ').filter(Boolean);
    if (w.length === 1) return (w[0].length <= 4 ? w[0] : w[0].slice(0, 2)).toUpperCase();
    return w.slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase() || '?';
  };
  // ---------- Carte (modèle des communes, pour l'instant pour toutes les raretés) ----------
  function hexRgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  const RHEX = { common: '#a7a3b8', uncommon: '#4fd1c5', rare: '#4fa8ff', epic: '#b46bff', legend: '#f2c25b', secret: '#ff7ad9', goat: '#e2012d' };
  function mixc(c, d, k) { return 'rgb(' + c.map(function (v, i) { return Math.round(v + (d[i] - v) * k); }).join(',') + ')'; }
  function cardStyle(c) {
    const r = RAR.find(function (x) { return x.id === c.rarity; });
    const rgb = hexRgb(c.color || RHEX[c.rarity]), W = [255, 255, 255], K = [0, 0, 0];
    const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    // dark : fond sombre derrière le visuel, pour les logos clairs
    return '--p1:' + mixc(rgb, W, .25) + ';--p2:' + mixc(rgb, K, .18) + ';--ph1:' + (c.dark ? mixc(rgb, K, .3) : mixc(rgb, W, .85)) + ';--ph2:' + (c.dark ? mixc(rgb, K, .68) : mixc(rgb, W, .45)) +
      ';--foot:' + (lum > .5 ? mixc(rgb, K, .55) : mixc(rgb, W, .62)) + ';--foot-strong:' + (lum > .5 ? mixc(rgb, K, .78) : mixc(rgb, W, .88)) +
      ';--ghost:' + (c.dark ? 'rgba(255,255,255,.2)' : 'rgba(28,27,34,.24)') + ';--rr:' + r.color;
  }
  // ---------- GOAT : carte en profondeur (fond du jeu, joueur détouré qui sort du cadre) ----------
  const G3 = { Faker: ['6× champion du monde', '#e2012d'], ZywOo: ['3× champion du Major', '#f5c935'], Kaydop: ['3× champion du monde', '#5aa9ff'], Shotzzy: ['3× champion du monde', '#92c83e'], N0tail: ['2× champion de The International', '#e84a3a'] };
  const CROWN = '<svg class="g3-crown" viewBox="0 0 40 28" aria-hidden="true"><path d="M3 24 L1 6 L11 14 L20 2 L29 14 L39 6 L37 24 Z"/><rect x="3" y="23" width="34" height="4" rx="1"/></svg>';
  function goatInner(c, G) {
    const g = G3[c.name] || ['', '#f2c25b'], slug = c.name.toLowerCase();
    return '<span class="g3-holo"></span><span class="g3-clip" style="--c:' + g[1] + '"><span class="g3-bg" style="background-image:url(assets/goat/' + slug + '-1.webp?v=1)"></span><span class="g3-dust far"></span><span class="g3-light"></span>' +
      '<span class="g3-beam a"></span><span class="g3-beam b"></span><span class="g3-word">GOAT</span><span class="g3-dust"></span></span>' +
      '<img class="g3-cut" src="assets/goat/cut-' + slug + '.webp?v=1" alt="' + esc(c.name) + '" loading="lazy"><span class="g3-shade"></span>' + CROWN +
      (G ? '<span class="g3-tag gm-cost"><b>' + G.cost + '</b><small>' + (G.lbl || 'ÉNERGIE') + '</small></span>' + G.stats : '<span class="g3-tag"><b>GOAT</b><small>HORS SÉRIE</small></span>') + '<span class="cc-ed">PREMIÈRE ÉDITION</span>' +
      '<span class="g3-plate"><small>Greatest of all time</small><b>' + esc(c.name) + '</b><span class="g3-meta">' + esc(c.game) + (c.year ? ' · ' + esc(String(c.year)) : '') + '</span>' +
      (G ? '<span class="gm-fx">' + G.fx + '</span>' : g[0] ? '<span class="g3-hook">' + esc(g[0]) + '</span>' : '') + '</span>';
  }
  // ---------- Secrètes : encre invisible, révélée par la lumière ----------
  // Ce que révèle la lumière sur chaque secrète : un détail lié à la carte
  const UV_TXT = {
    151: 'Joué au milieu d\'une LAN party', 152: 'Dendi & Puppey, champions', 153: 'Avec Alpha54 et Radosin', 154: 'Né en 2007',
    155: 'SlayerS_`BoxeR`', 156: '« God » · KT Rolster', 157: 'Le roi des Orcs · 4Kings', 158: 'GeT_RiGhT & f0rest',
    159: 'Londres · Katowice · Berlin', 160: 'Vancouver · Shanghai', 161: 'Le Zerg finlandais qui a battu la Corée', 162: 'Arthur Ashe · New York',
    163: 'Gale Force · Dignitas · Vitality', 164: 'Nº1 mondial HLTV 2019 & 2020', 165: '8 ans entre deux Majors', 166: 'Sans perdre une seule map',
    167: 'Accor Arena · 2023', 168: 'Faker l\'a soulevée 6 fois', 169: 'Gagnée 2 fois par OG', 170: 'Astralis l\'a soulevé 4 fois',
    171: 'apEX · ZywOo · ropz · flameZ · mezii', 172: '13 · 15 · 16 · 23 · 24 · 25', 173: 'Champion après 9 ans de carrière', 174: 'Coach devenu champion', 175: 'The French Monster'
  };
  function uvLayer(c) {
    let seed = c.id * 7919 % 2147483647 || 1; const r = function () { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
    let stars = '';
    for (let i = 0; i < 12; i++) { const x = 15 + r() * 310, y = 15 + r() * 320, k = 5 + r() * 9; stars += '<path d="M' + x.toFixed(0) + ' ' + (y - k).toFixed(0) + 'Q' + x.toFixed(0) + ' ' + y.toFixed(0) + ' ' + (x + k).toFixed(0) + ' ' + y.toFixed(0) + 'Q' + x.toFixed(0) + ' ' + y.toFixed(0) + ' ' + x.toFixed(0) + ' ' + (y + k).toFixed(0) + 'Q' + x.toFixed(0) + ' ' + y.toFixed(0) + ' ' + (x - k).toFixed(0) + ' ' + y.toFixed(0) + 'Q' + x.toFixed(0) + ' ' + y.toFixed(0) + ' ' + x.toFixed(0) + ' ' + (y - k).toFixed(0) + 'Z"/>'; }
    const a = 285 + r() * 20, b = 320 + r() * 20;
    const msg = UV_TXT[c.id] || c.game;
    return '<span class="cc-uv" aria-hidden="true"><span class="uv-tint" style="background-image:url(' + c.img + ')"></span><svg viewBox="0 0 340 475" preserveAspectRatio="xMidYMid slice">' +
      '<text x="170" y="250" text-anchor="middle" class="uv-num">' + c.num + '</text><g class="uv-stars">' + stars + '</g>' +
      '<text x="170" y="' + a.toFixed(0) + '" text-anchor="middle" class="uv-msg" style="font-size:' + Math.min(18, 250 / (msg.length * .62)).toFixed(1) + 'px" transform="rotate(-5 170 ' + a.toFixed(0) + ')">' + esc(msg) + '</text>' +
      '<path class="uv-line" d="M56 ' + b.toFixed(0) + ' C 110 ' + (b - 40).toFixed(0) + ', 150 ' + (b + 20).toFixed(0) + ', 200 ' + (b - 20).toFixed(0) + ' S 280 ' + (b - 30).toFixed(0) + ', 300 ' + b.toFixed(0) + '"/></svg></span><span class="cc-lamp"></span>';
  }
  const footFit = function (t) { t = String(t); return t.length > 30 ? ' f-xs' : t.length > 22 ? ' f-s' : ''; };
  function cardInner(c, G) {
    if (c.rarity === 'goat') return goatInner(c, G);
    const s = setById(c.set);
    const fr = /fran[cç]/i.test((c.note || '') + ' ' + c.name), goat = c.rarity === 'goat';
    // « Nom — Sous-titre » : le nom en gros, le sous-titre en dessous
    const parts = c.name.split(' — ');
    const title = parts[0];
    const sub = parts[1] ? parts[1] + (c.year ? ' · ' + c.year : '') : ([c.note, c.year].filter(Boolean).join(' · ') || c.type);
    // Moments et événements : la note raconte ce qui s'est passé
    const story = (parts[1] || c.type === 'Moment' || c.type === 'Événement' || c.rarity === 'goat') && c.note ? c.note : '';
    const subLine = story && !parts[1] ? (c.year ? String(c.year) : c.type) : sub;
    return '<div class="cc-panel"><div class="cc-photo"><span class="cc-ghost">' + (goat ? 'GOAT' : n3(c.num)) + '</span>' +
      (c.img ? '<img' + (c.map ? ' class="is-map' + (c.fade ? ' is-fade' : '') + '"' : c.player ? ' class="is-player"' : c.photo ? ' class="is-photo"' : '') + ' src="' + c.img + '" alt="' + esc(c.name) + '" loading="lazy">' + (c.rarity === 'secret' ? uvLayer(c) : '') : '<span class="cc-todo"><b>' + esc(initialsOf(c.name)) + '</b>Visuel à venir</span>') +
      (G ? '<span class="cc-num gm-cost"><b>' + G.cost + '</b><small>' + (G.lbl || 'ÉNERGIE') + '</small></span>' : goat ? '<span class="cc-num"><b>GOAT</b><small>HORS SÉRIE</small></span>' : '<span class="cc-num"><b>' + n3(c.num) + '</b><small>/' + s.size + '</small></span>') +
      (G ? G.stats + '<span class="cc-ed">PREMIÈRE ÉDITION</span>' : '<span class="cc-tag"><svg><use href="#sym-ori"/></svg>ORIGINES</span><span class="cc-ed">PREMIÈRE ÉDITION</span>') + (c.rarity === 'epic' ? '<span class="cc-spark"></span>' : '') + '</div>' +
      '<div class="cc-band' + (fr ? ' fr' : '') + (story ? ' has-story' : '') + (G ? ' gm' : '') + '">' + (c.rarity === 'legend' ? '<span class="cc-crest"><b>★</b> LÉGENDAIRE <b>★</b></span>' : c.rarity === 'secret' ? '<span class="cc-crest"><b>★</b> SECRÈTE <b>★</b></span>' : goat ? '<span class="cc-crest"><b>★★★</b> GREATEST OF ALL TIME <b>★★★</b></span>' : '') + (G ? '<h3>' + esc(title) + '</h3><p class="gm-fx">' + G.fx + '</p>' : story ? '<h3>' + esc(title) + '</h3><p class="cc-story">' + esc(story) + '</p>' : '<h3>' + esc(title) + '</h3><p>' + esc(subLine) + '</p>') + '</div>' +
      '<div class="cc-foot' + footFit(G ? G.type : story ? subLine : c.type + ' · ' + c.game) + '"><span>' + esc(G ? G.type : story ? subLine : c.type + ' · ' + c.game) + '</span><span class="cc-set"><svg><use href="#sym-ori"/></svg>' + numText(c) + '<i></i></span></div></div>';
  }
  // Finition selon la rareté
  const FINISH = { uncommon: 'u-silver u-foil u-holo u-soft', epic: 'e-epic', legend: 'l-legend l-glass', goat: 'g3d', secret: 'l-legend s-secret s-uv' };
  const finish = function (c) { return FINISH[c.rarity] || ''; };
  // Cadre HUD des légendaires : coins coupés, accents dorés sur les angles, losanges au centre
  const HUD = '<svg class="cc-hud" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">' +
    '<polygon class="thin" points="9,3.6 91,3.6 96.4,7.4 96.4,132.6 91,136.4 9,136.4 3.6,132.6 3.6,7.4"/>' +
    '<polyline class="bold" points="3.6,16 3.6,7.4 9,3.6 22,3.6"/><polyline class="bold" points="78,3.6 91,3.6 96.4,7.4 96.4,16"/>' +
    '<polyline class="bold" points="3.6,124 3.6,132.6 9,136.4 22,136.4"/><polyline class="bold" points="78,136.4 91,136.4 96.4,132.6 96.4,124"/>' +
    '<polygon class="gem" points="50,1.9 52.6,3.6 50,5.3 47.4,3.6"/><polygon class="gem" points="50,134.7 52.6,136.4 50,138.1 47.4,136.4"/>' +
    '</svg>';
  const corners = function (c) { return c.rarity === 'legend' || c.rarity === 'secret' ? HUD : ''; };
  function ownedSlot(c, n) {
    return '<button class="cc mini ' + finish(c) + '" type="button" data-card="' + c.num + '" style="' + cardStyle(c) + '" aria-label="' + esc(c.name) + (n > 1 ? ' (×' + n + ')' : '') + '">' + cardInner(c) + corners(c) + (n > 1 ? '<span class="cc-count">×' + n + '</span>' : '') + '</button>';
  }
  function openCard(num) {
    const c = CATALOG.find(function (x) { return String(x.num) === String(num); }), r = RAR.find(function (x) { return x.id === c.rarity; });
    const el = $('#bigCard');
    el.className = 'cc big ' + finish(c);
    el.style.cssText = cardStyle(c);
    el.innerHTML = cardInner(c) + corners(c) + '<span class="cc-holo"></span><span class="cc-glare"></span>';
    if (c.rarity === 'legend' || c.rarity === 'secret') el.querySelector('.cc-panel').insertAdjacentHTML('beforeend', '<span class="cc-glint"></span>');
    $('#bigRarity').textContent = r.name;
    const mo = $('#cardModal'); mo.classList.add('open'); mo.setAttribute('aria-hidden', 'false');
    tiltReset();
  }

  // ---------- Inclinaison 3D qui suit la souris / le doigt ----------
  const tiltBox = $('#tiltBox');
  function tiltSet(px, py, on) {
    const card = $('#bigCard');
    card.style.setProperty('--rx', ((0.5 - py) * 24).toFixed(2) + 'deg');
    card.style.setProperty('--ry', ((px - 0.5) * 28).toFixed(2) + 'deg');
    card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
    card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    card.style.setProperty('--o', on ? 1 : 0);
  }
  function tiltReset() { tiltSet(0.5, 0.5, false); }
  let tiltRaf = 0, tiltPt = null;
  function tiltMove(e) {
    const p = e.touches ? e.touches[0] : e;
    tiltPt = [p.clientX, p.clientY];
    if (tiltRaf) return;
    tiltRaf = requestAnimationFrame(function () {
      tiltRaf = 0; const r = $('#bigCard').getBoundingClientRect();
      tiltSet(Math.min(1, Math.max(0, (tiltPt[0] - r.left) / r.width)), Math.min(1, Math.max(0, (tiltPt[1] - r.top) / r.height)), true);
    });
  }
  tiltBox.addEventListener('pointermove', tiltMove);
  tiltBox.addEventListener('touchmove', function (e) { tiltMove(e); }, { passive: true });
  tiltBox.addEventListener('pointerleave', tiltReset);
  tiltBox.addEventListener('touchend', tiltReset);
  function closeCard() { const mo = $('#cardModal'); mo.classList.remove('open'); mo.setAttribute('aria-hidden', 'true'); }


  // =====================================================================
  // Affichage
  // =====================================================================
  function renderBinds() {
    const t = now();
    const free = S ? Date.parse(S.prochain_gratuit) - t : 0, wheel = S ? Date.parse(S.prochaine_roue) - t : 0;
    const quests = S && S.quetes ? S.quetes : [];
    const vals = {
      coins: S ? fmt(S.pieces) : '0', packTotal: S ? fmt(S.boosters) : '0', initials: initials(S && S.pseudo), pseudo: (S && S.pseudo) || 'Joueur',
      owned: fmt(ownedCount()), catalog: fmt(CATALOG.length), score: fmt(collScore()), opened: S ? fmt(S.ouverts) : '0', bought: S ? fmt(S.achetes) : '0',
      email: USER ? USER.email || '' : '',
      joined: S ? new Date(S.cree_le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '',
      freeTimer: !S ? '--:--:--' : free <= 0 ? 'Disponible' : countdown(free), freeLabel: S && free <= 0 ? 'Booster gratuit' : 'Booster gratuit dans',
      wheelTimer: !S ? '--:--:--' : wheel <= 0 ? 'Prête' : countdown(wheel), wheelLabel: S && wheel <= 0 ? 'Roue du jour' : 'Roue du jour dans',
      questCount: quests.filter(function (q) { return q.recuperee; }).length + ' / ' + (quests.length || 5)
    };
    $$('[data-bind]').forEach(function (el) { const k = el.dataset.bind; if (k in vals && el.textContent !== String(vals[k])) el.textContent = vals[k]; });
    $$('[data-clock]').forEach(function (el) {
      const ms = el.dataset.clock === 'free' ? free : wheel, k = !S ? '-' : ms <= 0 ? 'ok' : countdown(ms);
      if (el._k === k) return; el._k = k;
      el.innerHTML = !S ? '<b>--</b>:<b>--</b>:<b>--</b>' : ms <= 0 ? '<span class="ready">' + (el.dataset.clock === 'free' ? 'Disponible' : 'Prête') + '</span>'
        : k.split(':').map(function (x) { return '<b>' + x + '</b>'; }).join(':');
    });
    $$('[data-bind-width="freePct"]').forEach(function (el) { const w = (!S ? 0 : free <= 0 ? 100 : Math.max(0, 100 - free / 36e3)).toFixed(1) + '%'; if (el.style.width !== w) el.style.width = w; });
    $$('[data-action="claim-free"]').forEach(function (b) { const h = !(S && free <= 0); if (b.hidden !== h) b.hidden = h; });
    $$('[data-wheel-btn]').forEach(function (b) { const d = !(S && wheel <= 0); if (b.disabled !== d) b.disabled = d; });
    $$('.wheel-panel').forEach(function (p) { p.classList.toggle('ready', !!(S && wheel <= 0)); });
    $$('.pack-badge').forEach(function (el) { const n = S ? S.boosters : 0, z = n <= 0; el.classList.toggle('zero', z); if (el._n !== undefined && n > el._n) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } el._n = n; });
    $$('[data-open-btn]').forEach(function (b) { const d = !(S && S.boosters > 0); if (b.disabled !== d) b.disabled = d; });
  }

  function renderAuthState() {
    const inn = !!USER;
    $$('[data-auth]').forEach(function (el) { el.hidden = !inn; });
    $$('[data-guest]').forEach(function (el) { el.hidden = inn; });
    if (ONLINE) $('#demoBar').hidden = true; else if (!renderAuthState.done) { $('#demoBar').hidden = false; renderAuthState.done = 1; }
  }

  function renderQuests() {
    if (!S) { $('#quests').innerHTML = '<div class="muted" style="font-size:14px">Connecte-toi pour faire les quêtes du jour.</div>'; return; }
    $('#quests').innerHTML = S.quetes.map(function (q) {
      const done = q.progres >= q.objectif;
      const right = q.recuperee ? '<span class="claimed-tag">Récupérée</span>'
        : done ? '<button class="claim" type="button" data-quest="' + esc(q.id) + '">Récupérer</button>'
        : '<span class="quest-num">' + q.progres + ' / ' + q.objectif + '</span>';
      return '<div class="quest' + (q.recuperee ? ' claimed' : done ? ' done' : '') + '"><span class="quest-name">' + esc(q.nom) + '</span>' +
        '<span class="quest-reward">' + gainHTML(q.pieces, q.boosters) + '</span><div class="quest-bar"><div class="track"><i style="width:' + (q.progres / q.objectif * 100) + '%"></i></div>' + right + '</div></div>';
    }).join('');
  }

  function renderHome() {
    $('#odds').innerHTML = RAR.map(function (r) {
      return '<div class="odd" style="--r:' + r.color + '"><span class="odd-name">' + r.name + '</span><span class="odd-pct">' + r.odds + '</span><span class="odd-note">' + r.note + '</span></div>';
    }).join('');
    if (!$('#fanL').firstChild) [['#fanL', 176], ['#fanR', 177]].forEach(function (f) {
      const c = BY_ID[f[1]]; if (c) $(f[0]).innerHTML = '<div class="cc mini ' + finish(c) + '" style="' + cardStyle(c) + '" aria-hidden="true">' + cardInner(c) + corners(c) + '</div>';
    });
    const w = (ownedCount() / CATALOG.length * 100).toFixed(1) + '%';
    $('#homeProg').style.width = w; $('#collProg').style.width = w;
  }

  function renderBoosters() {
    const s = SETS[0], prix = S ? S.prix : { un: 200, cinq: 900 }, coins = S ? S.pieces : 0;
    const buy = !S ? '<div class="offer-buy"><button class="btn btn-gold" type="button" data-action="login">Se connecter pour acheter</button></div>'
      : '<div class="offer-buy"><button class="btn btn-gold" type="button" data-buy="1"' + (coins < prix.un ? ' disabled' : '') + '>Acheter <small><i class="coin"></i> ' + fmt(prix.un) + '</small></button>' +
        '<button class="btn btn-ghost" type="button" data-buy="5"' + (coins < prix.cinq ? ' disabled' : '') + '>Lot de 5 <small class="num" style="font-size:12px;opacity:.8"><i class="coin"></i> ' + fmt(prix.cinq) + '</small></button></div>';
    $('#shop').innerHTML = packHTML(s) + '<div class="offer-info"><div class="row"><span class="status ' + s.status + '">' + STATUS[s.status] + '</span>' +
      '<span class="stamp"><svg><use href="#sym-' + s.id + '"/></svg>' + s.code + '<span class="ed1">ÉDITION 1</span></span></div>' +
      '<h3>' + s.name + '</h3><ul><li>' + s.desc + '</li><li>' + s.size + ' cartes + ' + s.secret + ' secrètes + GOAT</li><li>5 cartes par booster, au hasard</li></ul>' + buy + '</div>';
    const rc = {}; RAR.forEach(function (r) { rc[r.id] = r; });
    $('#rewards').innerHTML = !S ? '<div class="muted" style="font-size:14px">Complète une rareté ou toute la série pour gagner des pièces et des boosters.</div>'
      : S.recompenses.map(function (r) {
        const done = r.possede >= r.total;
        const right = r.recuperee ? '<span class="claimed-tag">Récupérée</span>' : done ? '<button class="claim" type="button" data-reward="' + esc(r.id) + '">Récupérer</button>' : '<span class="quest-num">' + r.possede + ' / ' + r.total + '</span>';
        return '<div class="reward' + (r.recuperee ? ' claimed' : '') + '" style="--r:' + (r.rarete ? rc[r.rarete].color : 'var(--gold)') + '"><span class="reward-name">' + esc(r.nom) + '</span><span class="reward-gain">' + gainHTML(r.pieces, r.boosters) + '</span>' +
          '<div class="quest-bar"><div class="track"><i style="width:' + Math.min(100, r.possede / r.total * 100) + '%;background:' + (r.rarete ? rc[r.rarete].color : 'var(--gold)') + '"></i></div>' + right + '</div></div>';
      }).join('');
  }

  const F = { set: 'all', rarity: 'all', ownedOnly: false };
  function renderCollection() {
    $('#setFilter').innerHTML = [{ id: 'all', name: 'Toutes' }].concat(SETS).map(function (s) {
      return '<button type="button" data-fset="' + s.id + '" aria-pressed="' + (F.set === s.id) + '">' + s.name + '</button>';
    }).join('');
    $('#rarityFilter').innerHTML = [{ id: 'all', name: 'Toutes' }].concat(RAR).map(function (r) {
      return '<button type="button" data-frar="' + r.id + '" aria-pressed="' + (F.rarity === r.id) + '">' + r.name + '</button>';
    }).join('');
    $('#ownedOnly').checked = F.ownedOnly;
    const list = CATALOG.filter(function (c) {
      return (F.set === 'all' || c.set === F.set) && (F.rarity === 'all' || c.rarity === F.rarity) && (!F.ownedOnly || owns(c.id));
    });
    $('#slotCount').textContent = list.length + ' emplacement' + (list.length > 1 ? 's' : '');
    $('#collEmpty').hidden = list.length > 0;
    $('#slots').hidden = list.length === 0;
    const rc = {}; RAR.forEach(function (r) { rc[r.id] = r; });
    $('#slots').innerHTML = list.map(function (c) {
      const s = setById(c.set);
      if (owns(c.id)) return ownedSlot(c, S.collection[c.id]);
      return '<div class="slot" style="--r:' + rc[c.rarity].color + '" title="' + s.name + ' · ' + s.edition + ' · ' + numText(c) + ' · ' + rc[c.rarity].name + ' · non obtenue">' +
        '<span class="slot-ed">ÉD.1</span><span class="slot-r"></span><span class="lock"></span>' +
        '<span class="slot-stamp"><svg><use href="#sym-' + s.id + '"/></svg>' + numText(c) + '</span></div>';
    }).join('');
  }

  let board = 'score', boardRows = null;
  async function loadBoard() {
    try { boardRows = await rpc('classement', { tri: board === 'legend' ? 'legendaires' : board === 'cards' ? 'cartes' : 'score' }); } catch (e) { boardRows = []; toast(e.message, true); }
    renderBoard();
  }
  function renderBoard() {
    const key = { score: 'score', legend: 'legendaires', cards: 'cartes' }[board];
    $('#boardCol').textContent = { score: 'Score', legend: 'Légendaires+', cards: 'Cartes' }[board];
    $$('#boardTabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.board === board); });
    if (!boardRows) { $('#boardBody').innerHTML = '<tr><td colspan="3" class="muted">Chargement…</td></tr>'; return; }
    if (!boardRows.length) { $('#boardBody').innerHTML = '<tr><td colspan="3" class="muted">Aucun joueur pour l\'instant.</td></tr>'; return; }
    const mine = S && S.pseudo;
    $('#boardBody').innerHTML = boardRows.map(function (r, i) {
      const me = mine && r.pseudo === mine;
      return '<tr data-player="' + esc(r.pseudo) + '"' + (me ? ' class="me"' : '') + '><td class="rank' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</td>' +
        '<td><div class="who">' + avatarHTML(r.avatar, r.pseudo) + '<span>' + esc(r.pseudo) + (me ? ' <span class="muted">(toi)</span>' : '') + '</span>' + (r.titre && r.titre !== 'recrue' && TITRE[r.titre] ? titleChip(r.titre, 'sm') : '') + '</div></td>' +
        '<td class="r num">' + fmt(r[key]) + '</td></tr>';
    }).join('');
  }

  // =====================================================================
  // Profil : photo (une carte possédée), vitrine, bannière, titre
  // =====================================================================
  const TITRES = [
    ['recrue', 'Recrue', 'Dès l\'inscription'],
    ['collectionneur', 'Collectionneur', '50 cartes différentes'],
    ['archiviste', 'Archiviste', '150 cartes différentes'],
    ['legendes', 'Chasseur de légendes', '5 légendaires'],
    ['secrets', 'Gardien des secrets', '10 secrètes'],
    ['goat', 'Chasseur de GOAT', '1 carte GOAT'],
    ['marchand', 'Marchand', '10 ventes au marché'],
    ['ouvreur', 'Ouvreur fou', '100 boosters ouverts'],
    ['maitre', 'Maître d\'Origines', 'La série Origines complète']
  ];
  const TITRE = {}; TITRES.forEach(function (t) { TITRE[t[0]] = t; });
  const BANS = [['g-nuit', 'Nuit'], ['g-braise', 'Braise'], ['g-ocean', 'Océan'], ['g-neon', 'Néon'], ['g-or', 'Or']];
  // Mêmes règles que le serveur (_titres), pour la démo et l'affichage immédiat
  function titresDe(col, ouverts, ventes) {
    let n = 0, leg = 0, sec = 0, goat = 0, ori = 0, oriTot = 0;
    CATALOG.forEach(function (c) { if (c.rarity !== 'goat') oriTot++; if (!col || !col[c.id]) return; n++; if (c.rarity === 'legend') leg++; if (c.rarity === 'secret') sec++; if (c.rarity === 'goat') goat++; else ori++; });
    return TITRES.map(function (t) { return t[0]; }).filter(function (k) {
      return k === 'recrue' || (k === 'collectionneur' && n >= 50) || (k === 'archiviste' && n >= 150) || (k === 'legendes' && leg >= 5) || (k === 'secrets' && sec >= 10) ||
        (k === 'goat' && goat >= 1) || (k === 'marchand' && ventes >= 10) || (k === 'ouvreur' && ouverts >= 100) || (k === 'maitre' && ori >= oriTot);
    });
  }
  const titleChip = function (k, sm) { const t = TITRE[k] || TITRE.recrue; return '<span class="ttl t-' + t[0] + (sm ? ' sm' : '') + '">' + esc(t[1]) + '</span>'; };
  const BIG = { legend: 1, secret: 1, goat: 1 };
  // Avatar : le visuel d'une carte, recadré (photo, joueur ou logo sur le fond de la carte)
  function avatarParts(id, pseudo) {
    const c = id && BY_ID[id];
    if (!c || !c.img) return { cls: '', style: '', html: esc(initials(pseudo)) };
    const rgb = hexRgb(c.color || RHEX[c.rarity]), W = [255, 255, 255], K = [0, 0, 0];
    const logo = !c.photo && !c.player;
    const bg = c.photo ? '#111' : c.dark ? 'linear-gradient(160deg,' + mixc(rgb, K, .3) + ',' + mixc(rgb, K, .68) + ')' : 'linear-gradient(160deg,' + mixc(rgb, W, .85) + ',' + mixc(rgb, W, .45) + ')';
    return { cls: ' has-card r-' + c.rarity, style: '--avbg:' + bg + (BIG[c.rarity] ? ';--avr:' + RHEX[c.rarity] : ''),
      html: '<img' + (c.rarity === 'goat' ? ' class="av-goat"' : logo ? ' class="av-logo"' : c.player ? ' class="av-player"' : '') + ' src="' + c.img + '" alt="" loading="lazy">' };
  }
  function avatarHTML(id, pseudo, cls) { const a = avatarParts(id, pseudo); return '<span class="avatar' + (cls ? ' ' + cls : '') + a.cls + '" style="' + a.style + '">' + a.html + '</span>'; }
  function myAvatar() { return S && S.avatar && owns(S.avatar) ? S.avatar : null; }
  function renderMe() {
    $$('[data-notifs]').forEach(function (b) { const n = S && S.notifs || 0; b.hidden = !n; b.textContent = n > 9 ? '9+' : n; });
    const id = myAvatar(), key = id + '|' + (S && S.pseudo);
    $$('[data-avatar-me]').forEach(function (el) {
      if (el._k === key) return; el._k = key;
      const a = avatarParts(id, S && S.pseudo);
      el.className = 'avatar' + a.cls; el.style.cssText = a.style; el.innerHTML = a.html;
    });
    if (!$('[data-view="profil"]').hidden) { if (S && S.pseudo && !PF.mine && !PF.busy) loadMine(); else renderMine(); }
  }
  function bannerParts(b) {
    const m = /^c-(\d+)$/.exec(b || ''), c = m && BY_ID[m[1]];
    if (c && c.img) return { cls: 'b-g-nuit', img: '<img' + (c.rarity === 'goat' ? ' class="goat"' : '') + ' src="' + c.img + '" alt="">', style: '--bgrad:' + (c.color || RHEX[c.rarity]) };
    return { cls: 'b-' + (BANS.some(function (x) { return x[0] === b; }) ? b : 'g-nuit'), img: '', style: '' };
  }
  const RLABEL = { common: 'Communes', uncommon: 'Peu communes', epic: 'Épiques', legend: 'Légendaires', secret: 'Secrètes', goat: 'GOAT' };
  function profileHTML(P, mine) {
    const b = bannerParts(P.banniere), vit = P.vitrine || [], has = P.titres || ['recrue'];
    const isMe = S && S.pseudo && P.pseudo.toLowerCase() === S.pseudo.toLowerCase();
    const tot = {}; CATALOG.forEach(function (c) { tot[c.rarity] = (tot[c.rarity] || 0) + 1; });
    const pr = P.par_rarete || {};
    const share = '<button class="btn btn-dark btn-sm" type="button" data-pf-share="' + esc(P.pseudo) + '">Partager</button>';
    let slots = '';
    for (let i = 0; i < 5; i++) {
      const c = BY_ID[vit[i]];
      slots += c ? ownedSlot(c, 1) : mine ? '<button class="pf-slot" type="button" data-pf-open="vitrine">+<br>Exposer une carte</button>' : '<div class="pf-slot">Vide</div>';
    }
    return '<section class="pf">' +
      '<div class="pf-banner ' + b.cls + '" style="' + b.style + '">' + b.img + '<span class="pf-grid"></span></div>' +
      '<div class="pf-head">' + avatarHTML(P.avatar, P.pseudo) +
        '<div class="pf-id">' + titleChip(P.titre) + '<h1>' + esc(P.pseudo) + '</h1>' +
          '<div class="pf-meta"><span>Inscrit le <b>' + new Date(P.cree_le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + '</b></span>' +
          (P.rang ? '<span><b>#' + fmt(P.rang) + '</b> sur ' + fmt(P.joueurs) + ' joueur' + (P.joueurs > 1 ? 's' : '') + '</span>' : '') + '</div></div>' +
        '<div class="pf-actions">' + (mine ? '<button class="btn btn-gold btn-sm" type="button" data-pf-open="avatar">Personnaliser</button>' : isMe ? '<a class="btn btn-gold btn-sm" href="#profil">Modifier</a>' : '<span data-pf-friend="' + esc(P.pseudo) + '"></span>') + share + '</div>' +
      '</div>' +
      '<div class="pf-stats">' +
        '<div class="gold"><b>' + (P.rang ? '#' + fmt(P.rang) : '—') + '</b><span>Classement</span></div>' +
        '<div><b>' + fmt(P.score || 0) + '</b><span>Score de collection</span></div>' +
        '<div><b>' + fmt(P.cartes || 0) + '<small>/' + CATALOG.length + '</small></b><span>Cartes différentes</span></div>' +
        '<div><b>' + fmt(P.ouverts || 0) + '</b><span>Boosters ouverts</span></div>' +
        '<div><b>' + (P.ventes == null ? '—' : fmt(P.ventes)) + '</b><span>Ventes au marché</span></div>' +
      '</div></section>' +
      '<section class="panel" style="margin-bottom:22px"><div class="panel-head"><h2>Vitrine</h2>' + (mine ? '<button class="btn btn-ghost btn-sm" type="button" data-pf-open="vitrine">Modifier la vitrine</button>' : '<span class="eyebrow">Ses plus belles cartes</span>') + '</div>' +
        '<div class="pf-shelf">' + slots + '</div></section>' +
      '<div class="pf-cols">' +
        '<section class="panel"><div class="panel-head"><h2>Collection</h2><span class="eyebrow">' + fmt(P.cartes || 0) + ' / ' + CATALOG.length + '</span></div><div class="pf-rars">' +
          RAR.filter(function (r) { return tot[r.id]; }).map(function (r) { const n = pr[r.id] || 0; return '<div class="pf-rar" style="--rc:' + (RHEX[r.id] || r.color) + '"><span>' + (RLABEL[r.id] || r.name) + '</span><div class="track"><i style="width:' + (n / tot[r.id] * 100).toFixed(1) + '%"></i></div><span class="num">' + n + '/' + tot[r.id] + '</span></div>'; }).join('') +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><h2>Titres</h2><span class="eyebrow">' + has.length + ' / ' + TITRES.length + '</span></div><div class="pf-titles">' +
          TITRES.map(function (t) { const ok = has.indexOf(t[0]) >= 0; return '<div class="pf-tl' + (ok ? '' : ' locked') + '">' + titleChip(t[0], 1) + '<small>' + (ok ? 'Débloqué' : esc(t[2])) + '</small></div>'; }).join('') +
        '</div></section>' +
      '</div>';
  }
  // Mon profil : l'état local (immédiat) complété par le rang et les ventes venus du serveur
  const PF = { mine: null, pub: null, busy: false };
  function myProfile() {
    const pr = {}; Object.keys(S.collection || {}).forEach(function (id) { const c = BY_ID[id]; if (c) pr[c.rarity] = (pr[c.rarity] || 0) + 1; });
    const x = PF.mine || {};
    return { pseudo: S.pseudo || 'Joueur', cree_le: S.cree_le, ouverts: S.ouverts, avatar: myAvatar(), vitrine: (S.vitrine || []).filter(owns),
      banniere: S.banniere, titre: S.titre, titres: S.titres, score: collScore(), cartes: ownedCount(), par_rarete: pr, ventes: x.ventes, rang: x.rang, joueurs: x.joueurs };
  }
  function renderMine() { if (S) $('#pfMine').innerHTML = profileHTML(myProfile(), true); }
  async function loadMine() {
    renderMine();
    if (!S || !S.pseudo || PF.busy) return;
    PF.busy = true;
    try { PF.mine = await rpc('profil_public', { p_pseudo: S.pseudo }); } catch (e) {}
    PF.busy = false;
    renderMine();
  }
  async function loadPublic(pseudo) {
    const el = $('#pfPublic');
    el.innerHTML = '<div class="pf-404 muted">Chargement du profil…</div>';
    let P = null;
    try { P = await rpc('profil_public', { p_pseudo: pseudo }); } catch (e) { toast(e.message, true); }
    if (location.hash.slice(1).split('/')[0] !== 'joueur') return;
    if (!P) { el.innerHTML = '<div class="pf-404"><h1>Joueur introuvable</h1><p class="muted">Aucun joueur ne s\'appelle « ' + esc(pseudo) + ' ».</p><a class="btn btn-light" href="#classement">Voir le classement</a></div>'; return; }
    PF.pub = P; el.innerHTML = profileHTML(P, false); fillFriendBtn();
  }

  // ---------- Fenêtre « Personnaliser » ----------
  const PFE = { tab: 'avatar', avatar: null, vitrine: [], banniere: 'g-nuit', titre: 'recrue', q: '', rar: 'all' };
  function openPf(tab) {
    if (!S) return;
    Object.assign(PFE, { tab: tab || 'avatar', avatar: myAvatar(), vitrine: (S.vitrine || []).filter(owns), banniere: S.banniere || 'g-nuit', titre: S.titre || 'recrue', q: '', rar: 'all' });
    $('#pfSearch').value = '';
    openModal('#pfModal'); renderPf();
  }
  function closePf() { closeModal($('#pfModal')); }
  const rankSort = function (a, b) { return (RORDER[b.rarity] - RORDER[a.rarity]) || (a.id - b.id); };
  function pfCards(needImg) {
    const q = PFE.q.trim().toLowerCase();
    return CATALOG.filter(function (c) { return owns(c.id) && (!needImg || c.img) && (PFE.rar === 'all' || c.rarity === PFE.rar) && (!q || (c.name + ' ' + c.game).toLowerCase().indexOf(q) >= 0); }).sort(rankSort);
  }
  function renderPf() {
    const t = PFE.tab;
    $$('#pfTabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.pfTab === t); });
    // Aperçu
    const b = bannerParts(PFE.banniere);
    const pv = $('#pfPreview'); pv.className = 'pf-preview ' + b.cls; pv.style.cssText = b.style;
    pv.innerHTML = b.img + avatarHTML(PFE.avatar, S.pseudo) + '<div class="pv-id">' + titleChip(PFE.titre, 1) + '<b>' + esc(S.pseudo || 'Joueur') + '</b></div>' +
      '<div class="pv-shelf">' + [0, 1, 2, 3, 4].map(function (i) { const c = BY_ID[PFE.vitrine[i]]; return c ? '<i class="on" style="--rc:' + RHEX[c.rarity] + ';' + (c.img ? 'background-image:url(\'' + c.img + '\')' : '') + '"></i>' : '<i></i>'; }).join('') + '</div>';
    const cardsTab = t === 'avatar' || t === 'vitrine';
    $('#pfTools').hidden = !cardsTab;
    $('#pfRar').innerHTML = [['all', 'Toutes']].concat(RAR.slice().reverse().map(function (r) { return [r.id, RLABEL[r.id] || r.name]; })).filter(function (r) { return r[0] === 'all' || CATALOG.some(function (c) { return c.rarity === r[0]; }); })
      .map(function (r) { return '<button type="button" data-pf-rar="' + r[0] + '" aria-pressed="' + (PFE.rar === r[0]) + '">' + r[1] + '</button>'; }).join('');
    const pick = $('#pfPick'); let h = '';
    if (t === 'avatar') {
      pick.className = 'pf-pick';
      $('#pfHelp').textContent = 'Ta photo de profil : le visuel d\'une de tes cartes. Les grosses cartes ont un contour spécial.';
      h = '<button class="pk-av" type="button" data-pk-av="0" aria-pressed="' + !PFE.avatar + '">' + avatarHTML(null, S.pseudo) + '<span>Initiales</span></button>' +
        pfCards(true).map(function (c) { return '<button class="pk-av" type="button" data-pk-av="' + c.id + '" aria-pressed="' + (PFE.avatar === c.id) + '" title="' + esc(c.name) + '">' + avatarHTML(c.id, '') + '<span>' + esc(c.name.split(' — ')[0]) + '</span></button>'; }).join('');
    } else if (t === 'vitrine') {
      pick.className = 'pf-pick cards';
      $('#pfHelp').textContent = 'Choisis jusqu\'à 5 cartes, dans l\'ordre où tu veux les montrer (' + PFE.vitrine.length + '/5). Clique à nouveau pour en retirer une.';
      h = pfCards(false).map(function (c) { const k = PFE.vitrine.indexOf(c.id); return '<button class="pk-card" type="button" data-pk-vit="' + c.id + '" aria-pressed="' + (k >= 0) + '">' + (k >= 0 ? '<b class="pk-n">' + (k + 1) + '</b>' : '') + '<div class="cc mini ' + finish(c) + '" style="' + cardStyle(c) + '">' + cardInner(c) + corners(c) + '</div></button>'; }).join('');
    } else if (t === 'banniere') {
      pick.className = 'pf-pick wide';
      $('#pfHelp').textContent = 'Les 5 couleurs sont offertes. Chaque légendaire, secrète ou GOAT que tu possèdes débloque sa bannière.';
      const cards = CATALOG.filter(function (c) { return BIG[c.rarity] && c.img && owns(c.id); }).sort(rankSort);
      h = BANS.map(function (x) { return '<button class="pk-ban b-' + x[0] + '" type="button" data-pk-ban="' + x[0] + '" aria-pressed="' + (PFE.banniere === x[0]) + '"><span>' + x[1] + '</span></button>'; }).join('') +
        cards.map(function (c) { const k = 'c-' + c.id; return '<button class="pk-ban" type="button" data-pk-ban="' + k + '" aria-pressed="' + (PFE.banniere === k) + '" style="--bgrad:' + (c.color || RHEX[c.rarity]) + '"><img' + (c.rarity === 'goat' ? ' class="goat"' : '') + ' src="' + c.img + '" alt="" loading="lazy"><span>' + esc(c.name.split(' — ')[0]) + '</span></button>'; }).join('');
    } else {
      pick.className = 'pf-pick list';
      const has = S.titres || ['recrue'];
      $('#pfHelp').textContent = 'Ton titre s\'affiche sous ton pseudo et dans le classement. Débloques-en d\'autres en jouant.';
      h = TITRES.map(function (x) { const ok = has.indexOf(x[0]) >= 0; return '<button class="pk-tl" type="button" data-pk-tl="' + x[0] + '" aria-pressed="' + (PFE.titre === x[0]) + '"' + (ok ? '' : ' disabled') + '>' + titleChip(x[0]) + '<small>' + (ok ? 'Débloqué' : '🔒 ' + esc(x[2])) + '</small></button>'; }).join('');
    }
    pick.innerHTML = h || '<p class="pf-empty">Aucune carte ici. Ouvre des boosters pour en obtenir !</p>';
  }
  async function savePf() {
    const btn = $('#pfSave'), a = {};
    if (PFE.avatar !== myAvatar()) a.p_avatar = PFE.avatar || 0;
    if (PFE.vitrine.join() !== (S.vitrine || []).filter(owns).join()) a.p_vitrine = PFE.vitrine;
    if (PFE.banniere !== S.banniere) a.p_banniere = PFE.banniere;
    if (PFE.titre !== S.titre) a.p_titre = PFE.titre;
    if (!Object.keys(a).length) { closePf(); return; }
    busy(btn, true, 'Enregistrement…');
    try {
      const r = await rpc('modifier_profil', a);
      Object.assign(S, { avatar: r.avatar, vitrine: r.vitrine || [], banniere: r.banniere, titre: r.titre, titres: r.titres });
      closePf(); renderAll(); toast('Profil mis à jour.');
    } catch (e) { toast(e.message, true); }
    busy(btn, false);
  }
  $('#pfModal').addEventListener('click', function (e) {
    const t = e.target.closest('button, .modal-bg'); if (!t) return;
    if (t.dataset.pfClose !== undefined) { closePf(); return; }
    if (t.dataset.pfTab) { PFE.tab = t.dataset.pfTab; renderPf(); $('#pfPick').scrollTop = 0; return; }
    if (t.dataset.pfRar) { PFE.rar = t.dataset.pfRar; renderPf(); return; }
    if (t.dataset.pkAv !== undefined) { PFE.avatar = +t.dataset.pkAv || null; renderPf(); return; }
    if (t.dataset.pkVit) {
      const id = +t.dataset.pkVit, k = PFE.vitrine.indexOf(id);
      if (k >= 0) PFE.vitrine.splice(k, 1); else if (PFE.vitrine.length >= 5) { toast('La vitrine contient 5 cartes maximum. Retires-en une d\'abord.', true); return; } else PFE.vitrine.push(id);
      const st = $('#pfPick').scrollTop; renderPf(); $('#pfPick').scrollTop = st; return;
    }
    if (t.dataset.pkBan) { PFE.banniere = t.dataset.pkBan; const st = $('#pfPick').scrollTop; renderPf(); $('#pfPick').scrollTop = st; return; }
    if (t.dataset.pkTl) { PFE.titre = t.dataset.pkTl; renderPf(); return; }
  });
  $('#pfSave').addEventListener('click', savePf);
  $('#pfSearch').addEventListener('input', function () { PFE.q = this.value; const st = 0; renderPf(); $('#pfPick').scrollTop = st; });
  document.addEventListener('click', function (e) {
    const o = e.target.closest('[data-pf-open]'); if (o) { openPf(o.dataset.pfOpen); return; }
    const sh = e.target.closest('[data-pf-share]');
    if (sh) {
      const url = location.origin + location.pathname + '#joueur/' + encodeURIComponent(sh.dataset.pfShare);
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast('Lien du profil copié.'); }, function () { prompt('Lien du profil :', url); });
      return;
    }
    const row = e.target.closest('tr[data-player]'); if (row) { location.hash = '#joueur/' + encodeURIComponent(row.dataset.player); }
  });

  // =====================================================================
  // Amis & échanges directs (carte contre carte)
  // =====================================================================
  const AM = { list: null, ex: null, tab: 'cours', busy: false };
  const timeAgo = function (d) { const x = (now() - Date.parse(d)) / 1000; return x < 60 ? 'à l\'instant' : x < 3600 ? 'il y a ' + Math.floor(x / 60) + ' min' : x < 86400 ? 'il y a ' + Math.floor(x / 3600) + ' h' : 'il y a ' + Math.floor(x / 86400) + ' j'; };
  const plink = function (p) { return '#joueur/' + encodeURIComponent(p); };
  function miniCard(id, zoom) {
    const c = BY_ID[id]; if (!c) return '';
    const tag = zoom ? 'button' : 'div';
    return '<' + tag + ' class="cc mini ' + finish(c) + '"' + (zoom ? ' type="button" data-card="' + c.num + '" aria-label="' + esc(c.name) + '"' : '') + ' style="' + cardStyle(c) + '">' + cardInner(c) + corners(c) + '</' + tag + '>';
  }
  async function loadAmis() {
    if (!USER) return;
    try { const r = await Promise.all([rpc('mes_amis'), rpc('mes_echanges')]); AM.list = r[0] || []; AM.ex = r[1] || []; }
    catch (e) { toast(e.message, true); AM.list = AM.list || []; AM.ex = AM.ex || []; }
    renderAmis();
  }
  function renderAmis() {
    if (!AM.list) { $('#amList').innerHTML = $('#exList').innerHTML = '<p class="am-empty">Chargement…</p>'; return; }
    const by = function (e) { return AM.list.filter(function (a) { return a.etat === e; }); };
    const rec = by('recue'), amis = by('ami'), env = by('envoyee');
    const who = function (a) { return avatarHTML(a.avatar, a.pseudo) + '<div class="am-who"><a href="' + plink(a.pseudo) + '">' + esc(a.pseudo) + '</a>' + (a.titre && a.titre !== 'recrue' ? titleChip(a.titre, 1) : '') + '</div>'; };
    let h = '';
    if (rec.length) h += '<div class="am-sec">Demandes reçues</div>' + rec.map(function (a) { return '<div class="am-row new">' + who(a) + '<div class="am-act"><button class="btn btn-gold btn-sm" type="button" data-am-ok="' + esc(a.pseudo) + '">Accepter</button><button class="btn btn-ghost btn-sm" type="button" data-am-no="' + esc(a.pseudo) + '">Refuser</button></div></div>'; }).join('');
    if (amis.length) h += (rec.length ? '<div class="am-sec">Amis</div>' : '') + amis.map(function (a) { return '<div class="am-row">' + who(a) + '<div class="am-act"><button class="btn btn-dark btn-sm" type="button" data-duel="' + esc(a.pseudo) + '">⚔️ Défier</button><button class="btn btn-gold btn-sm" type="button" data-ex-new="' + esc(a.pseudo) + '">Échanger</button><button class="am-x" type="button" data-am-del="' + esc(a.pseudo) + '" title="Retirer de mes amis">×</button></div></div>'; }).join('');
    if (env.length) h += '<div class="am-sec">Demandes envoyées</div>' + env.map(function (a) { return '<div class="am-row">' + who(a) + '<div class="am-act"><span class="muted" style="font-size:13px">En attente</span><button class="am-x" type="button" data-am-del="' + esc(a.pseudo) + '" title="Annuler la demande">×</button></div></div>'; }).join('');
    $('#amList').innerHTML = h || '<p class="am-empty">Pas encore d\'amis. Ajoute un joueur avec son pseudo, ou depuis son profil dans le classement.</p>';
    $('#amCount').textContent = amis.length ? amis.length + ' ami' + (amis.length > 1 ? 's' : '') : '';
    $$('#exTabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.exTab === AM.tab); });
    const list = AM.ex.filter(function (x) { return AM.tab === 'cours' ? x.statut === 'attente' : x.statut !== 'attente'; });
    const cards = function (ids) { return ids && ids.length ? ids.map(function (id) { return miniCard(id, true); }).join('') : '<span class="none">Rien</span>'; };
    const ST = { acceptee: 'Échange fait', refusee: 'Refusé', annulee: 'Annulé' };
    $('#exList').innerHTML = list.length ? list.map(function (x) {
      const recu = x.sens === 'recu', give = recu ? x.demande : x.donne, get = recu ? x.donne : x.demande, todo = recu && x.statut === 'attente';
      const p = '<b><a href="' + plink(x.pseudo) + '">' + esc(x.pseudo) + '</a></b>';
      let bot;
      if (x.statut === 'attente' && recu) bot = (x.possible === false ? '<span class="warn">Une des cartes n\'est plus disponible.</span>' : '') + '<button class="btn btn-ghost btn-sm" type="button" data-ex-no="' + x.id + '">Refuser</button>' + (x.possible === false ? '' : '<button class="btn btn-gold btn-sm" type="button" data-ex-ok="' + x.id + '">Accepter l\'échange</button>');
      else if (x.statut === 'attente') bot = (x.possible === false ? '<span class="warn">Une des cartes n\'est plus disponible.</span>' : '<span class="muted" style="margin-right:auto;font-size:13px">En attente de sa réponse</span>') + '<button class="btn btn-ghost btn-sm" type="button" data-ex-cancel="' + x.id + '">Annuler</button>';
      else bot = '<span class="ex-st ' + x.statut + '">' + ST[x.statut] + '</span><small class="muted">' + timeAgo(x.fini_le || x.cree_le) + '</small>';
      return '<div class="ex-item' + (todo ? ' todo' : '') + '"><div class="ex-top">' + avatarHTML(x.avatar, x.pseudo) + '<span>' + (recu ? p + ' te propose un échange' : 'Proposé à ' + p) + '</span><small>' + timeAgo(x.cree_le) + '</small></div>' +
        '<div class="ex-cols"><div class="ex-col"><span>Tu donnes</span><div class="ex-cards">' + cards(give) + '</div></div><div class="ex-arrow">⇄</div><div class="ex-col"><span>Tu reçois</span><div class="ex-cards">' + cards(get) + '</div></div></div>' +
        '<div class="ex-bot">' + bot + '</div></div>';
    }).join('') : '<p class="am-empty">' + (AM.tab === 'cours' ? 'Aucun échange en cours. Clique sur « Échanger » à côté d\'un ami pour lui proposer des cartes.' : 'Aucun échange ces 30 derniers jours.') + '</p>';
  }
  async function amAct(fn, args, ok) {
    if (AM.busy) return; AM.busy = true;
    try { const r = await rpc(fn, args); if (ok) toast(typeof ok === 'function' ? ok(r) : ok); await refresh(); await loadAmis(); fillFriendBtn(); }
    catch (e) { toast(e.message, true); }
    AM.busy = false;
  }
  $('#amiForm').addEventListener('submit', function (e) {
    e.preventDefault(); const v = $('#amiInput').value.trim(); if (!v) return;
    amAct('demander_ami', { p_pseudo: v }, function (r) { $('#amiInput').value = ''; return r === 'ami' ? 'Vous êtes maintenant amis !' : 'Demande envoyée à ' + v + '.'; });
  });
  document.addEventListener('click', function (e) {
    const dl = e.target.closest('[data-duel]'); if (dl) { challengeFriend(dl.dataset.duel); return; }
    const t = e.target.closest('[data-am-ok], [data-am-no], [data-am-del], [data-am-add], [data-ex-new], [data-ex-ok], [data-ex-no], [data-ex-cancel], [data-ex-tab]'); if (!t) return;
    const d = t.dataset;
    if (d.exTab) { AM.tab = d.exTab; renderAmis(); return; }
    if (d.amAdd) { if (!USER) { openAuth('login'); return; } amAct('demander_ami', { p_pseudo: d.amAdd }, function (r) { return r === 'ami' ? 'Vous êtes maintenant amis !' : 'Demande d\'ami envoyée.'; }); return; }
    if (d.amOk) { amAct('repondre_ami', { p_pseudo: d.amOk, p_ok: true }, 'Vous êtes maintenant amis !'); return; }
    if (d.amNo) { amAct('repondre_ami', { p_pseudo: d.amNo, p_ok: false }, 'Demande refusée.'); return; }
    if (d.amDel) {
      if (!t.classList.contains('sure')) { t.classList.add('sure'); t.textContent = '?'; t.title = 'Clique encore pour confirmer'; setTimeout(function () { t.classList.remove('sure'); t.textContent = '×'; }, 2500); return; }
      amAct('retirer_ami', { p_pseudo: d.amDel }, 'C\'est fait.'); return;
    }
    if (d.exNew) { openEx(d.exNew); return; }
    if (d.exOk) { amAct('repondre_echange', { p_id: +d.exOk, p_ok: true }, function (r) { return r && r.statut === 'acceptee' ? 'Échange réussi ! Les cartes sont dans ta collection.' : (r && r.raison) || 'Échange annulé.'; }); return; }
    if (d.exNo) { amAct('repondre_echange', { p_id: +d.exNo, p_ok: false }, 'Échange refusé.'); return; }
    if (d.exCancel) { amAct('annuler_echange', { p_id: +d.exCancel }, 'Proposition annulée.'); return; }
  });
  // Bouton d'amitié sur un profil public
  async function fillFriendBtn() {
    const el = $('[data-pf-friend]'); if (!el) return;
    const p = el.dataset.pfFriend;
    if (!USER) { el.innerHTML = '<button class="btn btn-gold btn-sm" type="button" data-am-add="' + esc(p) + '">Ajouter en ami</button>'; return; }
    if (!AM.list) { try { AM.list = await rpc('mes_amis'); } catch (e) { AM.list = []; } }
    const a = AM.list.find(function (x) { return x.pseudo.toLowerCase() === p.toLowerCase(); });
    el.innerHTML = !a ? '<button class="btn btn-gold btn-sm" type="button" data-am-add="' + esc(p) + '">Ajouter en ami</button>'
      : a.etat === 'ami' ? '<button class="btn btn-gold btn-sm" type="button" data-ex-new="' + esc(p) + '">Proposer un échange</button>'
      : a.etat === 'recue' ? '<button class="btn btn-gold btn-sm" type="button" data-am-ok="' + esc(p) + '">Accepter en ami</button>'
      : '<button class="btn btn-dark btn-sm" type="button" disabled>Demande envoyée</button>';
  }

  // ---------- Fenêtre « Proposer un échange » ----------
  const EX = { who: '', theirs: {}, donne: [], demande: [], f: { donne: { q: '', rar: 'all', only: false }, demande: { q: '', rar: 'all', only: false } } };
  async function openEx(p) {
    if (!USER || !S) { openAuth('login'); return; }
    EX.who = p; EX.donne = []; EX.demande = []; EX.theirs = null;
    ['donne', 'demande'].forEach(function (k) { EX.f[k] = { q: '', rar: 'all', only: false }; });
    $$('#exModal [data-q]').forEach(function (i) { i.value = ''; }); $$('#exModal [data-only]').forEach(function (i) { i.checked = false; });
    const a = AM.list && AM.list.find(function (x) { return x.pseudo === p; });
    $('#exWho').innerHTML = avatarHTML(a ? a.avatar : null, p);
    $('#exModal h2').textContent = 'Échange avec ' + p;
    renderEx(); openModal('#exModal');
    try { EX.theirs = await rpc('collection_ami', { p_pseudo: p }); } catch (e) { toast(e.message, true); closeModal($('#exModal')); return; }
    renderEx();
  }
  function renderEx() {
    ['donne', 'demande'].forEach(function (side) {
      const box = $('#exModal [data-side="' + side + '"]'), sel = EX[side], f = EX.f[side];
      const col = side === 'donne' ? (S.collection || {}) : (EX.theirs || {});
      box.querySelector('[data-count]').textContent = sel.length + '/5';
      let sl = ''; for (let i = 0; i < 5; i++) sl += sel[i] ? '<button class="ex-slot" type="button" data-ex-rm="' + side + ':' + i + '" title="Retirer">' + miniCard(sel[i]) + '</button>' : '<div class="ex-slot"></div>';
      box.querySelector('[data-slots]').innerHTML = sl;
      box.querySelector('[data-rar]').innerHTML = [['all', 'Toutes']].concat(RAR.slice().reverse().map(function (r) { return [r.id, RLABEL[r.id] || r.name]; })).filter(function (r) { return r[0] === 'all' || CATALOG.some(function (c) { return c.rarity === r[0]; }); })
        .map(function (r) { return '<button type="button" data-ex-rar="' + side + ':' + r[0] + '" aria-pressed="' + (f.rar === r[0]) + '">' + r[1] + '</button>'; }).join('');
      if (side === 'demande' && !EX.theirs) { box.querySelector('[data-pick]').innerHTML = '<p class="am-empty">Chargement de sa collection…</p>'; return; }
      const q = f.q.trim().toLowerCase();
      const list = CATALOG.filter(function (c) { const n = col[c.id] || 0; return n > 0 && (f.rar === 'all' || c.rarity === f.rar) && (!q || (c.name + ' ' + c.game).toLowerCase().indexOf(q) >= 0) && (!f.only || (side === 'donne' ? n >= 2 : !owns(c.id))); }).sort(rankSort);
      box.querySelector('[data-pick]').innerHTML = list.length ? list.map(function (c) {
        const n = col[c.id], left = n - sel.filter(function (x) { return x === c.id; }).length;
        return '<button class="ex-pc" type="button" data-ex-add="' + side + ':' + c.id + '"' + (left <= 0 || sel.length >= 5 ? ' disabled' : '') + ' title="' + esc(c.name) + '">' + miniCard(c.id) + (n > 1 ? '<span class="n">×' + n + '</span>' : '') + (side === 'demande' && !owns(c.id) ? '<span class="nw">NOUVELLE</span>' : '') + '</button>';
      }).join('') : '<p class="am-empty">' + (side === 'donne' ? 'Aucune carte ici.' : 'Rien à afficher.') + '</p>';
    });
    const n = EX.donne.length + EX.demande.length;
    $('#exSend').disabled = !n || !EX.theirs;
    $('#exHint').textContent = !n ? 'Choisis jusqu\'à 5 cartes de chaque côté.' : !EX.demande.length ? 'Tu offres ces cartes sans rien demander en retour.' : !EX.donne.length ? 'Tu demandes ces cartes sans rien donner en retour.' : 'Ton ami recevra la proposition et pourra l\'accepter ou la refuser.';
  }
  $('#exModal').addEventListener('click', function (e) {
    const t = e.target.closest('button, .modal-bg'); if (!t) return;
    const d = t.dataset;
    if (d.exClose !== undefined) { closeModal($('#exModal')); return; }
    const keep = function (side) { const pk = $('#exModal [data-side="' + side + '"] [data-pick]'), st = pk.scrollTop; renderEx(); pk.scrollTop = st; };
    if (d.exAdd) { const a = d.exAdd.split(':'); if (EX[a[0]].length < 5) EX[a[0]].push(+a[1]); keep(a[0]); return; }
    if (d.exRm) { const a = d.exRm.split(':'); EX[a[0]].splice(+a[1], 1); keep(a[0]); return; }
    if (d.exRar) { const a = d.exRar.split(':'); EX.f[a[0]].rar = a[1]; renderEx(); return; }
  });
  $$('#exModal [data-q]').forEach(function (i) { i.addEventListener('input', function () { EX.f[i.closest('[data-side]').dataset.side].q = i.value; renderEx(); }); });
  $$('#exModal [data-only]').forEach(function (i) { i.addEventListener('change', function () { EX.f[i.closest('[data-side]').dataset.side].only = i.checked; renderEx(); }); });
  $('#exSend').addEventListener('click', async function () {
    const btn = this; busy(btn, true, 'Envoi…');
    try {
      await rpc('proposer_echange', { p_pseudo: EX.who, p_donne: EX.donne, p_demande: EX.demande });
      closeModal($('#exModal')); toast('Proposition envoyée à ' + EX.who + '.'); AM.tab = 'cours';
      if (!$('[data-view="amis"]').hidden) loadAmis();
    } catch (err) { toast(err.message, true); }
    busy(btn, false);
  });

  // =====================================================================
  // Arène : mode classé 1v1 (decks, matchs, saison)
  // =====================================================================
  const PV = window.CLUTCH;
  window.PVP_NAMES = window.CLUTCH_NAMES = {}; CATALOG.forEach(function (c) { window.CLUTCH_NAMES[c.id] = c.name.split(' — ')[0]; });
  const TIERS = [[0, 'Bronze'], [100, 'Argent'], [250, 'Or'], [450, 'Platine'], [700, 'Diamant'], [1000, 'Légende']];
  function tierOf(p) { let i = 0; TIERS.forEach(function (t, k) { if (p >= t[0]) i = k; }); return { nom: TIERS[i][1], min: TIERS[i][0], next: TIERS[i + 1] ? TIERS[i + 1][0] : null, nextNom: TIERS[i + 1] ? TIERS[i + 1][1] : null }; }
  const rankBadge = function (nom, sm) { return '<span class="rk-badge tier tier-' + nom + (sm ? ' sm' : '') + '"><b>' + nom.charAt(0) + '</b></span>'; };
  const FAMN = { FPS: 'FPS', MOBA: 'MOBA', RTS: 'Stratégie', COMBAT: 'Combat', SPORT: 'Rocket League', MULTI: 'Multi-jeux' };
  const cardName = function (cid) { return window.CLUTCH_NAMES[cid] || (PV.DEFS[cid] && PV.DEFS[cid].nom) || ''; };
  // Améliorations de boutique : icône en attendant les visuels (assets/upg/<icône>.webp)
  const UPI = { casque: '🎧', souris: '🖱️', boisson: '🥤', trousse: '🩹', grenade: '💣', maillot: '👕', chaise: '🪑', clavier: '⌨️', drone: '🛸', megaphone: '📣', ecran: '🖥️', garde: '🛡️', regime: '🥗', mental: '🧠', fusil: '🎯', coach: '📋', contrat: '📜', trophee: '🏆', orbitale: '☄️', routine: '⏱️', instinct: '🩸' };
  // visuel absent : on garde l'emoji (pas de gestionnaire en ligne à cause de la CSP)
  document.addEventListener('error', function (e) { const t = e.target; if (t && t.tagName === 'IMG' && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains('up-ic')) t.remove(); }, true);
  function upTile(cid) {
    const d = PV.DEFS[cid], r = { C: 'common', P: 'uncommon', E: 'epic', L: 'legend' }[d.r] || 'common';
    return '<div class="up-tile r-' + r + '"><span class="up-ic">' + (UPI[d.ic] || '◆') + '<img src="assets/upg/' + d.ic + '.webp" alt=""></span><b>' + esc(d.nom) + '</b><small>' + (d.ab ? 'Capacité · recharge ' + d.ab.cd : 'Passif') + '</small><p>' + esc(PV.cardText(cid)) + '</p></div>';
  }
  const GLAB = { CS: 'Counter-Strike', LoL: 'League of Legends', Dota: 'Dota 2', Val: 'Valorant', CoD: 'Call of Duty', RL: 'Rocket League', SC2: 'StarCraft II', BW: 'Brood War', WC3: 'Warcraft III', OW: 'Overwatch', FN: 'Fortnite', Quake: 'Quake', Halo: 'Halo', R6: 'Rainbow Six', Smash: 'Smash Bros.', SF: 'Street Fighter', FGC: 'Jeux de combat', Tekken: 'Tekken', Multi: 'Multi-jeux' };
  const isJ = function (cid) { return PV.DEFS[cid] && PV.DEFS[cid].k === 'J'; };
  function typeLine(cid) {
    const d = PV.DEFS[cid], c = BY_ID[cid];
    return (d.k === 'J' ? (c && c.type === 'Joueuse' ? 'Joueuse' : 'Joueur') : 'Mercato · ' + PV.MTYPE[d.m]) + ' · ' + GLAB[d.g];
  }
  // Texte d'une carte : capacité (joueurs) ou effet (Mercato), puis les passifs
  function textHTML(cid) {
    const d = PV.DEFS[cid]; if (!d) return '';
    if (d.k !== 'J') return esc(PV.cardText(cid));
    const kw = d.kw.length ? '<i>' + d.kw.map(function (k) { return PV.KWN[k]; }).join(' · ') + '</i>' : '';
    return (kw ? kw + '<br>' : '') + d.ab.map(function (ab) { return '<i>' + esc(ab.n) + ' ⟳' + ab.cd + '</i>' + esc(PV.capText(ab)); }).join('<br>') + (d.pas.length ? '<br><i>Passif</i>' + esc(PV.cardText(cid)) : '');
  }
  // Carte de jeu = la carte de collection, avec ses textes remplacés par les infos de match
  // o : { a, h, mh, cd, cls, attrs, style }
  function gcHTML(cid, o) {
    o = o || {}; const d = PV.DEFS[cid]; if (!d) return '';
    const c = BY_ID[cid]; if (!c) return '';
    let stats, cost, lbl;
    if (d.k === 'J') {
      const a = o.a != null ? o.a : d.atq, h = o.h != null ? o.h : d.pv, mh = o.mh != null ? o.mh : d.pv;
      stats = '<span class="gm-stats"><span class="gm-hp' + (h < mh ? ' dn' : mh > d.pv ? ' up' : '') + '"><b>' + h + '</b><small>PV</small></span></span>';
      cost = d.ab.length; lbl = 'CAPACITÉ' + (d.ab.length > 1 ? 'S' : '');
    } else { stats = '<span class="gm-stats"><span class="gm-sp"><b>' + PV.MTYPE[d.m] + '</b></span></span>'; cost = d.prix; lbl = 'HYPE'; }
    const G = { cost: cost, lbl: lbl, stats: stats, fx: textHTML(cid), type: typeLine(cid) };
    return '<div class="gc ' + (d.k === 'J' ? 'gj' : 'gm gm-' + d.m) + (o.cls ? ' ' + o.cls : '') + '" data-cid="' + cid + '"' + (o.attrs || '') + (o.style ? ' style="' + o.style + '"' : '') + '>' +
      '<div class="cc mini ' + finish(c) + '" style="' + cardStyle(c) + '">' + cardInner(c, G).replace(/ loading="lazy"/g, '') + corners(c) + '</div></div>';
  }
  // Grande carte + explication des mots-clés et des termes
  const TERMS = { 'Timeout': 'le joueur passe sa prochaine action.', 'silence': 'il perd ses mots-clés et ses passifs.', 'armure': 'absorbe les dégâts avant les PV.', 'Hype': 'la monnaie du match : elle sert à acheter au Mercato.', 'Solo': 'les joueurs de jeux en 1 contre 1 brillent seuls.' };
  const bigCard = function (cid) {
    if (PV.DEFS[cid] && PV.DEFS[cid].k === 'U') return '<div class="gbig-w">' + upTile(cid) + '</div>';
    const d = PV.DEFS[cid], txt = PV.cardText(cid) + (d.k === 'J' ? ' ' + d.ab.map(PV.capText).join(' ') : '');
    let tips = (d.k === 'J' ? d.kw.map(function (k) { return '<p><b>' + PV.KWN[k] + '</b>' + esc(PV.KWTIP[k]) + '</p>'; }).join('') : '<p><b>' + PV.MTYPE[d.m] + '</b>' + esc({ act: 'effet immédiat, la carte est ensuite défaussée.', map: 'remplace le terrain : son effet vaut pour les deux équipes.', club: 'ton club : un passif d\'équipe permanent (un seul à la fois).', obj: 'à attacher à un de tes joueurs (un objet par joueur).' }[d.m]) + '</p>');
    Object.keys(TERMS).forEach(function (k) { if (txt.indexOf(k) >= 0) tips += '<p><b>' + k.charAt(0).toUpperCase() + k.slice(1) + '</b>' + TERMS[k] + '</p>'; });
    return '<div class="gbig-w">' + gcHTML(cid, { cls: 'gbig' }) + (tips ? '<div class="gtips">' + tips + '</div>' : '') + '</div>';
  };

  // ---------- Appels au serveur de match (ou simulation locale en mode démo) ----------
  async function pvpCall(action, body) {
    body = Object.assign({ action: action }, body || {});
    if (!sb) return rpc('pvp_demo', body);
    const r = await sb.functions.invoke('pvp', { body: body });
    if (r.error) {
      let msg = 'Le serveur de match ne répond pas, réessaie.';
      try { const j = await r.error.context.json(); if (j && j.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    }
    return r.data;
  }

  // ---------- Page Arène ----------
  const ARN = { me: null, decks: null, board: null, sel: null };
  try { ARN.sel = +localStorage.getItem('clutch-pvp-deck') || null; } catch (e) {}
  async function loadArene() {
    renderArene();
    try {
      const jobs = [rpc('classement_pvp')];
      if (USER) jobs.push(rpc('mon_pvp'), rpc('mes_decks'));
      const r = await Promise.allSettled(jobs), val = function (k) { return r[k] && r[k].status === 'fulfilled' ? r[k].value : null; };
      ARN.board = val(0) || ARN.board || [];
      if (USER) { ARN.me = val(1) || ARN.me; ARN.decks = val(2) || ARN.decks || []; } else { ARN.me = null; ARN.decks = null; }
      const bad = r.find(function (x) { return x.status === 'rejected'; }); if (bad) toast(bad.reason.message, true);
    } catch (e) { toast(e.message, true); }
    renderArene();
  }
  // Decks de départ (les mêmes listes sont dans la base : réglage « decks_depart »)
  const DEPART = {"FPS":[39,40,42,46,43,21,21,25,13,188,189,189,181,181,182],"MOBA":[33,34,36,37,38,15,15,31,5,191,191,181,181,182,18],"SPORT":[205,206,207,208,209,20,20,202,195,195,196,196,197,184,181],"COMBAT":[213,214,215,216,217,193,193,194,194,200,200,55,66,83,181],"RTS":[223,224,110,111,226,192,192,198,198,199,59,54,2,87,181]};
  const DEPART_NOM = { FPS: 'Départ FPS', MOBA: 'Départ MOBA', RTS: 'Départ RTS', COMBAT: 'Départ Combat', SPORT: 'Départ Rocket League' };
  const DEPART_TXT = { FPS: '4 joueurs Counter-Strike + 1 Valorant. Des tirs précis et des maps qui les renforcent.', MOBA: '5 joueurs League of Legends : grosse synergie d\'équipe et du soin.',
    SPORT: '5 joueurs Rocket League : rapides, solides en défense, des démolitions.', COMBAT: 'Street Fighter, Smash, Tekken : duels, armure et combos.', RTS: 'StarCraft et Warcraft III : des attaques en essaim et du bunker.' };
  function departHTML() {
    return '<div class="ar-depart"><h4>🎁 Ton deck de départ</h4><p>Choisis une famille : tu reçois 15 cartes (5 joueurs + 10 cartes pour ta boutique) et un line-up prêt à jouer. Une seule fois.</p><div class="ar-depart-opts">' +
      ['FPS', 'MOBA', 'SPORT', 'COMBAT', 'RTS'].map(function (f) {
        return '<button type="button" data-depart="' + f + '"><span class="ar-fan">' + DEPART[f].slice(0, 3).map(function (x) { return miniCard(x); }).join('') +
          '</span><b>' + esc(FAMN[f]) + '</b><small>' + DEPART_TXT[f] + '</small></button>';
      }).join('') + '</div></div>';
  }
  function renderArene() {
    const me = ARN.me || { points: 0, victoires: 0, defaites: 0, nuls: 0, position: null, saison: null, a_recuperer: [] };
    const t = tierOf(me.points);
    const hero = $('.ar-hero'); hero.className = 'ar-hero tier tier-' + t.nom;
    $('#arRank').innerHTML = rankBadge(t.nom) + '<h3>' + t.nom + '</h3><span class="pts">' + fmt(me.points) + ' pts' + (t.next ? ' · ' + (t.next - me.points) + ' pour ' + t.nextNom : '') + '</span>' +
      '<div class="track"><i style="width:' + (t.next ? ((me.points - t.min) / (t.next - t.min) * 100).toFixed(1) : 100) + '%"></i></div>' +
      '<div class="wl"><span><b>' + me.victoires + '</b> V</span><span><b>' + me.defaites + '</b> D</span>' + (me.position && USER ? '<span><b>#' + me.position + '</b></span>' : '') + '</div>';
    const mois = me.saison ? new Date(me.saison + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : '';
    $('#arSeason').textContent = mois ? 'Saison ' + mois : 'Saison en cours';
    if (me.fin) { const j = Math.max(0, Math.ceil((Date.parse(me.fin) - now()) / 864e5)); $('#arEnds').textContent = 'Fin dans ' + j + ' jour' + (j > 1 ? 's' : ''); }
    const decks = ARN.decks || [], valid = decks.filter(function (d) { return d.valide; });
    if (!valid.some(function (d) { return d.id === ARN.sel; })) ARN.sel = valid.length ? valid[0].id : null;
    $('#arDeck').innerHTML = valid.length ? valid.map(function (d) { return '<option value="' + d.id + '"' + (d.id === ARN.sel ? ' selected' : '') + '>' + esc(d.nom) + '</option>'; }).join('') : '<option value="">Crée d\'abord un deck</option>';
    $('#arDeck').disabled = !valid.length || !USER;
    const play = $('#arPlay');
    play.textContent = !USER ? 'Se connecter pour jouer' : me.en_cours ? 'Reprendre le match' : 'Jouer un match classé';
    play.disabled = USER && !me.en_cours && !valid.length;
    $('#arTrain').disabled = play.disabled; $('#arTrain').hidden = $('#arDiff').hidden = !!me.en_cours;
    $('#arClaim').innerHTML = (me.a_recuperer || []).map(function (x) { return '<div class="ar-claim">🏆 Saison ' + esc(x.saison) + ' terminée au rang <b>' + esc(x.rang) + '</b><button class="btn btn-gold btn-sm" type="button" data-claim-season="' + esc(x.saison) + '">Récupérer mes récompenses</button></div>'; }).join('');
    // decks
    $('#arDecks').innerHTML = !USER ? '<p class="am-empty">Connecte-toi pour créer tes decks.</p>' : !ARN.decks ? '<p class="am-empty">Chargement…</p>' :
      (ARN.me && ARN.me.depart === false ? departHTML() : '') + (decks.length ? decks.map(function (d) {
        const top = d.cartes.filter(isJ).slice(0, 5);
        const syn = PV.synergies(d.cartes), main = syn.length ? syn.slice(0, 2).map(function (x) { return x.l; }).join(' · ') : FAMN[PV.deckFamily(d.cartes)];
        const err = d.valide ? null : PV.deckError(d.cartes, S && S.collection);
        return '<div class="ar-deck' + (d.id === ARN.sel ? ' sel' : '') + '"><div class="ar-fan">' + top.map(function (x) { return miniCard(x); }).join('') + '</div>' +
          '<div class="ar-deck-in"><b>' + esc(d.nom) + '</b><small>' + esc(main) + '</small>' + (d.valide ? '' : '<small class="bad">' + esc(d.cartes.length !== 5 ? 'Ancien format : à refaire (5 joueurs)' : err || 'Il te manque des cartes de ce deck') + '</small>') + '</div>' +
          (d.valide && d.id !== ARN.sel ? '<button class="btn btn-ghost btn-sm" type="button" data-deck-sel="' + d.id + '">Choisir</button>' : '') +
          '<button class="btn btn-dark btn-sm" type="button" data-deck-edit="' + d.id + '">Modifier</button></div>';
      }).join('') : '<p class="am-empty">Aucun deck pour l\'instant. Crée ton premier line-up de 5 joueurs.</p>');
    // classement
    const b = ARN.board;
    $('#arBoard').innerHTML = !b ? '<p class="am-empty">Chargement…</p>' : b.length ? b.map(function (r, i) {
      const t2 = tierOf(r.points), mine = S && r.pseudo === S.pseudo;
      return '<div class="ar-row tier tier-' + t2.nom + (mine ? ' me' : '') + '" data-player="' + esc(r.pseudo) + '"><span class="pos">' + (i + 1) + '</span>' + avatarHTML(r.avatar, r.pseudo) +
        '<span class="who"><b>' + esc(r.pseudo) + '</b><small>' + t2.nom + ' · ' + r.victoires + ' V / ' + r.defaites + ' D</small></span><span class="pt">' + fmt(r.points) + '</span></div>';
    }).join('') : '<p class="am-empty">Personne n\'a encore joué cette saison. Sois le premier !</p>';
  }
  $('#arDeck').addEventListener('change', function () { ARN.sel = +this.value || null; try { localStorage.setItem('clutch-pvp-deck', ARN.sel); } catch (e) {} renderArene(); });
  $('#arPlay').addEventListener('click', function () { if (!USER) { openAuth('login'); return; } startMatch(); });
  try { const v = localStorage.getItem('clutch-diff'); if (v) $('#arDiff').value = v; } catch (x) {}
  $('#arDiff').addEventListener('change', function () { try { localStorage.setItem('clutch-diff', this.value); } catch (x) {} });
  $('#arTrain').addEventListener('click', function () { if (!USER) { openAuth('login'); return; } if (ARN.me && ARN.me.en_cours) { startMatch(); return; } startBot(true); });
  document.addEventListener('click', function (e) {
    const t = e.target.closest('[data-deck-edit], [data-deck-sel], [data-claim-season], [data-depart], .ar-row[data-player]'); if (!t) return;
    if (t.dataset.depart) {
      if (!confirm('Prendre le deck de départ ' + FAMN[t.dataset.depart] + ' ? Tu ne pourras en choisir qu\'un.')) return;
      $$('[data-depart]').forEach(function (b) { b.disabled = true; });
      rpc('choisir_depart', { p_famille: t.dataset.depart }).then(function (id) { if (id) { ARN.sel = id; try { localStorage.setItem('clutch-pvp-deck', id); } catch (x) {} } toast('Deck ' + DEPART_NOM[t.dataset.depart] + ' ajouté : 15 cartes dans ta collection !'); ARN.decks = null; return refresh(); })
        .then(function () { return loadArene(); }).catch(function (x) { toast(x.message, true); loadArene(); });
      return;
    }
    if (t.dataset.deckEdit) { openDeck(t.dataset.deckEdit); return; }
    if (t.dataset.deckSel) { ARN.sel = +t.dataset.deckSel; try { localStorage.setItem('clutch-pvp-deck', ARN.sel); } catch (x) {} renderArene(); return; }
    if (t.dataset.claimSeason) {
      busy(t, true);
      rpc('recuperer_saison', { p_saison: t.dataset.claimSeason }).then(function (r) { toast('+' + r.boosters + ' boosters pour ta saison (' + r.rang + (r.position <= 10 ? ', top ' + r.position : '') + ') !'); return refresh(); }).then(loadArene).catch(function (x) { toast(x.message, true); busy(t, false); });
      return;
    }
    if (t.classList.contains('ar-row')) location.hash = '#joueur/' + encodeURIComponent(t.dataset.player);
  });

  // ---------- Éditeur de deck ----------
  const DK = { id: null, nom: '', cards: [], q: '', fam: '', cost: '', pw: null };
  function openDeck(id) {
    if (!USER || !S) { openAuth('login'); return; }
    const d = id === 'new' ? null : (ARN.decks || []).find(function (x) { return x.id === +id; });
    Object.assign(DK, { id: d ? d.id : null, nom: d ? d.nom : 'Deck ' + ((ARN.decks || []).length + 1), cards: [], q: '', fam: '', cost: '', pw: null, theme: null });
    if (d) d.cartes.forEach(function (x) { if (PV.DEFS[x] && owns(x) && dkCount(x) < dkMax(x) && dkRoom(x)) DK.cards.push(x); });
    $('#dkName').value = DK.nom; $('#dkQ').value = ''; $('#dkFam').value = '';
    $('#dkDel').hidden = !DK.id; $('#dkErr').textContent = '';
    $('#dkPrev').hidden = true;
    openModal('#dkModal'); renderDeck();
  }
  const dkMax = function (cid) { return isJ(cid) && ((S.collection || {})[cid] || 0) > 0 ? 1 : 0; };
  const dkCount = function (cid) { return DK.cards.filter(function (x) { return x === cid; }).length; };
  const dkJ = function () { return DK.cards.filter(isJ).length; };
  const dkRoom = function (cid) { return isJ(cid) && dkJ() < PV.LINEUP && !DK.cards.some(function (x) { return x !== cid && PV.DEFS[x].nom === PV.DEFS[cid].nom; }); };
  const shopPool = function () { return CATALOG.filter(function (c) { return owns(c.id) && PV.DEFS[c.id] && PV.DEFS[c.id].k === 'M'; }); };
  function renderDeck() {
    const n = DK.cards.length;
    $('#dkCount').textContent = n + '/5 joueurs'; $('#dkCount').classList.toggle('ok', n === 5);
    $('#dkCurve').innerHTML = '';
    const pool = shopPool(), ty = {}; pool.forEach(function (c) { const m = PV.DEFS[c.id].m; ty[m] = (ty[m] || 0) + 1; });
    $('#dkSyn').innerHTML = '<span title="Les cartes non-joueur de ta collection : la boutique en tire 3 au hasard tous les ' + PV.SHOP_EVERY + ' tours">Boutique <b>' + pool.length + '</b></span>' + Object.keys(ty).map(function (m) { return '<span>' + PV.MTYPE[m] + 's <b>' + ty[m] + '</b></span>'; }).join('');
    const syn = PV.synergies(DK.cards);
    $('#dkPw').innerHTML = syn.length ? syn.map(function (x) { return '<div class="dk-pwb on"><b>' + esc(x.l) + '</b><small>' + (x.a ? '+' + x.a + ' dégâts ' : '') + (x.h ? '+' + x.h + ' PV' : '') + ' pour ces joueurs</small></div>'; }).join('') : '<p class="dk-note">Aucune pour l\'instant.</p>';
    const ec = {}; DK.cards.forEach(function (c) { const e = PV.DEFS[c] && PV.DEFS[c].el; if (e) ec[e] = (ec[e] || 0) + 1; });
    if (Object.keys(ec).length) $('#dkPw').insertAdjacentHTML('beforeend', '<div class="dk-pwb on dk-els"><b>Éléments</b><small>' + PV.EL.filter(function (e) { return ec[e]; }).map(function (e) { return elIcon(e) + ' ' + esc(PV.ELN[e]) + ' ×' + ec[e]; }).join(' · ') + '</small></div>');
    $('#dkPwNote').textContent = '2+ joueurs du même jeu, 3+ de la même famille ou 2+ du même club se renforcent.';
    const q = DK.q.trim().toLowerCase();
    const list = CATALOG.filter(function (c) { const d = PV.DEFS[c.id]; return d && d.k === 'J' && owns(c.id) && (!DK.fam || d.fam === DK.fam) && (!q || (c.name + ' ' + c.game).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return RORDER[b.rarity] - RORDER[a.rarity] || a.id - b.id; });
    $('#dkGrid').innerHTML = list.length ? list.map(function (c) {
      const k = dkCount(c.id);
      return '<div class="dk-pc' + (k ? ' in' : '') + (k || !dkRoom(c.id) ? ' full' : '') + '" role="button" tabindex="0" data-dk-add="' + c.id + '" data-cid="' + c.id + '">' + gcHTML(c.id) +
        (k ? '<button class="dk-minus" type="button" data-dk-rm="' + c.id + '" aria-label="Retirer">−</button>' : '') +
        '<span class="n' + (k ? ' in' : '') + '">' + (k ? 'Dans le line-up' : 'Ajouter') + '</span></div>';
    }).join('') : '<p class="am-empty">Aucun joueur ne correspond.</p>';
    $('#dkList').innerHTML = (n ? DK.cards.map(function (x) {
      const c = BY_ID[x], d = PV.DEFS[x];
      return '<div class="dk-li r-' + c.rarity + '" data-cid="' + x + '"><i>' + d.ab.length + '</i><span>' + esc(cardName(x)) + '</span><small>' + esc(PV.GN[d.g] || d.g) + ' · ' + d.pv + ' PV</small>' +
        '<button type="button" class="dk-rm" data-dk-rm="' + x + '" aria-label="Retirer" title="Retirer">−</button></div>';
    }).join('') : '<p class="am-empty">Ton line-up est vide. Clique sur un joueur à gauche pour l\'ajouter.</p>') +
      '<p class="dk-note" style="margin-top:10px">Tes <b>' + pool.length + '</b> cartes non-joueur (actions, terrains, clubs, objets) forment ta <b>boutique</b> : 3 au hasard tous les ' + PV.SHOP_EVERY + ' tours, de plus en plus rares au fil du match.</p>';
    $('#dkCount2').textContent = n + '/5'; $('#dkClear').hidden = !n;
    $('#dkSave').disabled = n !== 5;
  }
  // Deck automatique : un thème (jeu, famille ou club), puis les meilleurs joueurs de ce thème avec un peu de hasard
  const GAMEN = GLAB;
  function deckThemes() {
    const own = CATALOG.filter(function (c) { return owns(c.id) && isJ(c.id); }).map(function (c) { return PV.DEFS[c.id]; }), T = [];
    const by = function (f) { const n = {}; own.forEach(function (d) { f(d).forEach(function (k) { n[k] = (n[k] || 0) + 1; }); }); return n; };
    const g = by(function (d) { return [d.g]; }), fm = by(function (d) { return [d.fam]; }), cl = by(function (d) { return d.tags.filter(function (t) { return t.indexOf('club:') === 0; }); });
    Object.keys(g).forEach(function (k) { if (g[k] >= 3) T.push({ k: 'g', v: k, fam: own.find(function (d) { return d.g === k; }).fam, nom: GAMEN[k] || k, w: 3 }); });
    Object.keys(fm).forEach(function (k) { if (fm[k] >= 5) T.push({ k: 'f', v: k, nom: FAMN[k], w: 2 }); });
    Object.keys(cl).forEach(function (k) { if (cl[k] >= 2) T.push({ k: 'c', v: k, nom: (window.CLUTCH_CLUBS || {})[k.slice(5)] || k.slice(5), w: 1.5 }); });
    return T;
  }
  function fitTheme(d, th) {
    if (!th) return 0;
    return th.k === 'g' ? (d.g === th.v ? 10 : -6) : th.k === 'c' ? (d.tags.indexOf(th.v) >= 0 ? 12 : -6) : d.fam === th.v ? 9 : -6;
  }
  function autoFill(fresh) {
    let th = null;
    if (fresh) {
      const T = deckThemes(); if (!T.length) { toast('Pas assez de joueurs pour un deck à thème.', true); return; }
      let r = Math.random() * T.reduce(function (a, t) { return a + t.w; }, 0);
      th = T.find(function (t) { r -= t.w; return r <= 0; }) || T[0];
      DK.cards = [];
      if (/^Deck \d+$/.test(DK.nom) || DK.theme) { DK.nom = th.nom.slice(0, 24); $('#dkName').value = DK.nom; }
      DK.theme = th;
    } else if (DK.cards.length) {
      const g = {}; DK.cards.forEach(function (x) { const d = PV.DEFS[x]; g[d.g] = (g[d.g] || 0) + 1; });
      const top = Object.keys(g).sort(function (a, b) { return g[b] - g[a]; })[0];
      th = top ? { k: 'g', v: top } : null;
    } else th = DK.theme || null;
    const RB = { C: 0, P: .5, E: 1, L: 1.6, S: 1.8, G: 2.2 }, noise = {};
    const score = function (c) { const d = PV.DEFS[c.id]; if (noise[c.id] == null) noise[c.id] = Math.random() * 3; return fitTheme(d, th) + RB[d.r] * 2 + d.pv / 250 + noise[c.id]; };
    CATALOG.filter(function (c) { return owns(c.id) && isJ(c.id); }).sort(function (a, b) { return score(b) - score(a); })
      .forEach(function (c) { if (!dkCount(c.id) && dkRoom(c.id)) DK.cards.push(c.id); });
    renderDeck();
    if (fresh) toast('Deck aléatoire : thème ' + th.nom + '.');
  }
  $('#dkModal').addEventListener('click', function (e) {
    const t = e.target.closest('[data-dk-rm], [data-dk-add], [data-dk-pw], [data-dk-close], #dkClear, .modal-bg'); if (!t || t.disabled) return;
    if (t.dataset.dkClose !== undefined) { closeModal($('#dkModal')); return; }
    const keep = function () { const g = $('#dkGrid'), st = g.scrollTop; renderDeck(); g.scrollTop = st; };
    if (t.dataset.dkAdd) { const id = +t.dataset.dkAdd; if (!dkRoom(id)) { toast(dkJ() >= PV.LINEUP ? 'Ton line-up a déjà 5 joueurs.' : 'Ce joueur est déjà dans ton line-up.', true); return; } if (dkCount(id) < dkMax(id)) DK.cards.push(id); keep(); return; }
    if (t.dataset.dkRm) { const i = DK.cards.lastIndexOf(+t.dataset.dkRm); if (i >= 0) DK.cards.splice(i, 1); keep(); return; }
    if (t.id === 'dkClear') { DK.cards = []; renderDeck(); return; }
  });
  // Aperçu flottant de la carte survolée
  $('#dkModal').addEventListener('mouseover', function (e) {
    const g = e.target.closest('[data-cid]'), pv = $('#dkPrev');
    if (!g || !matchMedia('(hover: hover)').matches) { pv.hidden = true; return; }
    if (pv._c !== g.dataset.cid) { pv.innerHTML = bigCard(+g.dataset.cid); pv._c = g.dataset.cid; }
    pv.hidden = false;
  });
  $('#dkModal').addEventListener('mouseleave', function () { $('#dkPrev').hidden = true; });
  $('#dkQ').addEventListener('input', function () { DK.q = this.value; renderDeck(); });
  $('#dkFam').addEventListener('change', function () { DK.fam = this.value; renderDeck(); });
  $('#dkName').addEventListener('input', function () { DK.nom = this.value; });
  $('.dk-foot').insertAdjacentHTML('afterbegin', '');
  $('#dkErr').insertAdjacentHTML('beforebegin', '<button class="btn btn-dark btn-sm" type="button" id="dkRand">🎲 Deck aléatoire</button><button class="btn btn-dark btn-sm" type="button" id="dkAuto">Compléter</button>');
  $('#dkAuto').addEventListener('click', function () { autoFill(false); });
  $('#dkRand').addEventListener('click', function () { autoFill(true); });
  $('#dkSave').addEventListener('click', async function () {
    const err = PV.deckError(DK.cards, S.collection); if (err) { $('#dkErr').textContent = err; return; }
    const btn = this; busy(btn, true, 'Enregistrement…');
    try { const id = await rpc('sauver_deck', { p_id: DK.id, p_nom: DK.nom.trim() || 'Mon deck', p_cartes: DK.cards.slice(), p_pouvoir: PV.deckFamily(DK.cards) }); ARN.sel = id; try { localStorage.setItem('clutch-pvp-deck', id); } catch (x) {} closeModal($('#dkModal')); toast('Deck enregistré.'); loadArene(); }
    catch (x) { $('#dkErr').textContent = x.message; }
    busy(btn, false);
  });
  $('#dkDel').addEventListener('click', async function () {
    if (!this.classList.contains('sure')) { this.classList.add('sure'); this.textContent = 'Confirmer la suppression'; return; }
    try { await rpc('supprimer_deck', { p_id: DK.id }); closeModal($('#dkModal')); toast('Deck supprimé.'); loadArene(); } catch (x) { toast(x.message, true); }
    this.classList.remove('sure'); this.textContent = 'Supprimer';
  });

  // ---------- Match ----------
  const MT = { id: null, seq: 0, v: null, adv: '', sel: null, busy: false, live: false, classe: true, deadline: 0, ver: 0, polling: false };
  const QU = { on: false, t0: 0, kind: '', defi: null, tick: null };
  const wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  // « Jouer » : reprendre le match en cours, sinon chercher un vrai adversaire
  async function startMatch() {
    if (ARN.me && ARN.me.en_cours) {
      const btn = $('#arPlay'); busy(btn, true, 'Chargement…');
      try { const r = await pvpCall('state', { id: ARN.me.en_cours }); if (!r.match) throw new Error('Match introuvable.'); await openMatch(r.match, [], true); }
      catch (e) { toast(e.message, true); }
      busy(btn, false); renderArene(); return;
    }
    if (!ARN.sel) { toast('Choisis d\'abord un deck complet.', true); return; }
    searchStart('queue');
  }
  // Match contre l'ordinateur (si personne n'est trouvé)
  async function startBot(training) {
    if (!ARN.sel) { toast('Choisis d\'abord un deck complet.', true); return; }
    if (startBot.busy) return;
    startBot.busy = true; const tb = $('#arTrain'); busy(tb, true, 'Chargement…');
    try { const r = await pvpCall('start', { deck: ARN.sel, training: !!training, diff: $('#arDiff').value }); if (!r.match) throw new Error('Match introuvable.'); await openMatch(r.match, r.steps || [], r.resumed); }
    catch (e) { toast(e.message, true); }
    startBot.busy = false; busy(tb, false);
    renderArene();
  }
  // ---------- Recherche d'adversaire / attente d'un défi ----------
  function searchUI(title, sub) {
    $('#pqTitle').textContent = title; $('#pqSub').textContent = sub; $('#pqBot').hidden = true; $('#pqTime').textContent = '0:00';
    $('#pvpQueue').hidden = false;
    clearInterval(QU.tick);
    QU.tick = setInterval(function () {
      const s = Math.floor((Date.now() - QU.t0) / 1000);
      $('#pqTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      if (QU.kind === 'queue' && s >= 20) { $('#pqBot').hidden = false; $('#pqSub').textContent = 'Personne pour l\'instant. Tu peux continuer d\'attendre ou jouer contre l\'IA.'; }
    }, 500);
  }
  function searchStop() { QU.on = false; clearInterval(QU.tick); $('#pvpQueue').hidden = true; }
  async function searchStart(kind, defi, ami) {
    Object.assign(QU, { on: true, t0: Date.now(), kind: kind, defi: defi || null });
    searchUI(kind === 'queue' ? 'Recherche d\'un adversaire' : 'Défi envoyé à ' + ami, kind === 'queue' ? 'On cherche un joueur de niveau proche…' : 'En attente de sa réponse (2 minutes maximum).');
    if (!sb && kind === 'queue') { await wait(2500); if (!QU.on) return; searchStop(); toast('Mode démo : pas de joueurs en ligne, match contre l\'IA.'); startBot(); return; }
    while (QU.on) {
      try {
        const r = kind === 'queue' ? await pvpCall('queue', { deck: ARN.sel }) : await pvpCall('challenge_state', { defi: QU.defi });
        if (!QU.on) { if (r.match) { searchStop(); await openMatch(r.match, [], r.resumed); } return; }
        if (r.match) { searchStop(); await openMatch(r.match, [], r.resumed); return; }
        if (r.statut === 'refuse' || r.statut === 'expire' || r.statut === 'annule') { searchStop(); toast(r.statut === 'refuse' ? ami + ' a refusé ton défi.' : 'Ton défi a expiré.', true); return; }
      } catch (e) { searchStop(); toast(e.message, true); return; }
      await wait(2000);
    }
  }
  async function searchCancel(toBot) {
    const kind = QU.kind; searchStop();
    try {
      if (kind === 'queue' && sb) {
        const r = await pvpCall('unqueue');
        if (!r.ok) { const r2 = await pvpCall('queue', { deck: ARN.sel }); if (r2.match) { await openMatch(r2.match, [], false); return; } }
      }
      if (kind === 'defi') await pvpCall('challenge_cancel', { defi: QU.defi });
    } catch (e) {}
    if (toBot) startBot();
  }
  $('#pqCancel').addEventListener('click', function () { searchCancel(false); });
  $('#pqBot').addEventListener('click', function () { searchCancel(true); });
  // ---------- Défis entre amis ----------
  async function deckForDuel() {
    if (!ARN.decks) ARN.decks = await rpc('mes_decks');
    const valid = (ARN.decks || []).filter(function (d) { return d.valide; });
    if (!valid.some(function (d) { return d.id === ARN.sel; })) ARN.sel = valid.length ? valid[0].id : null;
    return ARN.sel;
  }
  async function challengeFriend(ami) {
    if (!sb) { toast('Les défis entre amis demandent un compte en ligne.', true); return; }
    try {
      if (!(await deckForDuel())) { toast('Crée d\'abord un deck complet dans l\'Arène.', true); return; }
      const r = await pvpCall('challenge', { ami: ami, deck: ARN.sel });
      searchStart('defi', r.defi, ami);
    } catch (e) { toast(e.message, true); }
  }
  const DEFI = { shown: null };
  async function pollDefis() {
    if (!sb || !USER || !$('#pvpMatch').hidden || QU.on || document.hidden) return;
    let list = []; try { list = await rpc('mes_defis'); } catch (e) { return; }
    const d = list[0], bar = $('#defiBar');
    if (!d) { bar.hidden = true; DEFI.shown = null; return; }
    if (DEFI.shown === d.id) return;
    DEFI.shown = d.id;
    bar.innerHTML = '<span>⚔️ <b>' + esc(d.de) + '</b> te défie en duel amical</span><button class="btn btn-gold btn-sm" type="button" data-defi-ok="' + d.id + '">Accepter</button><button class="btn btn-ghost btn-sm" type="button" data-defi-no="' + d.id + '">Refuser</button>';
    bar.hidden = false;
  }
  setInterval(pollDefis, 7000);
  $('#defiBar').addEventListener('click', async function (e) {
    const ok = e.target.closest('[data-defi-ok]'), no = e.target.closest('[data-defi-no]'); if (!ok && !no) return;
    $('#defiBar').hidden = true;
    try {
      if (no) { await pvpCall('decline', { defi: +no.dataset.defiNo }); return; }
      if (!(await deckForDuel())) { toast('Crée d\'abord un deck complet dans l\'Arène.', true); return; }
      const r = await pvpCall('accept', { defi: +ok.dataset.defiOk, deck: ARN.sel });
      await openMatch(r.match, [], false);
    } catch (x) { toast(x.message, true); }
  });
  async function openMatch(m, steps, resumed) {
    Object.assign(MT, { id: m.id, seq: m.seq, v: m.view, adv: m.adv, sel: null, busy: true, training: !!m.training, live: !!m.live, classe: m.classe !== false, deadline: m.live ? Date.now() + (m.limite || 0) : 0 });
    MT.ver++; MT.hist = []; MT.uc = {}; MT.histNew = 0; histRender(); $('#pmHist').hidden = true;
    $('#pvpMatch').hidden = false; document.body.style.overflow = 'hidden';
    $('#pmEndScreen').hidden = true; $('#pmPrev').hidden = true;
    renderMatch();
    await banner(resumed ? 'Reprise du match' : foeName() + ' t\'affronte' + (MT.live ? (MT.classe ? ' (classé)' : ' (amical)') : ''), 1300);
    if (!resumed && MT.v.turn === 1) await banner(MT.v.mine ? 'Tu commences' : foeName() + ' commence : tes recharges sont avancées d\'un tour', 1500);
    if (steps.length) await playSteps(steps);
    MT.busy = false; renderMatch();
    if (MT.v.mine) turnBanner(true);
    if (MT.live) pollLive();
  }
  function closeMatch() { $('#pvpMatch').hidden = true; document.body.style.overflow = ''; MT.id = null; MT.live = false; loadArene(); }
  // Match en direct : on interroge le serveur pour voir les coups de l'adversaire
  const timerText = function () { if (!MT.live || !MT.v || MT.v.over) return ''; const s = Math.max(0, Math.ceil((MT.deadline - Date.now()) / 1000)); return ' · ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  setInterval(function () {
    if (!MT.live || !MT.v || $('#pvpMatch').hidden) return;
    const tag = $('#pmTurnTag'); tag.textContent = (MT.v.over ? 'Match terminé' : MT.v.mine ? 'Ton tour' : 'Tour de ' + foeName()) + timerText();
    tag.classList.toggle('hurry', MT.deadline - Date.now() < 15000 && !MT.v.over);
    timerRing();
  }, 500);
  async function pollLive() {
    if (MT.polling) return; MT.polling = true;
    const id = MT.id;
    while (MT.id === id && MT.live && !$('#pvpMatch').hidden) {
      await wait(MT.v.mine ? 4000 : 1500);
      if (MT.id !== id || MT.busy) continue;
      const ver = MT.ver, wasMine = MT.v.mine;
      let r; try { r = await pvpCall('state', { id: id, since: MT.seq }); } catch (e) { continue; }
      if (MT.id !== id || MT.ver !== ver || MT.busy || !r.match || r.match.seq < MT.seq) continue;
      if (r.log && r.log.length) { MT.busy = true; await playSteps(r.log); MT.busy = false; }
      MT.v = r.match.view; MT.seq = r.match.seq; MT.deadline = Date.now() + (r.match.limite || 0); renderMatch();
      if (r.res != null) { await wait(600); endScreen(r.res, r.fin); break; }
      if (MT.v.mine && !wasMine) turnBanner(true);
    }
    MT.polling = false;
  }
  async function banner(txt, ms, mine) { const el = $('#pmMsg'); el.textContent = txt; el.className = 'pm-msg' + (mine ? ' mine' : ''); el.hidden = false; await wait(ms || 1000); el.hidden = true; }
  const domId = function (id) { return id === 'h0' || id === 'h1' ? 'h' + (id === 'h' + MT.v.me ? 0 : 1) : id; };
  const absId = function (id) { return id === 'h0' || id === 'h1' ? 'h' + (id === 'h0' ? MT.v.me : 1 - MT.v.me) : id; };
  const myName = function () { return MT.v.pl[MT.v.me].name; }, foeName = function () { return MT.v.pl[1 - MT.v.me].name; };
  const el = function (id) { return $('#pvpMatch [data-id="' + domId(id) + '"]'); };
  // ---- En-têtes des deux équipes : nom, Hype, club, synergies ----
  function teamHTML(i) {
    const v = MT.v, side = i === 0 ? v.me : 1 - v.me, pl = v.pl[side], name = pl.name;
    const av = i === 0 ? avatarHTML(S && S.avatar && owns(S.avatar) ? S.avatar : null, name) : avatarHTML(null, name);
    const alive = pl.line.filter(function (m) { return !m.dead; }).length;
    const club = pl.club ? '<span class="tm-club" data-cid="' + pl.club + '" tabindex="0">🛡 ' + esc(cardName(pl.club)) + '</span>' : '';
    const syn = pl.syn.map(function (x) { return '<span class="tm-syn" title="' + esc((x.a ? '+' + x.a + ' dégâts ' : '') + (x.h ? '+' + x.h + ' PV' : '')) + '">' + esc(x.l) + '</span>'; }).join('');
    return '<span class="pf">' + av + '<i class="pfr"></i></span><span class="hn"><b>' + esc(name) + '</b><small>' + alive + '/5 joueurs en jeu · boutique ' + (pl.shopIn ? 'dans ' + pl.shopIn + ' tour' : 'ouverte') + '</small></span>' +
      '<span class="tm-hype" title="Hype : sert à acheter à la boutique"><b>' + pl.hype + '</b><small>HYPE' + (pl.inc ? ' +' + pl.inc + '/tour' : '') + '</small></span>' +
      chHTML(pl) + '<span class="tm-tags">' + club + syn + '</span>';
  }
  const ABI = { dmg: '⚔', heal: '✚', arm: '⛨', buff: '▲', ctrl: '❄', hype: '★' };
  // Éléments : de simples étiquettes ; lancer une capacité donne +1 charge de son élément, les charges renforcent cet élément
  const ELC = { aim: '#ff4b5c', rush: '#ffb020', tac: '#4aa3ff', mental: '#3fd68a', clutch: '#c77dff' };
  const ELP = {
    aim: '<circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
    rush: '<path d="M14 1 4 14h7l-2 9 11-14h-7z" fill="currentColor"/>',
    tac: '<circle cx="12" cy="6" r="3.6" fill="currentColor"/><path d="M8.5 11h7l1.5 8h-10zM5 20h14v3H5z" fill="currentColor"/>',
    mental: '<path d="M1.5 12S6 4.5 12 4.5 22.5 12 22.5 12 18 19.5 12 19.5 1.5 12 1.5 12z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="3.6" fill="currentColor"/>',
    clutch: '<path d="M2 7l5 4 5-7 5 7 5-4-2 12H4zM4 20h16v3H4z" fill="currentColor"/>',
  };
  function elIcon(el) { return el && ELP[el] ? '<svg class="el-ic" viewBox="0 0 24 24" aria-hidden="true" style="color:' + ELC[el] + '">' + ELP[el] + '</svg>' : ''; }
  function chHTML(pl) {
    const ch = pl.ch || {}, cnt = {}; pl.line.forEach(function (m) { const e = PV.DEFS[m.c].el; if (e) cnt[e] = (cnt[e] || 0) + 1; });
    return '<span class="tm-ch">' + PV.EL.filter(function (e) { return cnt[e] || ch[e]; }).map(function (e) {
      const per = (pl.chp || {})[e] || 0, b = Math.round((ch[e] || 0) * per);
      return '<span class="tm-el" style="--ec:' + ELC[e] + '" title="' + esc(PV.ELN[e] + ' : ' + (ch[e] || 0) + ' charge' + ((ch[e] || 0) > 1 ? 's' : '') + ' → +' + b + ' sur les capacités ' + PV.ELN[e] + ' (+' + String(per).replace('.', ',') + ' par charge, moitié en zone). Chaque capacité ' + PV.ELN[e] + ' lancée donne +1 charge.') + '">' + elIcon(e) + '<b>' + (ch[e] || 0) + '</b></span>';
    }).join('') + '</span>';
  }
  const FAMC = { FPS: '#ff6a3d', MOBA: '#4f9dff', RTS: '#62d26f', COMBAT: '#c27bff', SPORT: '#3fd6c8', MULTI: '#d9c27a' };
  const PASN = { aura: 'Aura', solo: 'Solo', cond: 'Duo', hurt: 'Rage', start: 'Chaque tour', death: 'Éliminé' };
  function pasShort(x) {
    const st2 = function (a, h) { return [a ? '+' + a + ' dég.' : '', h ? '+' + h + ' PV' : ''].filter(Boolean).join(' '); };
    if (x.w === 'aura') return PASN.aura + ' · ' + st2(x.a, x.h);
    if (x.w === 'solo' || x.w === 'cond' || x.w === 'hurt') return PASN[x.w] + ' · ' + st2(x.a, x.h);
    const b = PV.abBrief({ fx: x.fx }); return PASN[x.w] + ' · ' + (ABI[b.i] || '') + ' ' + b.v;
  }
  // Tout ce qui agit sur un joueur, avec ce que ça fait (dans l'aperçu au survol)
  function minEffects(m) {
    const out = [], d = PV.DEFS[m.c];
    if (m.dead) return [{ cl: 'k-dead', t: 'Éliminé', d: 'peut revenir avec un Remplaçant', neg: 1 }];
    if (m.out) out.push({ cl: 'k-frz', t: 'Timeout', d: 'capacités bloquées ce tour-ci', neg: 1 });
    else if (m.frz) out.push({ cl: 'k-frz', t: 'Timeout', d: 'capacités bloquées à son prochain tour', neg: 1 });
    if (m.sil) out.push({ cl: 'k-sil', t: 'Silence', d: 'a perdu ses mots-clés et ses passifs', neg: 1 });
    m.kw.forEach(function (k) { out.push({ cl: 'k-' + k, t: PV.KWN[k], d: PV.KWTIP[k].replace(/\.$/, ''), pos: 1 }); });
    if (m.arm) out.push({ cl: 'k-arm', t: 'Armure', d: m.arm + ' : absorbe les dégâts avant les PV', pos: 1 });
    if (m.obj) out.push({ cl: 'k-obj', t: 'Objet', d: cardName(m.obj) + ' : ' + PV.cardText(m.obj).replace(/^Objet à équiper : /, '').replace(/\.$/, ''), pos: 1 });
    if (m.a > 0) out.push({ cl: 'k-buff', t: 'Bonus', d: '+' + m.a + ' dégâts sur ses capacités', pos: 1 });
    if (m.mh > m.bh) out.push({ cl: 'k-buff', t: 'Bonus', d: '+' + (m.mh - m.bh) + ' PV max', pos: 1 });
    m.ab.forEach(function (v2, k) { const ab = v2.def, cd = v2.cd; out.push({ cl: 'k-cap', t: ab.n, d: (cd ? 'prête dans ' + cd + ' tour' + (cd > 1 ? 's' : '') : 'prête') + ' · recharge ' + ab.cd + ' : ' + PV.capText(ab).replace(/\.$/, '') }); });
    if (!m.sil) m.pas.forEach(function (x) { out.push({ cl: 'k-aura', t: PASN[x.w] || 'Passif', d: PV.pasText(x).replace(/^Solo : /, '').replace(/\.$/, '') }); });
    return out;
  }
  function findUnit(id) { if (!MT.v) return null; for (const pl of MT.v.pl) { const m = pl.line.find(function (x) { return String(x.u) === String(id); }); if (m) return m; } return null; }
  function prevFx(id) {
    const m = findUnit(id); if (!m) return '';
    const fx = minEffects(m); if (!fx.length) return '';
    return '<div class="pv-fx"><h5>En match</h5>' + fx.map(function (x) { return '<p class="' + (x.neg ? 'neg' : x.pos ? 'pos' : '') + '"><i class="' + x.cl + '">' + esc(x.t) + '</i>' + esc(x.d) + '</p>'; }).join('') + '</div>';
  }
  async function turnBanner(mine) {
    const el = $('#pmTurn'); if (!el) return;
    el.className = 'pm-turnmsg ' + (mine ? 'mine' : 'foe');
    el.innerHTML = '<b>' + (mine ? 'Ton tour' : 'Tour de ' + esc(foeName())) + '</b><small>' + (mine ? (MT.live ? 'Tu as ' + Math.round(Math.max(0, MT.deadline - Date.now()) / 1000) + ' secondes' : 'Lance toutes tes capacités prêtes') : (MT.live ? 'Il a 75 secondes pour jouer' : 'Il réfléchit…')) + '</small>';
    el.hidden = false; await wait(mine ? 1400 : 1000); el.hidden = true;
  }
  function timerRing() {
    const r = $('#pvpMatch .pm-ring'); if (!r) return;
    const live = MT.live && MT.v && !MT.v.over, left = live ? Math.max(0, MT.deadline - Date.now()) : 0;
    r.classList.toggle('timed', !!live); r.classList.toggle('hurry', !!live && left < 15000);
    r.style.setProperty('--t', live ? Math.min(1, left / 75000).toFixed(3) : 1);
    let sec = r.querySelector('em'); if (live) { if (!sec) { sec = document.createElement('em'); r.appendChild(sec); } sec.textContent = Math.ceil(left / 1000) + ' s'; } else if (sec) sec.remove();
    if (live && MT.v.mine && left < 10000 && left > 0 && !MT.warned) { MT.warned = 1; toast('Plus que 10 secondes pour jouer !', true); }
    if (left > 15000) MT.warned = 0;
  }
  // Carte de match (style SPAM) : l'illustration en plein cadre, les capacités par-dessus, la barre de PV en bas.
  // Toutes les cartes ont la même taille ; le détail complet s'affiche au survol (detailHTML).
  const RNOM = { common: 'Commune', uncommon: 'Peu commune', epic: 'Épique', legend: 'Légendaire', secret: 'Secrète', goat: 'GOAT' };
  function unitHTML(m) {
    const d = PV.DEFS[m.c], c = BY_ID[m.c] || {}, mine = m.o === MT.v.me, my = mine && MT.v.mine && !MT.busy && !MT.v.over, goat = c.rarity === 'goat';
    const cls = ['pc', 'r-' + (c.rarity || 'common')]; if (m.dead) cls.push('dead'); if (m.out || m.frz) cls.push('frz'); if (m.sil) cls.push('sil'); if (goat) cls.push('goat');
    m.kw.forEach(function (k) { cls.push('kw-' + k); });
    if (MT.sel && MT.sel.from === m.u) cls.push('sel');
    if (my && m.ab.some(function (a) { return a.tg; })) cls.push('can');
    const rows = m.ab.map(function (a) {
      const ready = my && a.tg, on = MT.sel && MT.sel.type === 'cap' && MT.sel.from === m.u && MT.sel.k === a.k;
      return '<button type="button" class="pc-row ab i-' + a.i + (ready ? ' ready' : '') + (on ? ' on' : '') + (a.cd ? ' wait' : '') + (a.def.up ? ' upg' : '') + '"' + (mine ? ' data-ab="' + m.u + ':' + a.k + '"' : ' tabindex="-1"') + (ready ? '' : ' aria-disabled="true"') + '>' +
        '<i' + (a.el ? ' style="--ec:' + ELC[a.el] + '"' : '') + '>' + ABI[a.i] + '</i><span>' + esc(a.n) + '</span>' +
        '<s class="cd' + (a.cd ? '' : ' ok') + '" style="--p:' + (a.cd ? (1 - a.cd / a.cdMax).toFixed(2) : 1) + '">' + (a.cd ? a.cd : a.cdMax) + '</s></button>';
    }).join('') + (m.sil ? '' : m.pas.map(function (x) { return '<div class="pc-row pas' + (x.up ? ' upg' : '') + '"><span>' + esc(x.up ? cardName(x.up) : PASN[x.w] || 'Passif') + '</span></div>'; }).join(''));
    const pct = m.mh ? Math.max(0, Math.min(100, m.h / m.mh * 100)) : 0;
    const kw = m.kw.length ? '<span class="pc-kw">' + m.kw.map(function (k) { return '<i class="k-' + k + '">' + esc(PV.KWN[k]) + '</i>'; }).join('') + '</span>' : '';
    const slug = (c.name || '').toLowerCase();
    // illustration plein cadre ; un GOAT garde son fond animé et son joueur détouré qui dépasse du cadre
    const art = goat ? '<img class="pc-art" src="assets/goat/' + slug + '-1.webp?v=1" alt="" draggable="false">' : c.img ? '<img class="pc-art" src="' + c.img + '" alt="" draggable="false">' : '<i class="pc-art"></i>';
    return '<div class="' + cls.join(' ') + '" data-id="' + m.u + '" data-cid="' + m.c + '" style="--fc:' + (FAMC[d.fam] || '#999') + '">' +
      '<div class="pc-in">' + art + '<i class="pc-shade"></i>' +
      '<div class="pc-name"><b>' + esc(cardName(m.c)) + '</b></div><span class="pc-gem" title="' + esc(GLAB[d.g] || '') + '">' + esc(PV.GN[d.g] || d.g) + '</span>' +
      (d.el ? '<span class="pc-el" style="--ec:' + ELC[d.el] + '" title="Élément ' + PV.ELN[d.el] + '">' + elIcon(d.el) + '</span>' : '') +
      (c.rarity === 'legend' || c.rarity === 'secret' || goat ? '<span class="pc-crest">' + (goat ? 'GOAT' : RNOM[c.rarity]) + '</span>' : '') +
      '<div class="pc-rows">' + rows + '</div>' +
      '<div class="pc-hp' + (pct < 35 ? ' low' : pct < 65 ? ' mid' : '') + '"><i style="width:' + pct.toFixed(1) + '%"></i><b>' + m.h + '/' + m.mh + '</b>' + (m.arm ? '<span class="pc-arm" title="Armure">⛨ ' + m.arm + '</span>' : '') + '</div>' +
      ((m.out || m.frz) && !m.dead ? '<span class="pc-frz">Timeout</span>' : '') + (m.dead ? '<span class="pc-ko">K.O.</span>' : '') + '</div>' +
      (goat ? '<img class="pc-cut" src="assets/goat/cut-' + slug + '.webp?v=1" alt="" draggable="false">' : '') + kw + '</div>';
  }
  // Fiche détaillée au survol : chaque capacité avec sa recharge et ce qu'elle fait, passifs, mots-clés, état
  function detailHTML(m) {
    const d = PV.DEFS[m.c], c = BY_ID[m.c] || {};
    const abs = m.ab.map(function (v, k) {
      const ab = v.def, b = PV.abBrief(ab);
      return '<section class="pd-ab"><div class="pd-h"><i class="i-' + b.i + '">' + ABI[b.i] + '</i>' + elIcon(v.el) + '<b>' + esc(ab.n) + (ab.up ? ' <em class="pd-up">' + esc(cardName(ab.up)) + '</em>' : '') + '</b><s class="cd' + (v.cd ? '' : ' ok') + '" style="--p:' + (v.cd ? (1 - v.cd / v.cdMax).toFixed(2) : 1) + '">' + ab.cd + '</s></div>' +
        '<p>' + esc(PV.capText(ab)) + '</p>' + (v.up ? '<p class="pd-now">Maintenant : <b>' + esc(v.v) + '</b> (charges ' + esc(PV.ELN[v.el] || '') + ' et bonus compris)</p>' : '') + '<small>' + (v.cd ? 'Prête dans ' + v.cd + ' tour' + (v.cd > 1 ? 's' : '') : 'Prête') + ' · se recharge en ' + ab.cd + ' tour' + (ab.cd > 1 ? 's' : '') + (v.i === 'dmg' && m.a ? ' · +' + m.a + ' dégâts de bonus' : '') + '</small></section>';
    }).join('');
    const pas = m.sil ? '<section class="pd-ab neg"><div class="pd-h"><b>Silence</b></div><p>Ses passifs et mots-clés sont désactivés.</p></section>' : m.pas.map(function (x) { return '<section class="pd-ab pas"><div class="pd-h"><i>◆</i><b>' + esc(x.up ? cardName(x.up) : PASN[x.w] || 'Passif') + '</b></div><p>' + esc(PV.pasText(x)) + '</p></section>'; }).join('');
    const kws = m.kw.map(function (k) { return '<p><b>' + esc(PV.KWN[k]) + '</b> ' + esc(PV.KWTIP[k]) + '</p>'; }).join('');
    const st = [];
    if (m.dead) st.push('<p class="neg"><b>Éliminé</b> peut revenir avec un Remplaçant.</p>');
    if (m.out) st.push('<p class="neg"><b>Timeout</b> capacités bloquées ce tour-ci.</p>'); else if (m.frz) st.push('<p class="neg"><b>Timeout</b> capacités bloquées à son prochain tour.</p>');
    if (m.arm) st.push('<p class="pos"><b>Armure ' + m.arm + '</b> absorbe les dégâts avant les PV.</p>');
    if (m.a > 0) st.push('<p class="pos"><b>+' + m.a + ' dégâts</b> sur ses capacités de dégâts' + (m.sa ? ' (dont synergies +' + m.sa + ')' : '') + '.</p>');
    if (m.mh > m.bh) st.push('<p class="pos"><b>+' + (m.mh - m.bh) + ' PV max</b>' + (m.sh ? ' (dont synergies +' + m.sh + ')' : '') + '.</p>');
    if (m.obj) st.push('<p class="pos"><b>' + esc(cardName(m.obj)) + '</b> ' + esc(PV.cardText(m.obj).replace(/^Objet à équiper : /, '')) + '</p>');
    return '<div class="pd r-' + (c.rarity || 'common') + '" style="--fc:' + (FAMC[d.fam] || '#999') + '"><header>' + (c.img ? '<img src="' + c.img + '" alt="">' : '') + '<div><b>' + esc(cardName(m.c)) + '</b><small>' + (d.el ? elIcon(d.el) + ' ' + esc(PV.ELN[d.el]) + ' · ' : '') + esc((GLAB[d.g] || '') + ' · ' + (RNOM[c.rarity] || '')) + '</small></div>' +
      '<span class="pd-hp">' + m.h + '<small>/' + m.mh + ' PV</small></span></header>' + abs + pas +
      (kws ? '<section class="pd-kw">' + kws + '</section>' : '') + (st.length ? '<section class="pd-st">' + st.join('') + '</section>' : '') + '</div>';
  }
  // Phrase d'aide : ce que le joueur peut faire maintenant
  function hintText() {
    const v = MT.v, s = MT.sel;
    if (!v || v.over) return '';
    if (!v.mine) return foeName() + ' joue…';
    if (MT.busy) return '';
    if (s && s.type === 'cap') { const m = findUnit(s.from); return 'Clique sur la cible de « ' + (m ? m.ab[s.k].n : '') + ' ». Échap pour annuler.'; }
    if (s && s.type === 'buy') return 'Clique sur la cible de la carte. Échap pour annuler.';
    if (MT.pick) return 'Choisis le joueur qui reçoit « ' + cardName(v.offer[MT.pick.i].c) + ' ». Échap pour revenir à la boutique.';
    if (v.pl[v.me].shop && !MT.shopHide) return 'La boutique est ouverte : achète ou passe pour jouer.';
    const me = v.pl[v.me], acts = me.line.some(function (m) { return m.ab.some(function (a) { return a.tg; }); }), buy = v.offer.some(function (o) { return o.ok; });
    if (acts && buy) return 'Clique sur une capacité prête (qui brille) pour la lancer. La boutique est ouverte.';
    if (acts) return 'Clique sur une capacité prête (qui brille), puis sur sa cible. Tu peux toutes les lancer.';
    if (buy) return 'Plus de capacité prête. Il te reste de la Hype pour la boutique, ou finis ton tour.';
    return 'Plus rien à jouer : clique sur « Fin du tour ».';
  }
  function targetsOfSel() {
    if (MT.pick && MT.pick.u == null) { const o = MT.v.offer[MT.pick.i]; return o ? o.tg : []; }
    const s = MT.sel; if (!s) return [];
    if (s.type === 'cap') { const m = findUnit(s.from); return m && m.ab[s.k] && m.ab[s.k].tg ? m.ab[s.k].tg : []; }
    const o = MT.v.offer[s.i]; return o && o.tg ? o.tg : [];
  }
  // Aligne la ligne centrale du plateau illustré sur la ligne de jeu
  function alignPlateau() { const l = $('#pvpMatch .pm-line'); if (!l || $('#pvpMatch').hidden) return; const r = l.getBoundingClientRect(); $('#pvpMatch').style.setProperty('--mid', Math.round(r.top + r.height / 2) + 'px'); }
  window.addEventListener('resize', alignPlateau);
  // ---- Historique de la partie ----
  function hName(id) { const c = MT.uc && MT.uc[id]; return c ? '<b data-cid="' + c + '">' + esc(cardName(c)) + '</b>' : 'un joueur'; }
  function hCard(c) { return '<b data-cid="' + c + '">' + esc(cardName(c)) + '</b>'; }
  function hOwner(id) { const m = findUnit(id); return m ? m.o : MT.v.me; }
  function histPush(o) { MT.hist.push(o); if (MT.hist.length > 150) MT.hist.shift(); }
  function histSub(cls, html) { let g = MT.hist[MT.hist.length - 1]; if (!g || g.sep) { g = { who: 'me', ic: '•', html: '', sub: [] }; histPush(g); } g.sub.push('<i class="' + cls + '">' + html + '</i>'); }
  function histEv(e) {
    if (!MT.hist) return;
    const me = e.p === MT.v.me, who = me ? 'me' : 'foe';
    if (e.t === 'turn') histPush({ sep: true, html: (me ? 'Ton tour' : 'Tour de ' + esc(foeName())) + ' · manche ' + e.round });
    else if (e.t === 'buy') histPush({ who: who, ic: { act: '✨', map: '🗺', club: '🛡', obj: '◆', up: '🛒' }[e.m], html: (me ? 'Tu achètes ' : esc(foeName()) + ' achète ') + hCard(e.c), sub: [] });
    else if (e.t === 'cap') histPush({ who: hOwner(e.u) === MT.v.me ? 'me' : 'foe', ic: e.atk ? '⚔️' : '✦', html: hName(e.u) + ' lance <b>' + esc(e.n) + '</b>' + (e.tgt ? ' sur ' + hName(e.tgt) : ''), sub: [] });
    else if (e.t === 'atk') histPush({ who: hOwner(e.from) === MT.v.me ? 'me' : 'foe', ic: '⚔️', html: hName(e.from) + ' attaque ' + hName(e.to), sub: [] });
    else if (e.t === 'dmg') histSub('d', hName(e.u) + ' −' + (e.n + (e.arm || 0)) + (e.src === 'ot' ? ' (prolongation)' : ''));
    else if (e.t === 'heal') histSub('h', hName(e.u) + ' +' + e.n + ' PV');
    else if (e.t === 'arm') histSub('h', hName(e.u) + ' +' + e.n + ' armure');
    else if (e.t === 'buff') histSub('h', hName(e.u) + ' +' + e.a + ' ATQ/+' + e.h + ' PV');
    else if (e.t === 'die') histSub('d', hName(e.u) + ' éliminé');
    else if (e.t === 'exe') histSub('d', hName(e.u) + ' exécuté');
    else if (e.t === 'revive') histSub('h', hName(e.u) + ' revient en jeu');
    else if (e.t === 'freeze') histSub('k', hName(e.u) + ' en Timeout');
    else if (e.t === 'silence') histSub('k', hName(e.u) + ' réduit au silence');
    else if (e.t === 'shield') histSub('k', hName(e.u) + ' perd son Bouclier');
    else if (e.t === 'kw') histSub('k', hName(e.u) + ' gagne ' + esc(PV.KWN[e.k]));
    else if (e.t === 'cdr') histSub('k', hName(e.u) + ' recharge plus vite');
    else if (e.t === 'obj' || e.t === 'up') histSub('k', hName(e.u) + ' reçoit ' + hCard(e.c));
    else if (e.t === 'hype' && e.why === 'ko') histSub('k', (me ? 'Tu gagnes' : esc(foeName()) + ' gagne') + ' +' + e.n + ' Hype');
    else if (e.t === 'ot') histPush({ who: 'me', ic: '⏱', html: 'Prolongation : chaque joueur perd ' + e.pct + ' % de ses PV max', sub: [] });
    else if (e.t === 'forfeit' || e.t === 'afk') histPush({ who: who, ic: '🏳️', html: (me ? 'Tu abandonnes' : esc(foeName()) + (e.t === 'afk' ? ' ne répond plus' : ' abandonne')), sub: [] });
    else return;
    if ($('#pmHist').hidden && e.t !== 'turn') MT.histNew++;
    histRender();
  }
  function histRender() {
    const L = MT.hist || [];
    $('#pmHistList').innerHTML = L.length ? L.slice().reverse().map(function (g) {
      return g.sep ? '<li class="sep">— ' + g.html + ' —</li>' : '<li class="' + g.who + '"><span class="ic">' + g.ic + '</span>' + g.html + (g.sub.length ? '<small>' + g.sub.join('') + '</small>' : '') + '</li>';
    }).join('') : '<li class="sep">Rien pour l\'instant</li>';
    const n = $('#pmHistNew'); n.hidden = !MT.histNew; n.textContent = MT.histNew > 9 ? '9+' : MT.histNew || '';
  }
  function histToggle(open) {
    const h = $('#pmHist'); h.hidden = open == null ? !h.hidden : !open; $('#pmHistBtn').setAttribute('aria-expanded', String(!h.hidden));
    if (!h.hidden) { MT.histNew = 0; histRender(); }
  }
  $('#pmHistBtn').addEventListener('click', function () { histToggle(); });
  $('#pmHistX').addEventListener('click', function () { histToggle(false); });
  function shopHTML(v) {
    const me = v.pl[v.me];
    const map = v.map ? '<span class="pm-map" data-cid="' + v.map.c + '" tabindex="0"><small>Terrain</small><b>' + esc(cardName(v.map.c)) + '</b><em>' + esc(PV.cardText(v.map.c).replace(/^Terrain : /, '')) + '</em></span>' : '<span class="pm-map none"><small>Terrain</small><b>Aucun</b></span>';
    const st = me.shop && v.mine ? '<button type="button" class="btn btn-gold btn-sm" data-shop-open>Boutique ouverte</button>' : '<p class="pm-merc-empty">' + (v.mine && me.shopIn === 0 ? 'Boutique terminée pour ce tour.' : 'Ouverte dans ' + (me.shopIn || PV.SHOP_EVERY) + ' tour' + ((me.shopIn || PV.SHOP_EVERY) > 1 ? 's' : '') + '.') + '<small>Tous les ' + PV.SHOP_EVERY + ' tours : 3 offres au hasard (équipement à poser sur un joueur, ou une carte de ta collection).</small></p>';
    return '<div class="pm-merc-h"><b>Boutique</b><small>' + me.hype + ' Hype</small></div>' + st + map;
  }
  // La boutique s'ouvre en grand au début du tour : on achète (ou on passe) avant de jouer
  function shopModal(v) {
    const me = v.pl[v.me], pk = MT.pick;
    if (!v.mine || !me.shop || MT.busy || pk || MT.shopHide) return '';
    return '<div class="sm-box"><header><b>Boutique</b><span class="sm-hype">' + me.hype + ' <small>HYPE</small></span></header>' +
      '<p class="sm-sub">Achète une amélioration et pose-la sur un de tes joueurs, ou passe. Les offres disparaissent à la fin du tour.</p>' +
      '<div class="sm-offers">' + (v.offer.length ? v.offer.map(function (o, i) {
        const d = PV.DEFS[o.c];
        return '<button type="button" class="sm-offer' + (o.ok ? '' : ' no') + '" data-buy="' + i + '" data-cid="' + o.c + '">' + (d.k === 'U' ? upTile(o.c) : '<div class="sm-card">' + gcHTML(o.c) + '<small>' + esc(PV.MTYPE[d.m] + ' · ' + PV.cardText(o.c).replace(/^(Terrain|Club|Objet à équiper) : /, '')) + '</small></div>') +
          '<span class="sm-price' + (o.prix > me.hype ? ' no' : '') + '">' + o.prix + ' Hype</span></button>';
      }).join('') : '<p class="sm-empty">Plus rien à acheter.</p>') + '</div>' +
      '<footer><button type="button" class="btn btn-ghost" data-reroll' + (v.canReroll ? '' : ' disabled') + '>↻ Relancer · ' + PV.REROLL + ' Hype</button>' +
      '<button type="button" class="btn btn-ghost" data-shop-hide>Voir le terrain</button><button type="button" class="btn btn-gold" data-shop-done>' + (me.rr || v.offer.length < 3 ? 'Terminer' : 'Passer') + '</button></footer></div>';
  }
  // Remplacer une ligne quand le joueur choisi a déjà 3 lignes
  function slotModal(v) {
    const pk = MT.pick; if (!pk || pk.u == null) return '';
    const m = findUnit(pk.u); if (!m) return '';
    const rows = m.ab.map(function (a) { return '<button type="button" class="btn btn-dark" data-slot="' + a.k + '">' + ABI[a.i] + ' ' + esc(a.n) + '</button>'; })
      .concat(m.pas.map(function (x, j) { return '<button type="button" class="btn btn-dark" data-slot="' + (m.ab.length + j) + '">◆ ' + esc(x.up ? cardName(x.up) : PASN[x.w] || 'Passif') + '</button>'; }));
    return '<div class="sm-box sm-slot"><header><b>' + esc(cardName(m.c)) + ' a déjà 3 lignes</b></header><p class="sm-sub">Quelle ligne remplacer par « ' + esc(cardName(v.offer[pk.i].c)) + ' » ?</p><div class="sm-slots">' + rows.join('') + '</div>' +
      '<footer><button type="button" class="btn btn-ghost" data-pick-cancel>Annuler</button></footer></div>';
  }
  function renderMatch() {
    const v = MT.v; if (!v) return;
    const me = v.pl[v.me], foe = v.pl[1 - v.me];
    $('#pvpMatch').classList.add('v3');
    if (MT.uc) v.pl.forEach(function (pl) { pl.line.forEach(function (m) { MT.uc[m.u] = m.c; }); });
    $('#pmFoeHero').innerHTML = teamHTML(1); $('#pmMyHero').innerHTML = teamHTML(0);
    $('#pmFoeHand').innerHTML = ''; $('#pmMana').innerHTML = ''; $('#pmFoeMana').innerHTML = '';
    $('#pmFoeBoard').innerHTML = foe.line.map(unitHTML).join('');
    $('#pmMyBoard').innerHTML = me.line.map(unitHTML).join('');
    $('#pmHand').innerHTML = shopHTML(v);
    let sm = $('#pmShopModal'); if (!sm) { sm = document.createElement('div'); sm.id = 'pmShopModal'; sm.className = 'sm'; $('#pvpMatch').appendChild(sm); }
    const smh = MT.pick && MT.pick.u != null ? slotModal(v) : shopModal(v); sm.innerHTML = smh; sm.hidden = !smh;
    const anyMove = v.mine && (me.line.some(function (m) { return m.ab.some(function (a) { return a.tg; }); }) || v.offer.some(function (o) { return o.ok; }));
    const btn = $('#pmEnd'); btn.disabled = !v.mine || MT.busy || v.over; btn.textContent = v.mine ? 'Fin du tour' : 'Tour adverse'; btn.classList.toggle('ready', v.mine && !anyMove && !MT.busy);
    const tag = $('#pmTurnTag'); tag.textContent = (v.over ? 'Match terminé' : v.mine ? 'Ton tour' : 'Tour de ' + foeName()) + (v.round >= v.ot && !v.over ? ' · PROLONGATION' : '') + timerText(); tag.classList.toggle('mine', v.mine && !v.over);
    $('#pmHint').textContent = hintText(); $('.pm-ring').innerHTML = v.turn ? '<small>Tour</small>' + v.round : ''; timerRing(); $('#pvpMatch').classList.toggle('turn-mine', !!(v.mine && !v.over)); $('#pvpMatch').classList.toggle('turn-foe', !!(!v.mine && !v.over));
    $('#pvpMatch').classList.toggle('ot', v.round >= v.ot && !v.over);
    const tg = targetsOfSel();
    $$('#pvpMatch .tgt').forEach(function (x) { x.classList.remove('tgt'); });
    tg.forEach(function (id) { const e = el(id); if (e) e.classList.add('tgt'); });
    if (!MT.sel) $('#pmArrow').style.display = 'none';
    alignPlateau();
    const ch = $('#pmChoice'); if (ch) ch.hidden = true;
  }
  // ---- Interactions ----
  function center(e) { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function aimFrom(node) { const a = $('#pmArrow'), c = center(node); a._from = c; a.style.display = ''; const l = a.querySelector('line'); l.setAttribute('x1', c[0]); l.setAttribute('y1', c[1]); l.setAttribute('x2', c[0]); l.setAttribute('y2', c[1]); }
  document.addEventListener('pointermove', function (e) { const a = $('#pmArrow'); if (a.style.display === 'none' || !a._from) return; const l = a.querySelector('line'); l.setAttribute('x2', e.clientX); l.setAttribute('y2', e.clientY); });
  async function doAct(a) {
    if (MT.busy) return;
    MT.busy = true; MT.sel = null; $('#pmPrev').hidden = true; renderMatch();
    try {
      MT.ver++;
      const r = await pvpCall('act', { id: MT.id, seq: MT.seq, a: a });
      MT.seq = r.seq; if (r.limite != null) MT.deadline = Date.now() + r.limite;
      await playSteps(r.steps);
      MT.v = r.view; MT.busy = false; renderMatch();
      if (r.res != null) { await wait(700); endScreen(r.res, r.fin); return; }
      if (a.t === 'end') { MT.shopHide = false; MT.pick = null; if (MT.v.mine) turnBanner(true); }
      if (a.t === 'buy' && MT.sel && MT.sel.type === 'buy') MT.sel = null;
      if (MT.live && !MT.polling) pollLive();
    } catch (e) {
      toast(e.message, true);
      try { const s2 = await pvpCall('state', { id: MT.id }); if (s2.match) { MT.v = s2.match.view; MT.seq = s2.match.seq; if (MT.live) MT.deadline = Date.now() + (s2.match.limite || 0); } } catch (x) {}
      MT.busy = false; renderMatch();
    }
  }
  function selAb(u, k) {
    const m = findUnit(u); if (!m || !m.ab[k]) return;
    const a = m.ab[k];
    if (!a.tg) { toast(m.out ? 'Ce joueur est en Timeout ce tour-ci.' : a.cd ? 'Prête dans ' + a.cd + ' tour' + (a.cd > 1 ? 's' : '') + '.' : 'Pas de cible possible.', true); return; }
    if (!a.tg.length) { doAct({ t: 'cap', from: u, k: k }); return; }
    if (MT.sel && MT.sel.type === 'cap' && MT.sel.from === u && MT.sel.k === k) { MT.sel = null; renderMatch(); return; }
    MT.sel = { type: 'cap', from: u, k: k }; renderMatch(); const r = $('#pvpMatch [data-ab="' + u + ':' + k + '"]'); aimFrom(r || el(u));
  }
  $('#pvpMatch').addEventListener('click', function (e) {
    $('#pmPrev').hidden = true;
    if (MT.busy || !MT.v || !MT.v.mine) return;
    // --- boutique ---
    if (e.target.closest('[data-shop-done]')) { MT.pick = null; MT.shopHide = false; doAct({ t: 'shop' }); return; }
    if (e.target.closest('[data-shop-hide]')) { MT.shopHide = true; renderMatch(); return; }
    if (e.target.closest('[data-shop-open]')) { MT.shopHide = false; renderMatch(); return; }
    if (e.target.closest('[data-pick-cancel]')) { MT.pick = null; renderMatch(); return; }
    const sl = e.target.closest('[data-slot]');
    if (sl && MT.pick) { const pk = MT.pick; MT.pick = null; doAct({ t: 'buy', i: pk.i, tgt: pk.u, slot: +sl.dataset.slot }); return; }
    const so = e.target.closest('#pmShopModal [data-buy]');
    if (so) {
      const i = +so.dataset.buy, o = MT.v.offer[i];
      if (o.prix > MT.v.pl[MT.v.me].hype) { toast('Pas assez de Hype (' + o.prix + ' requis).', true); return; }
      if (o.up || (o.tg && o.tg.length)) { if (o.up) { MT.pick = { i: i, u: null }; renderMatch(); } else { MT.sel = { type: 'buy', i: i }; MT.shopHide = true; renderMatch(); } return; }
      doAct({ t: 'buy', i: i }); return;
    }
    if (MT.pick && MT.pick.u == null) {
      const n2 = e.target.closest('#pmMyBoard .pc[data-id]');
      if (n2) { const m = findUnit(+n2.dataset.id); if (m && !m.dead) { if (m.rows >= 3) { MT.pick.u = m.u; renderMatch(); } else { const pk = MT.pick; MT.pick = null; doAct({ t: 'buy', i: pk.i, tgt: m.u }); } } return; }
      return;
    }
    if (MT.v.pl[MT.v.me].shop && !MT.shopHide && !e.target.closest('#pmEnd')) return;
    const row = e.target.closest('[data-ab]'), node = e.target.closest('.pc[data-id]'), tg = targetsOfSel();
    // 1) clic sur une cible valide (la carte, ou n'importe où dessus)
    const nid = node ? +node.dataset.id : null;
    if (MT.sel && node && tg.indexOf(nid) >= 0) {
      if (MT.sel.type === 'cap') doAct({ t: 'cap', from: MT.sel.from, k: MT.sel.k, tgt: nid });
      else doAct({ t: 'buy', i: MT.sel.i, tgt: nid });
      return;
    }
    // 2) une ligne de capacité de mes joueurs
    if (row) { const x = row.dataset.ab.split(':'); selAb(+x[0], +x[1]); return; }
    // 3) boutique
    if (e.target.closest('[data-reroll]')) { doAct({ t: 'reroll' }); return; }
    const b = e.target.closest('#pmHand [data-buy]');
    if (b) {
      const i = +b.dataset.buy, o = MT.v.offer[i];
      if (!o.ok) { toast(o.prix > MT.v.pl[MT.v.me].hype ? 'Pas assez de Hype (' + o.prix + ' requis).' : 'Pas de cible possible pour cette carte.', true); return; }
      if (MT.sel && MT.sel.type === 'buy' && MT.sel.i === i) { MT.sel = null; renderMatch(); return; }
      if (o.tg && o.tg.length) { MT.sel = { type: 'buy', i: i }; renderMatch(); aimFrom(b); } else doAct({ t: 'buy', i: i });
      return;
    }
    // 4) clic sur un de mes joueurs : sa première capacité prête
    const mine = e.target.closest('#pmMyBoard .pc');
    if (mine && !MT.sel) { const m = findUnit(+mine.dataset.id); const a = m && !m.dead && m.ab.find(function (x) { return x.tg; }); if (a) { selAb(m.u, a.k); return; } }
    MT.sel = null; renderMatch();
  });
  $('#pmEnd').addEventListener('click', function () { if (MT.v && MT.v.mine && !MT.busy) doAct({ t: 'end' }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (MT.sel || MT.pick) && !$('#pvpMatch').hidden) { MT.sel = null; MT.pick = null; MT.shopHide = false; renderMatch(); } });
  // aperçu de la carte survolée (ordinateur) ou appui long (mobile)
  function placePrev(pv, node) {
    const r = node.getBoundingClientRect(), w = pv.offsetWidth, h = pv.offsetHeight;
    let x = r.right + 12; if (x + w > innerWidth - 8) x = r.left - w - 12; if (x < 8) x = Math.max(8, (innerWidth - w) / 2);
    const y = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2));
    pv.style.left = x + 'px'; pv.style.top = y + 'px';
  }
  $('#pvpMatch').addEventListener('mouseover', function (e) {
    const g = e.target.closest('[data-cid]'), pv = $('#pmPrev');
    if (!g || e.target.closest('#pmShopModal') || !matchMedia('(hover: hover)').matches || Date.now() - lastTouch < 900) { pv.hidden = true; return; }
    const unit = g.classList.contains('pc') ? findUnit(g.dataset.id) : null, key = g.dataset.cid + '/' + (g.dataset.id || '') + '/' + (unit ? JSON.stringify(unit) : '');
    if (pv._c !== key) { pv.innerHTML = unit ? detailHTML(unit) : bigCard(+g.dataset.cid); pv._c = key; pv.classList.toggle('pm-prev-d', !!unit); }
    pv.hidden = false; placePrev(pv, g);
  });
  let lp = null, lastTouch = 0;
  $('#pvpMatch').addEventListener('touchstart', function (e) { lastTouch = Date.now(); const g = e.target.closest('[data-cid]'); if (!g) return; lp = setTimeout(function () { const pv = $('#pmPrev'), unit = g.classList.contains('pc') ? findUnit(g.dataset.id) : null; pv.innerHTML = unit ? detailHTML(unit) : bigCard(+g.dataset.cid); pv.classList.toggle('pm-prev-d', !!unit); pv.hidden = false; pv.style.left = Math.max(8, (innerWidth - pv.offsetWidth) / 2) + 'px'; pv.style.top = Math.max(8, (innerHeight - pv.offsetHeight) / 2) + 'px'; }, 420); }, { passive: true });
  $('#pvpMatch').addEventListener('touchend', function () { clearTimeout(lp); setTimeout(function () { $('#pmPrev').hidden = true; }, 1200); });
  $('#pmQuit').addEventListener('click', async function () {
    const b = this;
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Confirmer l\'abandon'; setTimeout(function () { b.classList.remove('sure'); b.textContent = 'Abandonner'; }, 3000); return; }
    b.classList.remove('sure'); b.textContent = 'Abandonner';
    try { MT.ver++; const r = await pvpCall('forfeit', { id: MT.id, seq: MT.seq }); MT.v.over = true; endScreen(-1, r.fin, true); } catch (e) { toast(e.message, true); }
  });

  // ---- Animations ----
  const FX_CALME = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function fxEl(id) { const t = el(id); return t && (t.querySelector('.pf') || t); }   // un héros : son portrait
  function fxLayer() { let l = $('#pmFx'); if (!l) { l = document.createElement('div'); l.id = 'pmFx'; document.body.appendChild(l); } return l; }
  function fxNode(cls, x, y, css) { const n = document.createElement('i'); n.className = cls; n.style.cssText = 'left:' + x + 'px;top:' + y + 'px;' + (css || ''); fxLayer().appendChild(n); return n; }
  function fxGone(n, a) { a.onfinish = a.oncancel = function () { n.remove(); }; }
  // éclats qui partent dans tous les sens (up : vers le haut seulement)
  function fxBurst(x, y, colors, n, spread, size, up) {
    if (FX_CALME) return;
    for (let i = 0; i < n; i++) {
      const a = up ? -Math.PI / 2 + (Math.random() - .5) * 1.6 : Math.random() * Math.PI * 2, d = spread * (.35 + Math.random() * .65), z = size * (.5 + Math.random() * .8);
      const p = fxNode('fx-p', x, y, 'width:' + z + 'px;height:' + z + 'px;background:' + colors[i % colors.length] + ';box-shadow:0 0 ' + z + 'px ' + colors[i % colors.length]);
      fxGone(p, p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d).toFixed(1) + 'px), calc(-50% + ' + (Math.sin(a) * d + (up ? 0 : 10)).toFixed(1) + 'px)) scale(.15)', opacity: 0 }],
        { duration: 420 + Math.random() * 380, easing: 'cubic-bezier(.15,.7,.3,1)' }));
    }
  }
  function fxRing(x, y, color, size, dur) {
    const r = fxNode('fx-ring', x, y, 'border-color:' + color + ';box-shadow:0 0 16px ' + color + ', inset 0 0 12px ' + color);
    fxGone(r, r.animate([{ width: '12px', height: '12px', opacity: 1, borderWidth: '6px' }, { width: size + 'px', height: size + 'px', opacity: 0, borderWidth: '1px' }], { duration: dur || 460, easing: 'cubic-bezier(.2,.8,.3,1)' }));
  }
  function fxFlash(x, y, color, size) {
    const f = fxNode('fx-flash', x, y, 'width:' + size + 'px;height:' + size + 'px;background:radial-gradient(circle,#fff 0,' + color + ' 30%,transparent 68%)');
    fxGone(f, f.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 0 }], { duration: 360, easing: 'ease-out' }));
  }
  function fxSlash(x, y) {   // coup en diagonale sur la cible
    if (FX_CALME) return;
    const s = fxNode('fx-slash', x, y);
    fxGone(s, s.animate([{ transform: 'translate(-50%,-50%) rotate(-35deg) scaleX(0)', opacity: 1 }, { transform: 'translate(-50%,-50%) rotate(-35deg) scaleX(1)', opacity: 1, offset: .45 }, { transform: 'translate(-50%,-50%) rotate(-35deg) scaleX(1.1)', opacity: 0 }], { duration: 300, easing: 'ease-out' }));
  }
  function fxQuake(power) {
    if (FX_CALME) return;
    const b = $('#pvpMatch .pm-bg') ? $('#pvpMatch') : null; if (!b) return; const k = Math.min(14, 3 + power * 1.4);
    b.animate([{ transform: 'none' }, { transform: 'translate(' + k + 'px,' + (-k / 2) + 'px)' }, { transform: 'translate(' + (-k) + 'px,' + (k / 3) + 'px)' }, { transform: 'translate(' + (k / 2) + 'px,0)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  }
  function hurtMe() { const v = fxNode('fx-vignette', 0, 0); fxGone(v, v.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: 650 })); }
  // impact sur une cible (attaque ou sort)
  function impact(id, n, kind) {
    const t = fxEl(id); if (!t) return; const c = center(t), hero = false;
    const col = kind === 'spell' ? ['#7fd0ff', '#ffffff', '#b58bff'] : ['#ffcf5a', '#ff7a2e', '#ffffff'];
    fxFlash(c[0], c[1], kind === 'spell' ? 'rgba(120,190,255,.9)' : 'rgba(255,140,40,.9)', 120 + n * 14);
    fxBurst(c[0], c[1], col, 8 + Math.min(16, n * 3), 50 + n * 9, 7);
    if (kind !== 'spell') fxSlash(c[0], c[1]);
    if (hero || n >= 5) fxQuake(n);
    if (hero && id === 'h' + MT.v.me && n > 0) hurtMe();
  }
  const floatAt = {};
  function floatOn(id, txt, cls) {
    const e = fxEl(id); if (!e) return;
    // plusieurs nombres sur la même cible coup sur coup : on les empile au lieu de les superposer
    const t = Date.now(), k = floatAt[id] && t - floatAt[id].t < 700 ? floatAt[id].k + 1 : 0; floatAt[id] = { t: t, k: k };
    const c = center(e), f = document.createElement('div');
    f.className = 'pm-float ' + cls; f.textContent = txt; f.style.left = c[0] + 'px'; f.style.top = (c[1] - k * 34) + 'px';
    document.body.appendChild(f); setTimeout(function () { f.remove(); }, 1100);
  }
  async function lunge(from, to) {
    const a = el(from), b = el(to); if (!a || !b) return;
    const ca = center(a), cb = center(b), dx = (cb[0] - ca[0]) * .82, dy = (cb[1] - ca[1]) * .82;
    a.style.zIndex = 40; a.style.position = 'relative';
    const an = a.animate([{ transform: 'none' }, { transform: 'translate(' + dx * -.1 + 'px,' + dy * -.1 + 'px) scale(1.1) rotate(' + (dx > 0 ? -4 : 4) + 'deg)', offset: .3 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.06)', offset: .62 }, { transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.5,0,.3,1)' });
    await wait(400); b.classList.add('shake'); setTimeout(function () { b.classList.remove('shake'); }, 400);
    await an.finished.catch(function () {}); a.style.zIndex = '';
  }
  // projectile d'un sort ou d'un pouvoir, du héros qui le lance vers la cible
  async function bolt(fromId, toId, color) {
    const a = fxEl(fromId), b = fxEl(toId); if (!a || !b || FX_CALME) return;
    const ca = center(a), cb = center(b), dx = cb[0] - ca[0], dy = cb[1] - ca[1];
    const o = fxNode('fx-orb', ca[0], ca[1], 'background:radial-gradient(circle,#fff 0 22%,' + color + ' 46%,transparent 70%);box-shadow:0 0 26px 6px ' + color);
    const dur = Math.min(520, 240 + Math.hypot(dx, dy) * .4), arc = Math.max(-90, Math.min(90, -Math.abs(dx) * .25));
    const tr = setInterval(function () { const r = o.getBoundingClientRect(); fxBurst(r.left + r.width / 2, r.top + r.height / 2, [color, '#ffffff'], 2, 14, 5); }, 40);
    await o.animate([{ transform: 'translate(-50%,-50%) scale(.5)' }, { transform: 'translate(calc(-50% + ' + dx / 2 + 'px), calc(-50% + ' + (dy / 2 + arc) + 'px)) scale(1.15)' }, { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.9)' }],
      { duration: dur, easing: 'cubic-bezier(.45,0,.75,.6)' }).finished.catch(function () {});
    clearInterval(tr); o.remove();
  }
  if (location.hostname === 'localhost') window.__fx = { impact: impact, bolt: bolt, lunge: lunge, ring: fxRing, burst: fxBurst, play: function (ev) { return playEvents(ev); } };   // tests locaux
  async function showCard(cid, who) {
    const s = $('#pmShow'); s.innerHTML = bigCard(cid) + '<small>' + esc(who) + ' achète ' + esc(cardName(cid)) + '</small>'; s.hidden = false;
    await wait(1600); s.hidden = true;
  }
  async function playEvents(ev, stepView) {
    let src = null, atk = null;                       // qui lance l'effet en cours ; attaquant/cible de l'attaque en cours
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      histEv(e);
      if (e.t === 'buy') { src = null; atk = null; if (e.p !== MT.v.me) await showCard(e.c, foeName()); }
      else if (e.t === 'cap') {
        const row = $('#pvpMatch [data-ab="' + e.u + ':' + e.k + '"]'); if (row) { row.classList.add('cast'); setTimeout(function () { row.classList.remove('cast'); }, 700); }
        if (e.atk && e.tgt) { atk = [e.u, e.tgt]; src = null; await lunge(e.u, e.tgt); }
        else {
          src = e.u; atk = null;
          const t = fxEl(e.u); if (t) { const c = center(t); fxRing(c[0], c[1], '#ffd36b', 220, 520); fxBurst(c[0], c[1], ['#ffd36b', '#ffffff'], 14, 80, 6, true); }
          floatOn(e.u, e.n, 'info'); await wait(hOwner(e.u) === MT.v.me ? 250 : 550);
        }
      }
      else if (e.t === 'atk') { atk = [e.from, e.to]; src = null; await lunge(e.from, e.to); }
      else if (e.t === 'dmg') {
        const n = e.n + (e.arm || 0);
        // plusieurs cibles touchées d'un coup : onde de choc plutôt qu'un projectile chacune
        let k = i; while (k + 1 < ev.length && ev[k + 1].t === 'dmg' && ev[k + 1].src === e.src) k++;
        const fromAtk = atk && e.src === atk[0];
        if (e.src === 'ot') { impact(e.u, n, 'spell'); floatOn(e.u, '−' + n, 'dmg'); }
        else if (!fromAtk && k - i >= 2) {
          const bd = $('#pvpMatch .pm-board'), c = bd ? center(bd) : [innerWidth / 2, innerHeight / 2];
          fxFlash(c[0], c[1], 'rgba(255,120,60,.85)', 260); fxRing(c[0], c[1], '#ff8a3c', Math.min(innerWidth, 900), 560); fxQuake(4); await wait(160);
          for (let m = i; m <= k; m++) { if (m > i) histEv(ev[m]); const q = ev[m].n + (ev[m].arm || 0); impact(ev[m].u, q / 60, 'spell'); floatOn(ev[m].u, '−' + q, 'dmg'); }
          i = k; await wait(220); continue;
        } else {
          if (!fromAtk && e.src && e.src !== e.u) await bolt(e.src, e.u, '#6fc4ff');
          impact(e.u, n / 60, fromAtk ? 'hit' : 'spell'); floatOn(e.u, '−' + n, 'dmg');
        }
      }
      else if (e.t === 'heal') { const t = fxEl(e.u); if (t) { const c = center(t); fxBurst(c[0], c[1] + 20, ['#58f29a', '#c6ffd9'], 12, 70, 6, true); fxRing(c[0], c[1], '#4ff08a', 130); } floatOn(e.u, '+' + e.n, 'heal'); }
      else if (e.t === 'buff') { const t = fxEl(e.u); if (t) { const c = center(t); fxRing(c[0], c[1], '#ffd36b', 150, 520); fxBurst(c[0], c[1], ['#ffd36b', '#fff2c4'], 10, 60, 5, true); } floatOn(e.u, '+' + e.a + '/+' + e.h, 'buff'); }
      else if (e.t === 'arm') { const t = fxEl(e.u); if (t) { const c = center(t); fxRing(c[0], c[1], '#c9d2df', 170, 520); fxBurst(c[0], c[1], ['#dfe6f0', '#8f9bb0'], 10, 60, 6, true); } floatOn(e.u, '+' + e.n + ' armure', 'armor'); }
      else if (e.t === 'shield') { const t = fxEl(e.u); if (t) { const c = center(t); fxRing(c[0], c[1], '#ffe27a', 160, 420); fxBurst(c[0], c[1], ['#fff4c2', '#ffd36b', '#ffffff'], 18, 90, 8); } floatOn(e.u, 'Bouclier brisé', 'info'); }
      else if (e.t === 'silence') { const t = fxEl(e.u); if (t) { const c = center(t); fxRing(c[0], c[1], '#b58bff', 140); } floatOn(e.u, 'Silence', 'info'); }
      else if (e.t === 'exe') { const t = fxEl(e.u); if (t) { const c = center(t); fxFlash(c[0], c[1], 'rgba(160,60,255,.9)', 200); fxBurst(c[0], c[1], ['#b58bff', '#2a0b4a', '#ffffff'], 20, 100, 9); fxQuake(3); } floatOn(e.u, 'Exécuté', 'info'); }
      else if (e.t === 'kw') floatOn(e.u, PV.KWN[e.k] || 'Prêt', 'info');
      else if (e.t === 'cdr') floatOn(e.u, '⟳ −' + e.n, 'info');
      else if (e.t === 'revive') { const t = fxEl(e.u); if (t) { const c = center(t); fxRing(c[0], c[1], '#58f29a', 200, 600); } floatOn(e.u, 'De retour !', 'heal'); }
      else if (e.t === 'obj' || e.t === 'up') { floatOn(e.u, cardName(e.c), 'buff'); const t = fxEl(e.u); if (t) { const c = center(t); fxRing(c[0], c[1], '#ffd36b', 200, 600); fxBurst(c[0], c[1], ['#ffd36b', '#ffffff'], 14, 80, 6, true); } }
      else if (e.t === 'freeze') { if (src && src !== e.u) await bolt(src, e.u, '#9fe4ff'); const t = fxEl(e.u); if (t) { const c = center(t); fxRing(c[0], c[1], '#9fe4ff', 150); fxBurst(c[0], c[1], ['#e8faff', '#9fe4ff'], 14, 70, 6); t.classList.add('fx-froze'); setTimeout(function () { t.classList.remove('fx-froze'); }, 700); } floatOn(e.u, 'Timeout', 'info'); }
      else if (e.t === 'map' || e.t === 'club') { const t = e.t === 'map' ? $('#pmMana') : $(e.p === MT.v.me ? '#pmMyHero' : '#pmFoeHero'); if (t) { const c = center(t); fxRing(c[0], c[1], '#ffd36b', 260, 600); } }
      else if (e.t === 'ot') { toast('Prolongation : tout le monde perd ' + e.pct + ' % de ses PV à chaque tour !', true); fxQuake(3); }
      else if ((e.t === 'forfeit' || e.t === 'afk') && e.p !== MT.v.me) toast(foeName() + (e.t === 'afk' ? ' ne répond plus.' : ' a abandonné.'));
      else if (e.t === 'die') { const n = el(e.u); if (n) { const c = center(n); fxBurst(c[0], c[1], ['#2b2b33', '#55556a', '#ff9a4a'], 16, 80, 9); n.classList.add('dying'); } }
      if (e.t === 'dmg' || e.t === 'heal' || e.t === 'buff' || e.t === 'arm') await wait(150);
    }
    if (ev.some(function (e) { return e.t === 'die'; })) await wait(450);
  }
  async function playSteps(steps) {
    for (const st of steps || []) {
      await playEvents(st.ev, st.view);
      if (st.view) {
        MT.v = st.view; renderMatch();
        if (st.ev.some(function (e) { return e.t === 'turn' && e.p !== MT.v.me; })) await turnBanner(false);
        await wait(st.view && !st.view.mine && st.a && st.a.t !== 'end' ? 450 : 80);
      }
    }
  }
  function endScreen(res, fin, forfeit) {
    const T = { 1: ['Victoire', 'win'], 0: ['Égalité', 'draw'], '-1': [forfeit ? 'Abandon' : 'Défaite', 'lose'] }[res];
    const up = fin && fin.rang !== fin.ancien_rang && res === 1;
    $('#pmEndScreen').innerHTML = '<div class="pm-end-box tier tier-' + (fin ? fin.rang : 'Bronze') + '"><h2 class="' + T[1] + '">' + T[0] + '</h2>' +
      (fin ? '<div class="pm-end-gain"><span><b>' + (fin.points >= 0 ? '+' : '') + fin.points + '</b> pts</span><span><b>+' + fin.pieces + '</b> pièces</span><span>' + rankBadge(fin.rang, true) + ' ' + esc(fin.rang) + ' · ' + fin.total + ' pts</span></div>' : '') +
      (up ? '<div class="pm-rankup">Nouveau rang : ' + esc(fin.rang) + ' !</div>' : '') + (fin && !fin.pieces ? '<small class="muted">Limite de matchs récompensés en pièces atteinte pour aujourd\'hui.</small>' : '') +
      (MT.live && !MT.classe ? '<small class="muted">Duel amical : pas de points ni de pièces.</small>' : MT.training ? '<small class="muted">Entraînement : pas de points ni de pièces.</small>' : '') +
      '<div class="pm-end-btns"><button class="btn btn-ghost" type="button" data-pm-back>Retour à l\'arène</button>' + (MT.live && !MT.classe ? '' : '<button class="btn btn-gold btn-lg" type="button" data-pm-again>Rejouer</button>') + '</div></div>';
    $('#pmEndScreen').hidden = false;
    if (ARN.me) ARN.me.en_cours = null;
    refresh();
  }
  $('#pmEndScreen').addEventListener('click', function (e) {
    if (e.target.closest('[data-pm-back]')) { closeMatch(); return; }
    if (e.target.closest('[data-pm-again]')) { const tr = MT.training; $('#pmEndScreen').hidden = true; $('#pvpMatch').hidden = true; document.body.style.overflow = ''; MT.id = null; MT.live = false; if (tr) startBot(true); else startMatch(); }
  });

  function renderAll() { renderAuthState(); renderBinds(); renderQuests(); renderHome(); renderBoosters(); renderCollection(); renderBoard(); renderMe(); }

  // =====================================================================
  // Navigation
  // =====================================================================
  const VIEWS = ['accueil', 'boosters', 'collection', 'arene', 'marche', 'classement', 'amis', 'profil', 'joueur'];
  const TITLES = { accueil: 'Accueil', boosters: 'Boosters', collection: 'Collection', marche: 'Marché', classement: 'Classement', profil: 'Profil', joueur: 'Joueur', amis: 'Amis', arene: 'Arène' };
  function route() {
    let v = location.hash.slice(1); if (v === 'echanges') v = 'marche';
    let who = ''; if (v.indexOf('joueur/') === 0) { try { who = decodeURIComponent(v.slice(7)); } catch (e) { who = v.slice(7); } v = 'joueur'; }
    let view = VIEWS.indexOf(v) >= 0 && (v !== 'joueur' || who) ? v : 'accueil';
    const needLogin = (view === 'profil' || view === 'amis') && !USER; if (needLogin) view = 'accueil';
    $$('[data-view]').forEach(function (el) { el.hidden = el.dataset.view !== view; });
    $$('[data-link]').forEach(function (a) { if (a.dataset.link === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $$('#wheelModal.open, #authModal.open, #pfModal.open, #exModal.open, #dkModal.open').forEach(closeModal); closeCard();
    if ($('#mkModal').classList.contains('open')) closeMk();
    if (view === 'profil' && S) { $('#pseudoInput').value = S.pseudo || ''; loadMine(); }
    if (view === 'joueur') loadPublic(who);
    if (view === 'amis') { renderAmis(); loadAmis(); }
    if (view === 'arene') loadArene();
    if (view === 'classement') loadBoard();
    if (view === 'marche') loadMarket();
    if (needLogin) openAuth('login');
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  // =====================================================================
  // Fenêtres
  // =====================================================================
  function openModal(sel) { const m = $(sel); m.classList.add('open'); m.setAttribute('aria-hidden', 'false'); const f = m.querySelector('input:not([type=hidden]), button.wheel-hub'); if (f) setTimeout(function () { f.focus(); }, 50); }
  function closeModal(m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); }
  function openAuth(tab) { setAuthTab(tab || 'login'); $('#loginMsg').textContent = ''; $('#signupMsg').textContent = ''; openModal('#authModal'); }
  function setAuthTab(tab) {
    $$('[data-auth-tab]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.authTab === tab); });
    $('#loginForm').hidden = tab !== 'login'; $('#signupForm').hidden = tab !== 'signup';
    $('#authTitle').textContent = tab === 'login' ? 'Content de te revoir' : 'Rejoins Clutch TCG';
  }
  function msg(el, text, kind) { el.className = 'form-msg' + (kind ? ' ' + kind : ''); el.textContent = text; }
  function hint(el, text, kind) { el.className = 'hint' + (kind ? ' ' + kind : ''); el.textContent = text; }
  function busy(btn, on, label) { if (on) { btn._l = btn.innerHTML; btn.disabled = true; btn.textContent = label || 'Patiente…'; } else { btn.disabled = false; if (btn._l) btn.innerHTML = btn._l; } }

  // =====================================================================
  // Comptes
  // =====================================================================
  async function setUser(u) {
    USER = u ? { email: u.email } : null;
    $('#testPanel').hidden = true; PF.mine = null; AM.list = AM.ex = null;
    if (!USER) { S = null; renderAll(); return; }
    closeModal($('#authModal'));
    await refresh();
    if (location.hash === '#arene') loadArene();
    try { $('#testPanel').hidden = !(await rpc('suis_testeur')); } catch (e) {}
  }

  // Force du mot de passe (indication seulement : le minimum imposé est 8 caractères)
  function pwdScore(p) { let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++; return s; }
  $('#suPwd').addEventListener('input', function () {
    const p = this.value, sc = pwdScore(p), bar = $('.pwd-meter i');
    bar.style.width = (p ? Math.max(12, sc / 5 * 100) : 0) + '%';
    bar.style.background = sc <= 1 ? 'var(--bad)' : sc <= 3 ? 'var(--gold)' : 'var(--ok)';
    if (!p) hint($('#suPwdHint'), '8 caractères minimum.');
    else if (p.length < 8) hint($('#suPwdHint'), 'Encore ' + (8 - p.length) + ' caractère' + (8 - p.length > 1 ? 's' : '') + '.', 'err');
    else hint($('#suPwdHint'), sc <= 2 ? 'Correct. Ajoute des chiffres ou des symboles pour le rendre plus sûr.' : 'Mot de passe solide.', 'ok');
    checkPwd2();
  });
  function checkPwd2() {
    const a = $('#suPwd').value, b = $('#suPwd2').value;
    if (!b) { hint($('#suPwd2Hint'), ''); $('#suPwd2').classList.remove('err', 'ok'); return; }
    const ok = a === b; hint($('#suPwd2Hint'), ok ? 'Les mots de passe correspondent.' : 'Les mots de passe ne correspondent pas.', ok ? 'ok' : 'err');
    $('#suPwd2').classList.toggle('err', !ok); $('#suPwd2').classList.toggle('ok', ok);
  }
  $('#suPwd2').addEventListener('input', checkPwd2);

  // Vérifie le pseudo pendant la saisie
  function pseudoWatcher(input, hintEl) {
    let t = 0, last = '';
    input.addEventListener('input', function () {
      const v = input.value.trim(); clearTimeout(t); input.classList.remove('err', 'ok');
      if (!v) { hint(hintEl, '3 à 16 caractères : lettres, chiffres, point, _ ou -.'); return; }
      if (!NAME_OK.test(v)) { hint(hintEl, '3 à 16 caractères : lettres, chiffres, point, _ ou - (pas d\'espace ni d\'accent).', 'err'); input.classList.add('err'); return; }
      hint(hintEl, 'Vérification…'); last = v;
      t = setTimeout(async function () {
        try {
          const free = await rpc('pseudo_libre', { p: v });
          if (input.value.trim() !== last) return;
          hint(hintEl, free ? 'Pseudo disponible.' : 'Ce pseudo est déjà pris.', free ? 'ok' : 'err'); input.classList.add(free ? 'ok' : 'err');
        } catch (e) { hint(hintEl, ''); }
      }, 400);
    });
  }
  pseudoWatcher($('#suPseudo'), $('#suPseudoHint'));
  pseudoWatcher($('#pickInput'), $('#pickHint'));

  $('#signupForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const pseudo = $('#suPseudo').value.trim(), email = $('#suEmail').value.trim(), p1 = $('#suPwd').value, p2 = $('#suPwd2').value, m = $('#signupMsg'), btn = this.querySelector('[type=submit]');
    if (!NAME_OK.test(pseudo)) return msg(m, 'Choisis un pseudo de 3 à 16 caractères (lettres, chiffres, point, _ ou -).', 'err');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg(m, 'Adresse e-mail invalide.', 'err');
    if (p1.length < 8) return msg(m, 'Le mot de passe doit faire au moins 8 caractères.', 'err');
    if (p1 !== p2) return msg(m, 'Les deux mots de passe ne correspondent pas.', 'err');
    busy(btn, true, 'Création…');
    try {
      if (!(await rpc('pseudo_libre', { p: pseudo }))) throw new Error('Ce pseudo est déjà pris.');
      if (!ONLINE) { DEMO.signup(email, p1, pseudo); await setUser({ email: email }); toast('Compte démo créé. 3 boosters offerts !'); return; }
      const r = await sb.auth.signUp({ email: email, password: p1, options: { data: { pseudo: pseudo }, emailRedirectTo: SITE } });
      if (r.error) throw r.error;
      if (r.data.session) { toast('Compte créé. 3 boosters offerts !'); }
      else { msg(m, 'Compte créé. Ouvre le lien envoyé à ' + email + ' pour l\'activer.', 'ok'); this.reset(); $('.pwd-meter i').style.width = 0; }
    } catch (err) { msg(m, authError(err), 'err'); }
    finally { busy(btn, false); }
  });

  $('#loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const email = $('#liEmail').value.trim(), pwd = $('#liPwd').value, m = $('#loginMsg'), btn = this.querySelector('[type=submit]');
    if (!email || !pwd) return msg(m, 'Remplis ton e-mail et ton mot de passe.', 'err');
    if (!ONLINE) return msg(m, 'En mode démo, utilise « Inscription » pour créer un compte de test.', 'err');
    busy(btn, true, 'Connexion…');
    try { const r = await sb.auth.signInWithPassword({ email: email, password: pwd }); if (r.error) throw r.error; this.reset(); }
    catch (err) { msg(m, authError(err), 'err'); }
    finally { busy(btn, false); }
  });

  async function oauth(provider) {
    if (!ONLINE) { toast('La connexion ' + (provider === 'google' ? 'Google' : 'Discord') + ' marchera dès que le serveur sera branché.', true); return; }
    const r = await sb.auth.signInWithOAuth({ provider: provider, options: { redirectTo: SITE } });
    if (r.error) toast(authError(r.error), true);
  }

  async function forgot() {
    const email = $('#liEmail').value.trim(), m = $('#loginMsg');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg(m, 'Écris ton e-mail ci-dessus, puis clique sur « Mot de passe oublié ».', 'err'); $('#liEmail').focus(); return; }
    if (!ONLINE) { msg(m, 'Indisponible en mode démo.', 'err'); return; }
    const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: SITE });
    // Même message que le compte existe ou non, pour ne pas révéler quels e-mails sont inscrits
    if (r.error && /rate|security/i.test(r.error.message)) msg(m, authError(r.error), 'err');
    else msg(m, 'Si un compte existe avec cet e-mail, tu vas recevoir un lien pour changer ton mot de passe.', 'ok');
  }

  $('#pwdForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const a = $('#npPwd').value, b = $('#npPwd2').value, m = $('#pwdMsg'), btn = this.querySelector('[type=submit]');
    if (a.length < 8) return msg(m, 'Le mot de passe doit faire au moins 8 caractères.', 'err');
    if (a !== b) return msg(m, 'Les deux mots de passe ne correspondent pas.', 'err');
    busy(btn, true);
    try { const r = await sb.auth.updateUser({ password: a }); if (r.error) throw r.error; closeModal($('#pwdModal')); toast('Mot de passe changé.'); this.reset(); }
    catch (err) { msg(m, authError(err), 'err'); }
    finally { busy(btn, false); }
  });

  $('#pickForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const v = $('#pickInput').value.trim(), m = $('#pickMsg'), btn = this.querySelector('[type=submit]');
    if (!NAME_OK.test(v)) return msg(m, 'Le pseudo doit faire 3 à 16 caractères (lettres, chiffres, point, _ ou -).', 'err');
    busy(btn, true);
    try { await rpc('choisir_pseudo', { p: v }); closeModal($('#pseudoModal')); toast('Bienvenue ' + v + ' ! Tes 3 boosters t\'attendent.'); await refresh(); }
    catch (err) { msg(m, err.message, 'err'); }
    finally { busy(btn, false); }
  });

  $('#pseudoForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const v = $('#pseudoInput').value.trim(), m = $('#pseudoMsg');
    if (!NAME_OK.test(v)) return msg(m, 'Le pseudo doit faire 3 à 16 caractères (lettres, chiffres, point, _ ou -).', 'err');
    try { await rpc('choisir_pseudo', { p: v }); msg(m, 'Pseudo enregistré.', 'ok'); await refresh(); }
    catch (err) { msg(m, err.message, 'err'); }
  });

  async function logout() {
    if (ONLINE) await sb.auth.signOut(); else DEMO.logout();
    await setUser(null); location.hash = '#accueil'; toast('Tu es déconnecté.');
  }

  // =====================================================================
  // Ouverture de booster
  // =====================================================================
  const RC = { common: '#e4e0ee', uncommon: '#4fd1c5', epic: '#b46bff', legend: '#f2c25b', secret: '#ff7ad9', goat: '#ffffff' };
  const FXC = { common: ['#ffffff', '#d9d4e8'], uncommon: ['#4fd1c5', '#c9fff8', '#ffffff'], epic: ['#b46bff', '#e2c4ff', '#ffffff'], legend: ['#f2c25b', '#fff1c4', '#ffffff', '#ffb02e'], secret: ['#ff7ad9', '#ffd1f1', '#ffffff', '#b996ff'], goat: ['#ff7eb6', '#ffd36b', '#ffffff', '#6fd0ff', '#b996ff', '#f2c25b'] };
  const OP = { phase: 'off', res: null, req: null, err: null, list: [], idx: 0, busy: false, tearing: false, tp: 0, emit: null };
  const opener = $('#opener'), opPack = $('#opPack'), opReveal = $('#opReveal');
  const setRc = function (col) { opener.style.setProperty('--rc', col); };
  const shake = function () { const st = $('#opStage'); st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  function flash(color) { const f = $('#opFlash'); f.style.setProperty('--fc', color); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  function opButtons(show) { $$('#opActions [data-op]').forEach(function (b) { b.hidden = show.indexOf(b.dataset.op) < 0 || (b.dataset.op === 'next' && !(S && S.boosters > 0)); }); }
  function hideBanner() { const b = $('#opBanner'); if (b.classList.contains('show')) b.classList.add('out'); }

  // ---------- Particules ----------
  const FX = { ctx: null, ps: [], raf: 0, w: 0, h: 0 };
  function fxInit() {
    const c = $('#opFx'), d = Math.min(2, window.devicePixelRatio || 1);
    FX.w = window.innerWidth; FX.h = window.innerHeight; c.width = FX.w * d; c.height = FX.h * d;
    FX.ctx = c.getContext('2d'); FX.ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function spawn(x, y, colors, vx, vy, size, decay, g) {
    FX.ps.push({ x: x, y: y, vx: vx, vy: vy, life: 1, decay: decay, size: size, c: colors[Math.floor(Math.random() * colors.length)], rot: Math.random() * 6, vr: (Math.random() - .5) * .3, sq: Math.random() < .55, g: g });
  }
  function burst(x, y, colors, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = power * (.35 + Math.random() * .9);
      spawn(x, y, colors, Math.cos(a) * v, Math.sin(a) * v - power * .25, 2 + Math.random() * 4.5, .007 + Math.random() * .014, .12);
    }
    fxRun();
  }
  // Particules aspirées vers la carte (charge avant l'explosion)
  function implode(colors, n, ms) {
    const r = opReveal.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = Math.max(FX.w, FX.h) * .55, frames = ms / 16.7;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = R * (.6 + Math.random() * .5), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, f = frames * (.6 + Math.random() * .4);
      FX.ps.push({ x: x, y: y, vx: (cx - x) / f, vy: (cy - y) / f, life: 1, decay: 1 / f, size: 1.5 + Math.random() * 3, c: colors[Math.floor(Math.random() * colors.length)], rot: 0, vr: 0, sq: false, g: 0, nd: true });
    }
    fxRun();
  }
  function fxRun() { if (!FX.raf) FX.raf = requestAnimationFrame(fxLoop); }
  function fxLoop() {
    FX.raf = 0; const ctx = FX.ctx; if (!ctx) return;
    ctx.clearRect(0, 0, FX.w, FX.h);
    if (OP.crackle && !opReveal.hidden) {
      const r = opReveal.getBoundingClientRect(), t = Math.random() * 4, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const x = t < 1 ? r.left + r.width * t : t < 2 ? r.right : t < 3 ? r.left + r.width * (t - 2) : r.left, y = t < 1 ? r.top : t < 2 ? r.top + r.height * (t - 1) : t < 3 ? r.bottom : r.top + r.height * (t - 3);
      const dx = x - cx, dy = y - cy, n = Math.hypot(dx, dy) || 1;
      if (Math.random() < .7) spawn(x, y, OP.crackle, dx / n * (1 + Math.random() * 2.5), dy / n * (1 + Math.random() * 2.5), 1.4 + Math.random() * 2, .045 + Math.random() * .04, 0);
    }
    if (OP.rain) {
      for (let i = 0; i < 3; i++) spawn(Math.random() * FX.w, -10, ['#f2c25b', '#ffd36b', '#ffffff', '#ff7eb6', '#6fd0ff'], (Math.random() - .5) * 1.5, 1 + Math.random() * 2.5, 5 + Math.random() * 5, .0035 + Math.random() * .003, .03);
    }
    if (OP.emit) {
      const r = opReveal.getBoundingClientRect();
      for (let i = 0; i < 2; i++) {
        const side = Math.random(), x = side < .5 ? r.left + Math.random() * r.width : (side < .75 ? r.left : r.right), y = side < .5 ? r.bottom - Math.random() * r.height * .2 : r.top + Math.random() * r.height;
        spawn(x, y, OP.emit, (Math.random() - .5) * 1.2, -1 - Math.random() * 2.2, 1.5 + Math.random() * 3, .01 + Math.random() * .012, -.01);
      }
    }
    FX.ps = FX.ps.filter(function (p) {
      p.vy += p.g; if (!p.nd) { p.vx *= .985; p.vy *= .985; } p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.decay;
      if (p.life <= 0) return false;
      ctx.globalAlpha = Math.min(1, p.life * 1.6); ctx.fillStyle = p.c;
      if (p.sq) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size / 2, 0, 6.283); ctx.fill(); }
      return true;
    });
    ctx.globalAlpha = 1;
    if (FX.ps.length || OP.emit || OP.crackle || OP.rain) fxRun();
  }
  function centerOf(el, fy) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * (fy == null ? .5 : fy)]; }

  // ---------- Inclinaisons amorties (le booster et la carte suivent le pointeur en douceur) ----------
  const SM = { raf: 0, items: [] };
  function smooth(el, apply) { const o = { el: el, apply: apply, cur: { x: 0, y: 0, o: 0 }, tgt: { x: 0, y: 0, o: 0 } }; SM.items.push(o); return o; }
  function smLoop() {
    SM.raf = 0; let moving = false;
    SM.items.forEach(function (o) {
      ['x', 'y', 'o'].forEach(function (k) { const d = o.tgt[k] - o.cur[k]; if (Math.abs(d) > .002) { o.cur[k] += d * .14; moving = true; } else o.cur[k] = o.tgt[k]; });
      o.apply(o.cur);
    });
    if (moving) SM.raf = requestAnimationFrame(smLoop);
  }
  function smKick() { if (!SM.raf) SM.raf = requestAnimationFrame(smLoop); }
  const packTilt = smooth(null, function (c) { const pk = opPack.querySelector('.pack'); if (pk) pk.style.transform = 'rotateX(' + (c.y * -14).toFixed(2) + 'deg) rotateY(' + (c.x * 18).toFixed(2) + 'deg)'; });
  const cardTilt = smooth(null, function (c) {
    const el = $$('.rv', opReveal)[OP.idx], card = el && el.querySelector('.cc.big'); if (!card) return;
    card.style.setProperty('--rx', (-c.y * 20).toFixed(2) + 'deg'); card.style.setProperty('--ry', (c.x * 24).toFixed(2) + 'deg');
    card.style.setProperty('--mx', (50 + c.x * 100).toFixed(1) + '%'); card.style.setProperty('--my', (50 + c.y * 100).toFixed(1) + '%'); card.style.setProperty('--o', c.o.toFixed(3));
  });

  function swayLoop() {
    if (!OP.sway || OP.phase !== 'reveal') return;
    const t = performance.now();
    if (t - (OP.lastMove || 0) > 1400) { cardTilt.tgt = { x: Math.sin(t / 1100) * .24, y: Math.cos(t / 1500) * .17, o: .85 }; smKick(); }
    requestAnimationFrame(swayLoop);
  }
  // Attente qu'un toucher peut écourter (pour passer les indices)
  function sleepH(ms) { return new Promise(function (done) { const t0 = performance.now(); (function chk() { if (OP.hurry || performance.now() - t0 >= ms) done(); else requestAnimationFrame(chk); })(); }); }
  // Un indice arrive en claquant au centre, puis se range en étiquette au-dessus de la carte
  async function clue(text, sub, ms, chip, photo) {
    if (!text) return;
    text = String(text);
    if (photo) photoOn(photo); else photoOff();
    const el = $('#opClue'); el.innerHTML = (sub ? '<small>' + esc(sub) + '</small>' : '') + esc(text);
    el.className = 'op-clue' + (text.length > 12 ? ' long' : ''); void el.offsetWidth; el.classList.add('in');
    setTimeout(function () { const r = OP.list[OP.idx] ? OP.list[OP.idx].c.rarity : 'legend'; flash(RC[r] || '#fff'); shake(); burst(FX.w / 2, FX.h * .46, FXC[r] || FXC.legend, 34, 9); }, 230);
    await sleepH(ms); el.classList.remove('in'); el.classList.add('outc');
    if (chip !== false) { const chips = $('#opChips'); chips.classList.remove('fade'); chips.insertAdjacentHTML('beforeend', '<span class="op-chip">' + (sub ? '<small>' + esc(sub) + '</small>' : '') + esc(text) + '</span>'); }
    await sleepH(300); el.className = 'op-clue';
  }
  // Palmarès mis en avant pendant le walkout des GOAT
  // Photos de carrière affichées derrière les indices du walkout (dans l'ordre : jeu, époque, catégorie, palmarès, GOAT)
  const GOAT_PHOTOS = {
    Faker: [1, 2, 3, 4, 5].map(function (i) { return 'assets/goat/faker-' + i + '.webp?v=1'; }),
    ZywOo: [1, 2, 3, 4, 5].map(function (i) { return 'assets/goat/zywoo-' + i + '.webp?v=1'; }),
    Kaydop: [1, 2, 3, 4, 5].map(function (i) { return 'assets/goat/kaydop-' + i + '.webp?v=1'; }),
    Shotzzy: [1, 2, 3, 4, 5].map(function (i) { return 'assets/goat/shotzzy-' + i + '.webp?v=1'; }),
    N0tail: [1, 2, 3, 4, 5].map(function (i) { return 'assets/goat/n0tail-' + i + '.webp?v=1'; })
  };
  function photoOn(src) {
    const el = $('#opPhoto'), img = el.querySelector('i');
    img.style.backgroundImage = 'url("' + src + '")'; el.classList.add('on');
    img.classList.remove('kb'); void img.offsetWidth; img.classList.add('kb');
  }
  function photoOff() { $('#opPhoto').classList.remove('on'); }
  // Le dossier GOAT : chaque info arrive sur une photo (polaroïd), puis va s'épingler autour de la carte
  async function dossier(c) {
    const box = $('#opDossier'); box.innerHTML = ''; box.className = 'op-dossier';
    opener.classList.add('cinema'); auInit(); SFX.crowd(8.5);
    const cam = box.animate([{ transform: 'scale(1) translate(0,0)' }, { transform: 'scale(1.08) translate(-1%, 1%)' }], { duration: 9000, easing: 'ease-in-out', fill: 'forwards' });
    const own = GOAT_PHOTOS[c.name] || [];
    const pool = CATALOG.filter(function (x) { return x.game === c.game && x.img && x.id !== c.id && x.rarity !== 'goat'; })
      .sort(function (a, b) { return RORDER[b.rarity] - RORDER[a.rarity] || Math.random() - .5; });
    const trophy = pool.find(function (x) { return /troph|coupe|aegis|major|champion|sacre|doubl/i.test(x.name); });
    const rest = pool.filter(function (x) { return x !== trophy; }).map(function (x) { return x.img; });
    const pick = function (i, alt) { return own[i] || alt || rest[i % Math.max(1, rest.length)] || c.img; };
    const items = [
      ['Jeu', c.game, pick(0, rest[0])], ['Époque', c.year, pick(1, rest[1])], ['Catégorie', c.type, pick(2, rest[2])],
      ['Palmarès', GOAT_HOOK[c.name], pick(3, trophy && trophy.img)], ['Rareté', 'Greatest of all time', own[4] || c.img]
    ].filter(function (x) { return x[1]; });
    items.forEach(function (x) { const im = new Image(); im.src = x[2]; });
    const W = window.innerWidth, H = window.innerHeight, small = W < 700;
    const slots = [[-.31, -.2, -11], [.31, -.19, 9], [-.31, .22, 7], [.31, .23, -8]];
    for (let k = 0; k < items.length; k++) {
      const it = items[k], last = k === items.length - 1;
      flash('rgba(255,255,255,.9)'); setTimeout(function () { flash(last ? 'rgba(255,211,107,.9)' : 'rgba(255,255,255,.6)'); }, 110);
      const p = document.createElement('div');
      p.className = 'pol in' + (last ? ' gp' : '');
      p.style.setProperty('--rot', ((Math.random() - .5) * 8).toFixed(1) + 'deg');
      p.innerHTML = '<div class="ph" style="background-image:url(&quot;' + it[2] + '&quot;)"></div><div class="cap"><small>' + esc(it[0]) + '</small><b>' + esc(it[1]) + '</b></div>';
      box.querySelectorAll('.pol').forEach(function (q) { q.classList.add('pinned'); });
      box.appendChild(p); shake(); SFX.shutter();
      box.animate([{ scale: 1.035 }, { scale: 1 }], { duration: 450, easing: 'cubic-bezier(.2,.8,.3,1)', composite: 'add' });
      burst(W / 2, H * .46, last ? FXC.goat : ['#ffffff', '#ffe9b0', '#f2c25b'], last ? 90 : 30, last ? 13 : 8);
      await sleepH(last ? 1400 : 1050);
      if (!last) {
        const sl = slots[k % slots.length];
        p.style.setProperty('--tx', (sl[0] * W * (small ? .9 : 1)).toFixed(0) + 'px'); p.style.setProperty('--ty', (sl[1] * H).toFixed(0) + 'px');
        p.style.setProperty('--rot', sl[2] + 'deg'); p.style.setProperty('--sc', small ? '.48' : '.56');
        await sleepH(280);
      } else {
        p.classList.add('pulse');
        // Le tampon GOAT frappé sur le dossier
        p.insertAdjacentHTML('beforeend', '<span class="pstamp">GOAT</span>'); const st = p.querySelector('.pstamp'); void st.offsetWidth; st.classList.add('hit');
        setTimeout(function () { SFX.stamp(); shake(); flash('rgba(214,28,58,.35)'); }, 300);
        await sleepH(700);
      }
    }
    cam.cancel();
  }
  // Rafale de flashs façon paparazzi : les visuels du même jeu s'empilent de plus en plus vite
  async function strobe(c) {
    const pool = CATALOG.filter(function (x) { return x.game === c.game && x.img && x.id !== c.id && x.rarity !== 'goat'; })
      .sort(function (a, b) { return RORDER[b.rarity] - RORDER[a.rarity] || Math.random() - .5; }).map(function (x) { return x.img; });
    const imgs = (GOAT_PHOTOS[c.name] || []).concat(pool).slice(0, 14);
    if (!imgs.length) return;
    while (imgs.length < 10) imgs.push(imgs[imgs.length % Math.max(1, imgs.length)]);
    const box = $('#opStrobe'); box.innerHTML = ''; box.className = 'op-strobe on';
    imgs.forEach(function (src) { const im = new Image(); im.src = src; });
    for (let i = 0; i < imgs.length && !OP.hurry; i++) {
      const fig = document.createElement('i');
      fig.style.backgroundImage = 'url("' + imgs[i] + '")';
      fig.style.left = (12 + Math.random() * 76) + '%'; fig.style.top = (14 + Math.random() * 66) + '%';
      fig.style.setProperty('--r', ((Math.random() - .5) * 36).toFixed(1) + 'deg');
      box.appendChild(fig);
      flash(i % 3 === 2 ? 'rgba(255,217,138,.9)' : 'rgba(255,255,255,.85)');
      if (i % 4 === 3) shake();
      await sleepH(Math.max(55, 190 - i * 14));
    }
    await sleepH(380);
    box.classList.add('out'); await sleepH(320);
    box.className = 'op-strobe'; box.innerHTML = '';
  }
  const GOAT_FACE = { Faker: [74, 55], ZywOo: [52, 43], Kaydop: [64, 46], Shotzzy: [84, 54], N0tail: [50, 54] };
  const GOAT_HOOK = { Faker: '6× champion du monde', ZywOo: '3× champion du Major', Kaydop: '3× champion du monde', Shotzzy: '3× champion du monde', N0tail: '2× champion de The International' };
  function wave(id, delay) { setTimeout(function () { const w = $(id); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }, delay || 0); }


  // ---------- Son : effets générés par le navigateur (aucun fichier, aucun droit) ----------
  const AU = { ctx: null, out: null, on: true, live: [] };
  try { AU.on = localStorage.getItem('clutch-son') !== '0'; } catch (e) {}
  function auInit() {
    return null; // son désactivé
    if (!AU.on) return null;
    if (!AU.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AU.ctx = new C(); AU.out = AU.ctx.createDynamicsCompressor(); AU.out.connect(AU.ctx.destination); }
    if (AU.ctx.state === 'suspended') AU.ctx.resume();
    return AU.ctx;
  }
  function auNoise(dur) { const c = AU.ctx, b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = c.createBufferSource(); n.buffer = b; return n; }
  function auGain(v) { const g = AU.ctx.createGain(); g.gain.value = v; g.connect(AU.out); AU.live.push(g); return g; }
  const SFX = {
    // Montée de tension : souffle filtré + dent de scie qui grimpent
    riser: function (dur) { const c = auInit(); if (!c) return; const t = c.currentTime, g = auGain(0);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + dur * .95); g.gain.linearRampToValueAtTime(0, t + dur);
      const n = auNoise(dur), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6; bp.frequency.setValueAtTime(200, t); bp.frequency.exponentialRampToValueAtTime(5000, t + dur); n.connect(bp).connect(g); n.start(t); n.stop(t + dur);
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(440, t + dur); og.gain.value = .12; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; o.connect(lp).connect(og).connect(g); o.start(t); o.stop(t + dur); },
    // Battement de cœur : deux coups graves
    heart: function () { const c = auInit(); if (!c) return; [0, .17].forEach(function (d, k) { const t = c.currentTime + d, o = c.createOscillator(), g = auGain(0); o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(38, t + .18); g.gain.setValueAtTime(k ? .7 : .9, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g); o.start(t); o.stop(t + .3); }); },
    // Impact : claquement + coup de basse
    impact: function (big) { const c = auInit(); if (!c) return; const t = c.currentTime;
      const n = auNoise(.25), hp = c.createBiquadFilter(), g = auGain(0); hp.type = 'highpass'; hp.frequency.value = 900; g.gain.setValueAtTime(big ? .9 : .6, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); n.connect(hp).connect(g); n.start(t);
      const o = c.createOscillator(), og = auGain(0); o.type = 'sine'; o.frequency.setValueAtTime(big ? 140 : 120, t); o.frequency.exponentialRampToValueAtTime(40, t + (big ? .9 : .4)); og.gain.setValueAtTime(big ? 1 : .8, t); og.gain.exponentialRampToValueAtTime(.001, t + (big ? 1 : .45)); o.connect(og); o.start(t); o.stop(t + 1.1); },
    // Souffle qui passe
    whoosh: function () { const c = auInit(); if (!c) return; const t = c.currentTime, n = auNoise(.7), bp = c.createBiquadFilter(), g = auGain(0); bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.setValueAtTime(3000, t); bp.frequency.exponentialRampToValueAtTime(250, t + .6); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.6, t + .25); g.gain.exponentialRampToValueAtTime(.001, t + .7); n.connect(bp).connect(g); n.start(t); },
    // Lettre qui s'écrit
    tick: function (i) { const c = auInit(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = auGain(0); o.type = 'square'; o.frequency.value = 660 + i * 70; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .08); o.connect(g); o.start(t); o.stop(t + .09); },
    // Le gros BOOM : chute de basse + éclat + carillon
    boom: function () { const c = auInit(); if (!c) return; const t = c.currentTime; SFX.impact(true);
      const o = c.createOscillator(), g = auGain(0); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.6); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.8); o.connect(g); o.start(t); o.stop(t + 1.9);
      const n = auNoise(1.6), hp = c.createBiquadFilter(), ng = auGain(0); hp.type = 'highpass'; hp.frequency.value = 5000; ng.gain.setValueAtTime(.35, t); ng.gain.exponentialRampToValueAtTime(.001, t + 1.5); n.connect(hp).connect(ng); n.start(t);
      [0, 4, 7, 12].forEach(function (st, k) { const tt = t + .08 + k * .07, so = c.createOscillator(), sg = auGain(0); so.type = 'triangle'; so.frequency.value = 523.25 * Math.pow(2, st / 12); sg.gain.setValueAtTime(.14, tt); sg.gain.exponentialRampToValueAtTime(.001, tt + 1.2); so.connect(sg); so.start(tt); so.stop(tt + 1.3); }); },
    // Déclic d'appareil photo + sifflement du flash
    shutter: function () { const c = auInit(); if (!c) return; const t = c.currentTime;
      [0, .055].forEach(function (d, k) { const n = auNoise(.04), hp = c.createBiquadFilter(), g = auGain(0); hp.type = 'highpass'; hp.frequency.value = k ? 2500 : 1500; g.gain.setValueAtTime(k ? .5 : .7, t + d); g.gain.exponentialRampToValueAtTime(.001, t + d + .04); n.connect(hp).connect(g); n.start(t + d); });
      const o = c.createOscillator(), g = auGain(0); o.type = 'sine'; o.frequency.setValueAtTime(2200, t + .06); o.frequency.exponentialRampToValueAtTime(7000, t + .4); g.gain.setValueAtTime(.0001, t + .06); g.gain.exponentialRampToValueAtTime(.05, t + .2); g.gain.exponentialRampToValueAtTime(.0001, t + .42); o.connect(g); o.start(t + .06); o.stop(t + .45); },
    // Foule qui monte
    crowd: function (dur) { const c = auInit(); if (!c) return; const t = c.currentTime, g = auGain(0);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06, t + 1); g.gain.exponentialRampToValueAtTime(.5, t + dur);
      [[500, .8], [1300, 1.2], [250, .6]].forEach(function (b) { const n = auNoise(dur + .2), bp = c.createBiquadFilter(), bg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = b[0]; bp.Q.value = b[1]; bg.gain.value = .6;
        const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 2 + Math.random() * 3; lg.gain.value = .25; l.connect(lg).connect(bg.gain); l.start(t); l.stop(t + dur + .2);
        n.connect(bp).connect(bg).connect(g); n.start(t); n.stop(t + dur + .2); }); },
    // Coup de tampon
    stamp: function () { const c = auInit(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = auGain(0); o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(45, t + .2); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); o.start(t); o.stop(t + .32);
      const n = auNoise(.08), lp = c.createBiquadFilter(), ng = auGain(0); lp.type = 'lowpass'; lp.frequency.value = 1800; ng.gain.setValueAtTime(.8, t); ng.gain.exponentialRampToValueAtTime(.001, t + .08); n.connect(lp).connect(ng); n.start(t); },
    stop: function () { if (!AU.ctx) return; const t = AU.ctx.currentTime; AU.live.forEach(function (g) { try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .15); } catch (e) {} }); AU.live = []; }
  };
  function sndBtn() { const b = $('#opSnd'); if (b) { b.textContent = AU.on ? '🔊' : '🔇'; b.setAttribute('aria-label', AU.on ? 'Couper le son' : 'Activer le son'); } }

  // ---------- Cinématique de révélation d'une GOAT ----------
  async function goatCine(c) {
    const cv = $('#opCine'), bg = $('#cineBg'), tx = $('#cineTxt'), fl = $('#cineFlash');
    // Point du visage sur chaque carte : les gros plans zooment dessus
    const f = GOAT_FACE[c.name] || [50, 45];
    const cut = function (s0, s1, dy, txt, sub) {
      bg.style.backgroundImage = 'url("' + c.img + '")'; bg.style.backgroundSize = 'cover';
      bg.style.backgroundPosition = f[0] + '% ' + (f[1] + dy) + '%'; bg.style.transformOrigin = f[0] + '% ' + (f[1] + dy) + '%';
      const k = Math.random() < .5 ? 1 : -1; bg.style.setProperty('--s0', s0); bg.style.setProperty('--s1', s1);
      bg.style.setProperty('--x0', (k * 1.5) + '%'); bg.style.setProperty('--x1', (-k * 1.5) + '%'); bg.style.setProperty('--y0', '0%'); bg.style.setProperty('--y1', '0%');
      bg.classList.remove('show'); void bg.offsetWidth; bg.classList.add('show');
      const t = String(txt);
      tx.className = 'cine-txt slam' + (t.length > 12 ? ' long' : ''); tx.innerHTML = (sub ? '<small>' + esc(sub) + '</small>' : '') + '<span data-t="' + esc(t) + '">' + esc(t) + '</span>';
      fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
      cv.classList.remove('shake'); void cv.offsetWidth; cv.classList.add('shake');
      SFX.impact(false);
    };
    cv.className = 'cine on'; bg.className = 'cine-bg'; tx.className = 'cine-txt'; tx.innerHTML = ''; fl.className = 'cine-flash';
    auInit(); SFX.riser(5.6);
    await sleep(60); cv.classList.add('bars');
    // 1. Le noir, le cœur
    tx.className = 'cine-txt line'; tx.textContent = 'Il n\'y en a qu\'un';
    SFX.heart(); await sleepH(950); if (!OP.hurry) SFX.heart(); await sleepH(950);
    // 2. Le montage
    const shots = [[1.25, 1.45, 4, c.game, 'Jeu'], [2.6, 2.9, -2, c.year || 'Légende', 'Époque'], [1.8, 2, 0, GOAT_HOOK[c.name] || 'Champion', 'Palmarès'], [1.15, 1, 0, 'Greatest of all time', '']];
    for (let i = 0; i < shots.length && !OP.hurry; i++) { const sh = shots[i]; cut(sh[0], sh[1], sh[2], sh[3], sh[4]); await sleepH(i === 3 ? 900 : 680); }
    // 3. Le silence, puis le nom
    bg.classList.remove('show'); tx.innerHTML = ''; SFX.whoosh();
    if (!OP.hurry) await sleepH(380);
    tx.className = 'cine-txt name'; const nm = c.name.toUpperCase();
    for (let i = 0; i < nm.length; i++) { tx.insertAdjacentHTML('beforeend', '<b>' + esc(nm[i]) + '</b>'); if (!OP.hurry) { SFX.tick(i); await sleepH(95); } }
    await sleepH(520);
    fl.className = 'cine-flash white'; await sleepH(420);
    // 4. BOOM
    SFX.stop(); SFX.boom();
    cv.classList.add('out'); await sleep(330);
    cv.className = 'cine';
  }

  // ---------- Ouverture ----------
  function openerShow() {
    opener.hidden = false; document.body.style.overflow = 'hidden'; fxInit(); FX.ps = [];
    Object.assign(OP, { phase: 'pack', res: null, req: null, err: null, list: [], idx: 0, busy: false, tearing: false, tp: 0, emit: null });
    opener.classList.remove('dark', 'rays', 'goatpk'); setRc('#ffffff');
    opReveal.classList.remove('hush'); $('#opChips').innerHTML = '';
    opPack.getAnimations().concat(opReveal.getAnimations()).forEach(function (an) { an.cancel(); });
    opPack.hidden = false; opPack.className = 'op-pack'; opPack.style.setProperty('--tp', 0);
    opPack.innerHTML = packHTML(SETS[0]).replace(/<\/div>$/, '<div class="pk-strip"></div><i class="pk-slit"></i><i class="pk-guide"></i></div>');
    packTilt.cur = { x: 0, y: 0, o: 0 }; packTilt.tgt = { x: 0, y: 0, o: 0 };
    opReveal.hidden = true; opReveal.innerHTML = ''; $('#opSumWrap').hidden = true; $('#opCount').hidden = true;
    $('#opBanner').className = 'op-banner'; $('#opX').hidden = false;
    $('#opHint').textContent = 'Glisse le long du haut du booster pour le déchirer';
    opButtons([]);
    requestAnimationFrame(buildStrip);
    setTimeout(function () { opPack.focus({ preventScroll: true }); }, 50);
  }
  function openerHide() { SFX.stop(); opener.classList.remove('cinema'); photoOff(); $('#opDossier').className = 'op-dossier'; $('#opDossier').innerHTML = ''; $('#opStrobe').className = 'op-strobe'; $('#opStrobe').innerHTML = ''; OP.phase = 'off'; OP.emit = null; OP.crackle = null; OP.sway = false; OP.rain = false; opener.hidden = true; document.body.style.overflow = ''; renderAll(); }
  async function startOpen() {
    if (!USER) { openAuth('signup'); return; }
    if (!S || S.boosters < 1) { toast('Tu n\'as plus de booster. Récupère le gratuit, tourne la roue ou achètes-en un.', true); location.hash = '#boosters'; return; }
    openerShow();
  }
  function bestRarity(res) { let b = 'common'; res.cartes.forEach(function (id) { const r = BY_ID[id].rarity; if (RORDER[r] > RORDER[b]) b = r; }); return b; }
  // Le tirage part dès qu'on touche le booster : la lueur de la déchirure prend la couleur de la meilleure carte
  function ensureReq() {
    if (OP.req) return OP.req;
    OP.req = rpc('ouvrir_booster').then(function (res) { OP.res = res; opener.classList.toggle('goatpk', bestRarity(res) === 'goat'); $$('#rigSeg button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); setRc(RC[bestRarity(res)]); refresh(); return res; }, function (e) { OP.err = e; throw e; });
    OP.req.catch(function () {});
    return OP.req;
  }

  // ---------- Déchirure : la bande du haut est découpée en tranches qui s'enroulent en courbe ----------
  const TEAR = { n: 30 };
  function buildStrip() {
    const pack = opPack.querySelector('.pack'), strip = opPack.querySelector('.pk-strip'); if (!pack || !strip) return;
    const W = pack.offsetWidth, H = pack.offsetHeight, sh = H * .058, w = W / TEAR.n;
    Object.assign(TEAR, { W: W, H: H, sh: sh, w: w, jag: [] });
    for (let i = 0; i <= TEAR.n; i++) TEAR.jag.push((Math.random() - .5) * sh * .32 + (i % 2 ? sh * .06 : -sh * .06));
    let h = '';
    for (let i = 0; i < TEAR.n; i++) {
      const jb = Math.max(TEAR.jag[i], TEAR.jag[i + 1]);
      h += '<i style="left:' + (i * w).toFixed(2) + 'px;width:' + (w + .8).toFixed(2) + 'px;height:' + (sh + jb).toFixed(2) + 'px;background-image:var(--img);background-size:' + W + 'px ' + H + 'px;background-position:' + (-i * w).toFixed(2) + 'px 0;transform-origin:100% ' + sh.toFixed(2) + 'px;' +
        'clip-path:polygon(0 0,100% 0,100% ' + (sh + TEAR.jag[i + 1]).toFixed(2) + 'px,0 ' + (sh + TEAR.jag[i]).toFixed(2) + 'px)"></i>';
    }
    strip.innerHTML = h; strip.style.transform = ''; strip.style.opacity = '';
    renderTear(OP.tp, 0);
  }
  function renderTear(p, fly) {
    const pack = opPack.querySelector('.pack'), body = pack && pack.querySelector('.pk-body'), strip = pack && pack.querySelector('.pk-strip');
    if (!strip || !TEAR.W) return;
    const W = TEAR.W, H = TEAR.H, sh = TEAR.sh, w = TEAR.w, F = p * W, sl = strip.children;
    // Le sachet perd sa bande là où elle est déchirée, avec un bord irrégulier
    if (p <= 0) body.style.clipPath = '';
    else {
      const pts = ['0px ' + (sh + TEAR.jag[0]).toFixed(1) + 'px'];
      for (let i = 1; i * w < F; i++) pts.push((i * w).toFixed(1) + 'px ' + (sh + TEAR.jag[i]).toFixed(1) + 'px');
      pts.push(F.toFixed(1) + 'px ' + sh.toFixed(1) + 'px', F.toFixed(1) + 'px 0px', W + 'px 0px', W + 'px ' + H + 'px', '0px ' + H + 'px');
      body.style.clipPath = 'polygon(' + pts.join(',') + ')';
    }
    // Les tranches déchirées forment une chaîne qui se recourbe vers le haut depuis le front de déchirure
    let px = F, py = sh;
    const last = Math.floor(F / w) - 1;
    for (let i = TEAR.n - 1; i >= 0; i--) {
      const s = sl[i];
      if (i > last) { s.style.display = 'none'; continue; }
      const d = F - (i + 1) * w, k = d / W;
      const a = Math.min(98, (8 + 150 * Math.pow(k, 1.05)) * (.6 + .4 * p)) + fly * 30 * (1 - k);
      s.style.display = 'block';
      s.style.transform = 'translate(' + (px - (i + 1) * w).toFixed(2) + 'px,' + (py - sh).toFixed(2) + 'px) rotate(' + a.toFixed(2) + 'deg)';
      s.style.filter = 'brightness(' + (1.08 - .45 * Math.sin(a * Math.PI / 180)).toFixed(3) + ')';
      const r = a * Math.PI / 180; px -= w * Math.cos(r); py -= w * Math.sin(r);
    }
    if (fly > 0) { strip.style.transform = 'translate(' + (fly * W * .9).toFixed(1) + 'px,' + (-fly * H * .45 - fly * fly * H * .2).toFixed(1) + 'px) rotate(' + (fly * 28).toFixed(1) + 'deg)'; strip.style.opacity = (1 - fly * fly).toFixed(3); }
  }
  function setTp(v) { OP.tp = v; opPack.style.setProperty('--tp', v.toFixed(3)); renderTear(v, 0); }
  function tween(ms, ease, fn) {
    return new Promise(function (done) {
      const t0 = performance.now();
      (function step(t) { const k = Math.min(1, (t - t0) / ms); fn(ease(k)); if (k < 1) requestAnimationFrame(step); else done(); })(t0);
    });
  }
  const easeOut = function (k) { return 1 - Math.pow(1 - k, 3); }, easeInOut = function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
  function animTp(to, ms) { const from = OP.tp; return tween(ms, easeInOut, function (k) { setTp(from + (to - from) * k); }); }

  async function tearPack() {
    if (OP.phase !== 'pack' || OP.tearing) return; OP.tearing = true;
    ensureReq(); packTilt.tgt = { x: 0, y: 0, o: 0 }; smKick();
    if (OP.tp < 1) await animTp(1, 650 * (1 - OP.tp) + 150);
    let res;
    if (!OP.res) { opPack.classList.add('charge'); $('#opHint').textContent = ''; }
    try { [res] = await Promise.all([OP.req, sleep(120)]); }
    catch (e) { opPack.classList.remove('charge'); OP.tearing = false; OP.req = null; await animTp(0, 300); $('#opHint').textContent = e.message; toast(e.message, true); return; }
    const best = bestRarity(res);
    opPack.classList.remove('charge'); opPack.classList.add('torn'); $('#opHint').textContent = '';
    const p = centerOf(opPack.querySelector('.pack'), .07);
    if (best === 'goat') {
      // GOAT : rayons prismatiques, double flash, ondes de choc et grosse gerbe arc-en-ciel
      $('#opRays').classList.add('goat'); opener.classList.add('rays');
      flash('#ffd36b'); setTimeout(function () { flash('#ffffff'); }, 160);
      wave('#opWave'); wave('#opWave2', 180); shake();
      burst(p[0], p[1], FXC.goat, 170, 14);
    } else {
      burst(p[0], p[1], FXC[best], RORDER[best] >= 3 ? 80 : 36, RORDER[best] >= 3 ? 9 : 6);
      flash(RORDER[best] >= 2 ? RC[best] : 'rgba(255,255,255,.55)');
    }
    // La bande s'envole, le sachet disparaît aussitôt et les cartes sont là
    tween(500, easeOut, function (k) { renderTear(1, k); });
    OP.busy = true;
    await sleep(120);
    const packEl = opPack.querySelector('.pack'); packEl.style.animation = 'none';
    opPack.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.06)' }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
    buildReveal(res); opener.classList.remove('rays', 'goatpk');
    const show = opReveal.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
    await show.finished;
    opPack.hidden = true; OP.busy = false;
  }
  // Glisser le doigt / la souris le long du booster pour le déchirer, sinon un simple clic l'ouvre
  let tearDrag = null;
  opPack.addEventListener('pointerdown', function (e) {
    if (OP.phase !== 'pack' || OP.tearing) return;
    opPack.setPointerCapture(e.pointerId);
    tearDrag = { x0: e.clientX, moved: false, w: TEAR.W || opPack.querySelector('.pack').offsetWidth };
    ensureReq();
  });
  opPack.addEventListener('pointermove', function (e) {
    const pack = opPack.querySelector('.pack'); if (!pack || OP.phase !== 'pack' || OP.tearing) return;
    const r = pack.getBoundingClientRect();
    packTilt.tgt = { x: clamp((e.clientX - r.left) / r.width - .5, -.6, .6), y: clamp((e.clientY - r.top) / r.height - .5, -.6, .6), o: 1 }; smKick();
    if (!tearDrag) return;
    const dx = Math.abs(e.clientX - tearDrag.x0);
    if (dx > 6) { tearDrag.moved = true; opPack.classList.add('drag'); }
    if (!tearDrag.moved) return;
    const v = Math.min(1, dx / (tearDrag.w * .85));
    if (v > OP.tp) {
      setTp(v);
      if (Math.random() < .6) { spawn(r.left + r.width * v, r.top + r.height * .058, opener.classList.contains('goatpk') ? FXC.goat : ['#ffffff', getComputedStyle(opener).getPropertyValue('--rc').trim() || '#fff'], (Math.random() - .3) * 3, -Math.random() * 3, 2 + Math.random() * 2, .03, .15); fxRun(); }
    }
    if (OP.tp >= 1) { tearDrag = null; opPack.classList.remove('drag'); tearPack(); }
  });
  function tearEnd() {
    if (!tearDrag) return;
    const d = tearDrag; tearDrag = null; opPack.classList.remove('drag');
    if (!d.moved || OP.tp > .5) tearPack(); else animTp(0, 380);
  }
  opPack.addEventListener('pointerup', tearEnd);
  opPack.addEventListener('pointercancel', tearEnd);
  opPack.addEventListener('pointerleave', function () { packTilt.tgt = { x: 0, y: 0, o: 0 }; smKick(); });
  opPack.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tearPack(); } });
  window.addEventListener('resize', function () { if (OP.phase !== 'off') { fxInit(); if (OP.phase === 'pack' && !OP.tearing) buildStrip(); } });

  // ---------- Révélation une par une, la plus rare en dernier ----------
  function buildReveal(res) {
    const list = res.cartes.map(function (id) { return { c: BY_ID[id], neu: res.nouvelles.indexOf(id) >= 0 }; });
    const seen = {}; list.forEach(function (x) { if (x.neu) { if (seen[x.c.id]) x.neu = false; seen[x.c.id] = 1; } });
    list.sort(function (a, b) { return RORDER[a.c.rarity] - RORDER[b.c.rarity]; });
    OP.list = list; OP.idx = 0; OP.phase = 'reveal';
    opReveal.innerHTML = list.map(function (x, k) {
      const c = x.c;
      return '<div class="rv" data-r="' + c.rarity + '" style="--k:' + k + ';--d:' + k + '"><div class="rv-aura"></div><div class="rv-in">' +
        '<div class="rv-f cback"><img class="cback-logo" src="assets/marque/embleme.webp?v=1" alt=""></div>' +
        '<div class="rv-f rv-front"><div class="cc big ' + finish(c) + '" style="' + cardStyle(c) + '">' + cardInner(c).replace(/ loading="lazy"/g, '') + corners(c) + '<span class="cc-holo"></span><span class="cc-glare"></span></div></div>' +
        '</div>' + (x.neu ? '<span class="rv-new">NOUVELLE</span>' : '') + '</div>';
    }).join('');
    $$('.rv', opReveal).forEach(function (el, k) {
      if (RORDER[list[k].c.rarity] >= 3) { const pn = el.querySelector('.cc-panel'); if (pn) pn.insertAdjacentHTML('beforeend', '<span class="cc-glint"></span>'); }
    });
    opReveal.hidden = false; markCur();
    $('#opCount').innerHTML = list.map(function () { return '<i></i>'; }).join(''); $('#opCount').hidden = false;
    $('#opHint').textContent = 'Touche la carte pour la retourner';
    opButtons(['skip']);
  }
  function markCur() {
    let cur = null;
    $$('.rv', opReveal).forEach(function (el, k) {
      el.style.setProperty('--d', Math.max(0, k - OP.idx)); el.classList.toggle('cur', k === OP.idx);
      const tease = k === OP.idx && RORDER[el.dataset.r] >= 2 && !el.classList.contains('face');
      el.classList.toggle('teased', tease); if (tease) cur = el;
    });
    OP.crackle = cur ? FXC[cur.dataset.r] : null; if (OP.crackle) fxRun();
    cardTilt.cur = { x: 0, y: 0, o: 0 }; cardTilt.tgt = { x: 0, y: 0, o: 0 };
  }
  const NAMES = { epic: 'Épique', legend: 'Légendaire', secret: 'Secrète', goat: 'GOAT' };
  function showBanner(r, sub) { const b = $('#opBanner'); b.innerHTML = esc(NAMES[r]) + (sub ? '<small>' + esc(sub) + '</small>' : ''); b.className = 'op-banner' + (r === 'goat' ? ' goat' : ''); void b.offsetWidth; b.classList.add('show'); }
  async function revealCur() {
    const el = $$('.rv', opReveal)[OP.idx]; if (!el || OP.busy) return;
    OP.busy = true; OP.hurry = false; OP.seq = true;
    const r = el.dataset.r, lvl = RORDER[r], col = RC[r], inner = el.querySelector('.rv-in'), c = OP.list[OP.idx].c;
    setRc(col); $('#opRays').classList.toggle('goat', r === 'goat');
    OP.crackle = null;
    if (r === 'goat') {
      // GOAT : battements dans le noir, indices sur des photos de sa carrière, puis la carte se charge
      opener.classList.add('dark'); $('#opHint').textContent = ''; $('#opChips').innerHTML = '';
      el.classList.add('beat');
      for (let i = 0; i < 3; i++) { await sleepH(460); flash('rgba(255,217,138,.28)'); SFX.heart(); }
      el.classList.remove('beat');
      opReveal.classList.add('hush');
      await dossier(c);
      // Ralenti : la carte se charge, le son monte, puis tout explose
      el.classList.add('lift', 'tense', 'charging'); SFX.riser(1.4);
      implode(FXC.goat, 140, 1250);
      await sleepH(1350);
      SFX.stop(); SFX.boom();
      opener.classList.remove('cinema');
      $('#opDossier').classList.add('boom');
      opReveal.classList.remove('hush');
      setTimeout(function () { const d = $('#opDossier'); d.className = 'op-dossier'; d.innerHTML = ''; }, 900);
      el.classList.remove('tense', 'charging', 'teased');
    } else if (lvl >= 3) {
      // Walkout : écran noir, indices un par un, puis la carte se charge d'énergie
      opener.classList.add('dark');
      $('#opHint').textContent = ''; $('#opChips').innerHTML = '';
      opReveal.classList.add('hush'); await sleepH(420);
      await clue(c.game, 'Jeu', 1000);
      if (c.year) await clue(c.year, r === 'legend' ? 'Année' : 'Époque', 950);
      if (r !== 'legend' && c.type) await clue(c.type, 'Catégorie', 900);
      if (r === 'secret') await clue('Carte secrète', 'Rareté', 1000);
      opReveal.classList.remove('hush'); await sleepH(380);
      el.classList.add('lift', 'tense', 'charging');
      implode(FXC[r], 90, 950);
      await sleepH(980);
      el.classList.remove('tense', 'charging', 'teased');
    } else if (lvl === 2) {
      el.classList.add('tense', 'charging'); implode(FXC.epic, 45, 520); await sleepH(540); el.classList.remove('tense', 'charging', 'teased');
    }
    // Retournement avec élan
    const dur = lvl >= 3 ? 900 : lvl === 2 ? 720 : 620;
    el.classList.add('face');
    inner.animate([
      { transform: 'rotateY(0deg) translateZ(0) scale(1)' },
      { transform: 'rotateY(100deg) translateZ(70px) scale(1.12)', offset: .42 },
      { transform: 'rotateY(198deg) translateZ(20px) scale(1.05)', offset: .72 },
      { transform: 'rotateY(180deg) translateZ(0) scale(1)' }
    ], { duration: dur, easing: 'cubic-bezier(.3,.6,.25,1)' });
    await sleep(dur * .4);
    const p = centerOf(opReveal);
    if (lvl >= 3) {
      opener.classList.remove('dark'); $('#opChips').classList.add('fade'); flash('#ffffff'); setTimeout(function () { flash(col); }, 140);
      wave('#opWave'); wave('#opWave2', 160); shake();
      burst(p[0], p[1], FXC[r], r === 'goat' ? 240 : 140, r === 'goat' ? 19 : 15);
      opener.classList.add('rays'); OP.emit = FXC[r]; el.classList.add('big-r'); el.classList.remove('lift'); showBanner(r, r === 'goat' ? c.name : null);
      if (r === 'goat') {
        setTimeout(function () { flash('#ffd36b'); wave('#opWave'); shake(); burst(p[0], p[1], FXC.goat, 160, 22); }, 420);
        setTimeout(function () { flash('#ffffff'); wave('#opWave2'); shake(); burst(p[0], p[1], ['#f2c25b', '#fff1c4', '#ffffff'], 140, 26); OP.rain = true; fxRun(); }, 850);
      }
    } else if (lvl === 2) {
      flash('rgba(180,107,255,.75)'); wave('#opWave'); burst(p[0], p[1], FXC.epic, 70, 11); el.classList.add('big-r'); showBanner('epic');
    } else burst(p[0], p[1], FXC[r], 18, 6);
    if (lvl >= 2) { OP.sway = true; OP.lastMove = 0; requestAnimationFrame(swayLoop); }
    const dot = $$('#opCount i')[OP.idx]; if (dot) { dot.style.setProperty('--c', col); dot.classList.add('done'); }
    $('#opHint').textContent = OP.idx === OP.list.length - 1 ? 'Touche pour voir ton booster' : 'Glisse la carte ou touche pour la suivante';
    await sleep(dur * .6);
    OP.busy = false; OP.seq = false;
  }
  $('#opSnd').addEventListener('click', function (e) { e.stopPropagation(); AU.on = !AU.on; try { localStorage.setItem('clutch-son', AU.on ? '1' : '0'); } catch (er) {} if (!AU.on) SFX.stop(); sndBtn(); });
  sndBtn(); $('#opSnd').hidden = true;
  // Un toucher pendant la séquence fait défiler les indices plus vite
  opener.addEventListener('pointerdown', function () { if (OP.seq) OP.hurry = true; });
  // La carte part dans la direction du lancer, avec la vitesse du geste
  async function throwCard(dir, from, vel) {
    const el = $$('.rv', opReveal)[OP.idx]; if (!el || OP.busy) return;
    OP.busy = true; OP.emit = null; OP.sway = false; OP.crackle = null; OP.rain = false; hideBanner(); opener.classList.remove('rays', 'dark'); $('#opChips').classList.add('fade');
    const d = dir || (OP.idx % 2 ? 1 : -1), f = from || { x: 0, y: 0, r: 0 };
    const tx = d * (window.innerWidth * .6 + 300), ty = f.y - 80 - Math.abs(vel || 0) * 40;
    el.classList.add('dragging');
    const anim = el.animate([
      { transform: 'translate(' + f.x + 'px,' + f.y + 'px) rotate(' + f.r + 'deg)', opacity: 1 },
      { transform: 'translate(' + tx + 'px,' + ty + 'px) rotate(' + (d * 34) + 'deg)', opacity: 0 }
    ], { duration: 520, easing: 'cubic-bezier(.2,.7,.35,1)', fill: 'forwards' });
    OP.idx++; markCur();
    await sleep(220); OP.busy = false;
    anim.onfinish = function () { el.classList.add('out'); };
    if (OP.idx >= OP.list.length) { await sleep(250); showSummary(); }
  }
  // Glisser la carte révélée : elle suit le doigt, puis part si le geste est assez franc, sinon revient
  let rvDrag = null;
  opReveal.addEventListener('pointerdown', function (e) {
    if (OP.phase !== 'reveal' || OP.busy) return;
    const el = $$('.rv', opReveal)[OP.idx]; if (!el) return;
    opReveal.setPointerCapture(e.pointerId);
    rvDrag = { el: el, x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, lt: performance.now(), v: 0, moved: false };
  });
  opReveal.addEventListener('pointermove', function (e) {
    const el = $$('.rv', opReveal)[OP.idx];
    if (el && el.classList.contains('face') && !OP.busy) {
      OP.lastMove = performance.now();
      const r = opReveal.getBoundingClientRect();
      cardTilt.tgt = { x: clamp((e.clientX - r.left) / r.width - .5, -.5, .5), y: clamp((e.clientY - r.top) / r.height - .5, -.5, .5), o: 1 }; smKick();
    }
    if (!rvDrag || !rvDrag.el.classList.contains('face')) return;
    const dx = e.clientX - rvDrag.x, dy = e.clientY - rvDrag.y, now = performance.now();
    rvDrag.v = (e.clientX - rvDrag.lx) / Math.max(1, now - rvDrag.lt); rvDrag.lx = e.clientX; rvDrag.lt = now;
    if (!rvDrag.moved && Math.hypot(dx, dy) > 8) { rvDrag.moved = true; rvDrag.el.classList.add('dragging'); }
    if (rvDrag.moved) rvDrag.el.style.transform = 'translate(' + dx + 'px,' + (dy * .35) + 'px) rotate(' + (dx * .06) + 'deg)';
  });
  function rvEnd(e) {
    if (!rvDrag) return; const g = rvDrag; rvDrag = null;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.moved) { advance(); return; }
    if (Math.abs(dx) > 90 || Math.abs(g.v) > .55) { throwCard(dx > 0 ? 1 : -1, { x: dx, y: dy * .35, r: dx * .06 }, g.v); return; }
    // Retour élastique
    const el = g.el; el.style.transform = '';
    el.animate([{ transform: 'translate(' + dx + 'px,' + (dy * .35) + 'px) rotate(' + (dx * .06) + 'deg)' }, { transform: getComputedStyle(el).transform }], { duration: 450, easing: 'cubic-bezier(.3,1.6,.5,1)' }).onfinish = function () { el.classList.remove('dragging'); };
  }
  opReveal.addEventListener('pointerup', rvEnd);
  opReveal.addEventListener('pointercancel', rvEnd);
  opReveal.addEventListener('pointerleave', function () { cardTilt.tgt = { x: 0, y: 0, o: 0 }; smKick(); });
  function advance(dir) {
    if (OP.phase !== 'reveal' || OP.busy) return;
    const el = $$('.rv', opReveal)[OP.idx]; if (!el) return;
    if (el.classList.contains('face')) throwCard(dir); else revealCur();
  }
  document.addEventListener('keydown', function (e) {
    if (opener.hidden || OP.phase !== 'reveal') return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); advance(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); advance(-1); }
  });

  // ---------- Récapitulatif ----------
  function showSummary() {
    const res = OP.res; if (!res || OP.phase === 'sum') return;
    OP.phase = 'sum'; OP.emit = null; OP.busy = false; OP.crackle = null; OP.sway = false; OP.rain = false; $('#opChips').innerHTML = '';
    opener.classList.remove('rays', 'dark'); hideBanner();
    opReveal.hidden = true; $('#opCount').hidden = true;
    $('#opCards').innerHTML = OP.list.map(function (x, k) {
      const c = x.c;
      return '<button class="op-card" type="button" data-card="' + c.num + '" data-r="' + c.rarity + '" style="--i:' + k + '" aria-label="Voir ' + esc(c.name) + '">' +
        '<div class="cc ' + finish(c) + '" style="' + cardStyle(c) + '">' + cardInner(c) + corners(c) + '</div>' + (x.neu ? '<span class="newtag">NOUVELLE</span>' : '') + '</button>';
    }).join('');
    const nb = res.nouvelles.length;
    $('#opSum').innerHTML = '<span>Score du booster <b>' + fmt(res.score) + '</b></span><span class="gain"><i class="coin"></i><b>+' + fmt(res.score) + '</b> pièces</span><span>' + (nb ? '<b>' + nb + '</b> nouvelle' + (nb > 1 ? 's' : '') + ' carte' + (nb > 1 ? 's' : '') : 'Aucune nouvelle carte') + '</span>';
    $('#opSumWrap').hidden = false;
    $('#opHint').textContent = 'Touche une carte pour la voir en grand';
    opButtons(['next', 'close']);
    bump('#coinChip');
  }

  // =====================================================================
  // Roue du jour
  // =====================================================================
  const WHEEL = [1, 0, 2, 1, 3, 1, 4, 2];       // 8 cases affichées (valeurs = boosters)
  const WCOL = ['#4b2a8c', '#241a45', '#6a3fc4', '#4b2a8c', '#b46bff', '#3a2a6e', '#f2c25b', '#6a3fc4'];
  let wheelRot = 0;
  function buildWheel() {
    const n = WHEEL.length, step = 360 / n;
    $('#wheel').style.background = 'conic-gradient(' + WHEEL.map(function (v, i) { return WCOL[i] + ' ' + (i * step) + 'deg ' + ((i + 1) * step) + 'deg'; }).join(',') + ')';
    $('#wheel').innerHTML = WHEEL.map(function (v, i) {
      const a = ((i + .5) * step - 90) * Math.PI / 180;
      return '<span style="left:' + (50 + 36 * Math.cos(a)).toFixed(2) + '%;top:' + (50 + 36 * Math.sin(a)).toFixed(2) + '%;transform:translate(-50%,-50%) rotate(' + ((i + .5) * step) + 'deg)">' + v + '</span>';
    }).join('');
  }
  function openWheel() {
    if (!USER) { openAuth('signup'); return; }
    $('#wheelRes').innerHTML = 'Lance la roue pour gagner de 0 à 4 boosters.'; $('#wheelSpin').disabled = false;
    openModal('#wheelModal');
  }
  async function spinWheel() {
    const b = $('#wheelSpin'); if (b.disabled) return; b.disabled = true;
    try {
      const r = await rpc('tourner_roue');
      const cand = WHEEL.map(function (v, i) { return v === r.gagne ? i : -1; }).filter(function (i) { return i >= 0; });
      const idx = cand[Math.floor(Math.random() * cand.length)], step = 360 / WHEEL.length;
      const target = 360 - (idx + .5) * step + (Math.random() - .5) * step * .6;
      wheelRot = wheelRot - (wheelRot % 360) + 360 * 6 + target;
      $('#wheel').style.transform = 'rotate(' + wheelRot + 'deg)';
      await sleep(4700);
      $('#wheelRes').innerHTML = r.gagne ? 'Tu gagnes <b>' + r.gagne + ' booster' + (r.gagne > 1 ? 's' : '') + '</b> !' : 'Pas de chance cette fois. Reviens demain !';
      if (r.gagne) bump('#packChip');
      refresh();
    } catch (e) { $('#wheelRes').textContent = e.message; }
  }

  // =====================================================================
  // Actions
  // =====================================================================
  document.addEventListener('click', async function (e) {
    const t = e.target.closest('button, a');
    if (!t) return;
    const a = t.dataset.action;
    if (a === 'login') { openAuth('login'); return; }
    if (a === 'signup') { openAuth('signup'); return; }
    if (a === 'logout') { logout(); return; }
    if (a === 'forgot') { forgot(); return; }
    if (a === 'open') { startOpen(); return; }
    if (a === 'wheel') { openWheel(); return; }
    if (t.dataset.authTab) { setAuthTab(t.dataset.authTab); return; }
    if (t.dataset.oauth) { oauth(t.dataset.oauth); return; }
    if (t.dataset.closeModal !== undefined) { closeModal(t.closest('.modal')); return; }
    if (t.id === 'wheelSpin') { spinWheel(); return; }
    if (t.dataset.op === 'skip') { showSummary(); return; }
    if (t.dataset.rig !== undefined) {
      try {
        await rpc('test_truquer', { r: t.dataset.rig || null });
        $$('#rigSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b === t ? 'true' : 'false'); });
        toast(t.dataset.rig ? 'Ton prochain booster finira par ' + (t.dataset.rig === 'goat' ? 'une GOAT' : 'une carte ' + t.textContent.toLowerCase()) + '.' : 'Prochain booster normal.');
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (t.dataset.testCartes !== undefined) {
      t.disabled = true;
      try { const n = await rpc('test_toutes_cartes'); toast(n ? n + ' cartes ajoutées : ta collection est complète.' : 'Tu as déjà toutes les cartes.'); await refresh(); } catch (err) { toast(err.message, true); }
      t.disabled = false; return;
    }
    if (t.dataset.testBoosters) {
      t.disabled = true;
      try { await rpc('test_boosters', { n: +t.dataset.testBoosters }); toast('+' + t.dataset.testBoosters + ' booster' + (+t.dataset.testBoosters > 1 ? 's' : '') + ' ajouté' + (+t.dataset.testBoosters > 1 ? 's' : '') + '.'); bump('#packChip'); await refresh(); } catch (err) { toast(err.message, true); }
      t.disabled = false; return;
    }
    if (t.dataset.op === 'next') { openerShow(); return; }
    if (t.dataset.op === 'close') { openerHide(); return; }
    if (t.dataset.setLink) { F.set = t.dataset.setLink; F.rarity = t.dataset.rarLink || 'all'; renderCollection(); }
    if (a === 'claim-free') {
      t.disabled = true;
      try { await rpc('recuperer_gratuit'); toast('Booster gratuit récupéré.'); bump('#packChip'); await refresh(); } catch (err) { toast(err.message, true); }
      t.disabled = false; return;
    }
    if (t.dataset.buy) {
      t.disabled = true;
      try { await rpc('acheter_boosters', { quantite: +t.dataset.buy }); toast(+t.dataset.buy === 1 ? 'Booster ajouté.' : '5 boosters ajoutés.'); bump('#coinChip'); bump('#packChip'); await refresh(); } catch (err) { toast(err.message, true); }
      return;
    }
    if (t.dataset.quest) {
      t.disabled = true;
      try { const r = await rpc('recuperer_quete', { q: t.dataset.quest }); toast('Quête récupérée' + (r.pieces ? ' : +' + r.pieces + ' pièces' : '') + (r.boosters ? ' : +' + r.boosters + ' booster' + (r.boosters > 1 ? 's' : '') : '') + '.'); await refresh(); } catch (err) { toast(err.message, true); }
      return;
    }
    if (t.dataset.reward) {
      t.disabled = true;
      try { const r = await rpc('recuperer_recompense', { r: t.dataset.reward }); toast('Récompense : ' + (r.pieces ? '+' + fmt(r.pieces) + ' pièces ' : '') + (r.boosters ? '+' + r.boosters + ' boosters' : '')); await refresh(); } catch (err) { toast(err.message, true); }
      return;
    }
    if (t.dataset.fset) { F.set = t.dataset.fset; renderCollection(); }
    if (t.dataset.frar) { F.rarity = t.dataset.frar; renderCollection(); }
    if (t.dataset.board) { board = t.dataset.board; boardRows = null; renderBoard(); loadBoard(); }
    if (t.dataset.card) { openCard(t.dataset.card); return; }
    if (t.dataset.closeCard !== undefined) { closeCard(); return; }
  });
  $('#heroPack').addEventListener('click', function () { if (USER && S && S.boosters > 0) { startOpen(); return; } const p = this; p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake'); });
  $('#heroPack').addEventListener('animationend', function (e) { if (e.animationName === 'shake') this.classList.remove('shake'); });
  $('#demoBar').addEventListener('click', function () { this.hidden = true; });
  $('#ownedOnly').addEventListener('change', function () { F.ownedOnly = this.checked; renderCollection(); });
  $('#heroPack').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.click(); } });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if ($('#cardModal').classList.contains('open')) { closeCard(); return; }
    if ($('#mkModal').classList.contains('open')) { closeMk(); return; }
    if ($('#pfModal').classList.contains('open')) { closePf(); return; }
    if ($('#exModal').classList.contains('open')) { closeModal($('#exModal')); return; }
    if ($('#dkModal').classList.contains('open')) { closeModal($('#dkModal')); return; }
    const m = $('#authModal.open, #wheelModal.open'); if (m) closeModal(m);
  });

  // =====================================================================
  // Marché : annonces entre joueurs, cours de chaque carte
  // =====================================================================
  const MK = { tab: 'marche', rows: [], mine: [], rar: 'all', q: '', sort: 'pop', cur: null };
  const MK_BASE = { common: 20, uncommon: 40, epic: 150, legend: 600, secret: 1500, goat: 20000 };
  function mkVar(r) { return r && r.dernier && r.ref_24h ? (r.dernier - r.ref_24h) / r.ref_24h * 100 : null; }
  function mkChip(v) {
    if (v === null || !isFinite(v)) return '<span class="mk-var flat">—</span>';
    const k = v > .05 ? 'up' : v < -.05 ? 'down' : 'flat';
    return '<span class="mk-var ' + k + '">' + (v > .05 ? '▲ +' : v < -.05 ? '▼ ' : '') + v.toFixed(1).replace('.', ',') + ' %</span>';
  }
  function mkSpark(pts) {
    if (!pts || pts.length < 2) return '<svg class="mk-spark" viewBox="0 0 100 30"><line x1="0" y1="15" x2="100" y2="15" stroke="var(--line-2)" stroke-dasharray="3 3"/></svg>';
    const mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), d = mx - mn || 1;
    const xy = pts.map(function (p, i) { return (i / (pts.length - 1) * 100).toFixed(1) + ',' + (27 - (p - mn) / d * 24).toFixed(1); }).join(' ');
    const col = pts[pts.length - 1] >= pts[0] ? 'var(--ok)' : 'var(--bad)';
    return '<svg class="mk-spark" viewBox="0 0 100 30" preserveAspectRatio="none"><polyline points="' + xy + '" fill="none" stroke="' + col + '" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
  }
  function mkRow(id) { return MK.rows.find(function (r) { return String(r.carte) === String(id); }) || null; }
  async function loadMarket() {
    try { MK.rows = (await rpc('marche')) || []; } catch (e) { MK.rows = []; }
    if (USER) { try { MK.mine = (await rpc('mes_annonces')) || []; } catch (e) { MK.mine = []; } } else MK.mine = [];
    renderMarket();
  }
  function renderMarket() {
    $$('#mkTabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mkTab === MK.tab ? 'true' : 'false'); });
    if (!$('#mkRarity').firstChild) $('#mkRarity').innerHTML = '<button type="button" data-mk-rar="all" aria-pressed="true">Toutes</button>' + RAR.map(function (r) { return '<button type="button" data-mk-rar="' + r.id + '" aria-pressed="false">' + r.name + '</button>'; }).join('');
    $$('#mkRarity button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mkRar === MK.rar ? 'true' : 'false'); });
    // Bande des cours qui défile, comme en bourse
    const moves = MK.rows.filter(function (r) { return r.dernier; }).slice(0, 40);
    $('#mkTicker').hidden = !moves.length;
    $('#mkTape').innerHTML = moves.map(function (r) { const c = BY_ID[r.carte], v = mkVar(r); if (!c) return ''; return '<span><b>' + esc(c.name.split(' — ')[0]) + '</b>' + fmt(r.dernier) + ' <span class="' + (v > 0 ? 'up' : v < 0 ? 'down' : '') + '">' + (v === null ? '' : (v > 0 ? '▲' : v < 0 ? '▼' : '') + Math.abs(v).toFixed(1).replace('.', ',') + '%') + '</span></span>'; }).join('');
    const ech = MK.tab === 'echanges';
    $('#mkFilters').hidden = ech;
    let items = [];
    if (MK.tab === 'marche') items = MK.rows.map(function (r) { return { c: BY_ID[r.carte], r: r }; });
    else if (MK.tab === 'vendre' && S) items = Object.keys(S.collection || {}).map(function (id) { return { c: BY_ID[id], r: mkRow(id), n: S.collection[id] }; });
    else if (MK.tab === 'mes') items = MK.mine.map(function (a) { return { c: BY_ID[a.carte], r: mkRow(a.carte), a: a }; });
    items = items.filter(function (x) { return x.c && (MK.rar === 'all' || x.c.rarity === MK.rar) && (!MK.q || x.c.name.toLowerCase().indexOf(MK.q) >= 0 || (x.c.game || '').toLowerCase().indexOf(MK.q) >= 0); });
    const price = function (x) { return x.a ? x.a.prix : x.r ? (x.r.prix_min || x.r.dernier || 0) : 0; };
    const sorts = {
      pop: function (a, b) { return ((b.r && b.r.ventes_7j) || 0) - ((a.r && a.r.ventes_7j) || 0) || ((b.r && b.r.annonces) || 0) - ((a.r && a.r.annonces) || 0); },
      hausse: function (a, b) { return (mkVar(b.r) || -1e9) - (mkVar(a.r) || -1e9); },
      baisse: function (a, b) { return (mkVar(a.r) || 1e9) - (mkVar(b.r) || 1e9); },
      cher: function (a, b) { return price(b) - price(a); }, pascher: function (a, b) { return (price(a) || 1e12) - (price(b) || 1e12); },
      rare: function (a, b) { return RORDER[b.c.rarity] - RORDER[a.c.rarity]; }
    };
    items.sort(sorts[MK.sort] || sorts.pop);
    $('#mkGrid').hidden = ech;
    $('#mkGrid').innerHTML = items.map(function (x) {
      const c = x.c, r = x.r, rr = RAR.find(function (q) { return q.id === c.rarity; });
      let lab, val;
      if (x.a) { lab = 'Ton prix'; val = x.a.prix; }
      else if (r && r.prix_min) { lab = 'Dès'; val = r.prix_min; }
      else if (r && r.dernier) { lab = 'Dernière vente'; val = r.dernier; }
      else { lab = 'Pas encore de cours'; val = null; }
      return '<button class="mk-tile" type="button" data-mk="' + c.id + '">' + '<div class="cc mini ' + finish(c) + '" style="' + cardStyle(c) + '">' + cardInner(c) + corners(c) + '</div>' +
        '<div style="min-width:0"><div class="mk-name">' + esc(c.name) + '</div><div class="mk-rar" style="color:' + rr.color + '">' + rr.name + (x.n ? ' · ×' + x.n : '') + '</div>' +
        '<div class="mk-row"><div class="mk-price"><div><small>' + lab + '</small>' + (val ? '<i class="coin"></i> ' + fmt(val) : '—') + '</div></div>' + mkChip(mkVar(r)) + '</div>' +
        mkSpark(r && r.spark) + '<div class="mk-meta"><span>' + ((r && r.annonces) || 0) + ' en vente</span><span>' + ((r && r.ventes_7j) || 0) + ' ventes / 7 j</span></div></div></button>';
    }).join('');
    const empty = !ech && !items.length;
    $('#mkEmpty').hidden = !empty && !ech;
    if (ech) { $('#mkEmptyT').textContent = 'Échanges entre amis : bientôt'; $('#mkEmptyS').textContent = 'Tu pourras proposer une carte contre une carte à tes amis.'; }
    else if (MK.tab === 'vendre' && !S) { $('#mkEmptyT').textContent = 'Connecte-toi pour vendre'; $('#mkEmptyS').textContent = ''; }
    else if (MK.tab === 'vendre') { $('#mkEmptyT').textContent = 'Aucune carte à vendre'; $('#mkEmptyS').textContent = 'Ouvre des boosters pour remplir ta collection.'; }
    else if (MK.tab === 'mes') { $('#mkEmptyT').textContent = USER ? 'Aucune annonce en cours' : 'Connecte-toi pour voir tes annonces'; $('#mkEmptyS').textContent = USER ? 'Va dans « Vendre » pour mettre une carte en vente.' : ''; }
    else { $('#mkEmptyT').textContent = 'Le marché est vide pour l\'instant'; $('#mkEmptyS').textContent = 'Sois le premier à mettre une carte en vente.'; }
  }
  // Courbe du cours sur 30 jours
  function mkChart(cours) {
    const W = 600, H = 190, P = 14;
    if (!cours || !cours.length) return '<svg class="mk-chart" viewBox="0 0 ' + W + ' ' + H + '"><text x="' + W / 2 + '" y="' + H / 2 + '" text-anchor="middle" fill="var(--muted)" font-family="JetBrains Mono, monospace" font-size="14">Pas encore de vente</text></svg>';
    const pts = cours.length === 1 ? [cours[0], [cours[0][0] + 1, cours[0][1]]] : cours;
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0], ps = pts.map(function (p) { return p[1]; }), mn = Math.min.apply(null, ps), mx = Math.max.apply(null, ps), d = mx - mn || 1;
    const X = function (t) { return P + (t - t0) / ((t1 - t0) || 1) * (W - 2 * P); }, Y = function (p) { return H - 28 - (p - mn) / d * (H - 56); };
    const line = pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' ');
    const up = ps[ps.length - 1] >= ps[0], col = up ? '#5fd39a' : '#ff5a68';
    const last = pts[pts.length - 1], dt = function (t) { return new Date(t * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
    return '<svg class="mk-chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><defs><linearGradient id="mkg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".35"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      [0, 1, 2, 3].map(function (i) { const y = 28 + i * (H - 56) / 3; return '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + y + '" y2="' + y + '" stroke="rgba(255,255,255,.05)"/>'; }).join('') +
      '<polygon points="' + X(t0).toFixed(1) + ',' + (H - 28) + ' ' + line + ' ' + X(t1).toFixed(1) + ',' + (H - 28) + '" fill="url(#mkg)"/>' +
      '<polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
      '<circle cx="' + X(last[0]).toFixed(1) + '" cy="' + Y(last[1]).toFixed(1) + '" r="5" fill="' + col + '" stroke="#0b0a0e" stroke-width="2"/>' +
      '<text x="' + (W - P) + '" y="18" text-anchor="end" fill="var(--muted)" font-family="JetBrains Mono, monospace" font-size="12">max ' + fmt(mx) + '</text>' +
      '<text x="' + (W - P) + '" y="' + (H - 34) + '" text-anchor="end" fill="var(--muted)" font-family="JetBrains Mono, monospace" font-size="12">min ' + fmt(mn) + '</text>' +
      '<text x="' + P + '" y="' + (H - 8) + '" fill="var(--dim)" font-family="JetBrains Mono, monospace" font-size="12">' + dt(t0) + '</text>' +
      '<text x="' + (W - P) + '" y="' + (H - 8) + '" text-anchor="end" fill="var(--dim)" font-family="JetBrains Mono, monospace" font-size="12">' + dt(t1) + '</text></svg>';
  }
  async function openMk(id) {
    const c = BY_ID[id]; if (!c) return; MK.cur = c.id;
    const el = $('#mkCard'); el.className = 'cc big ' + finish(c); el.style.cssText = cardStyle(c);
    el.innerHTML = cardInner(c) + corners(c) + '<span class="cc-holo"></span><span class="cc-glare"></span>';
    $('#mkInfo').innerHTML = '<p class="muted">Chargement du cours…</p>';
    openModal('#mkModal');
    let f; try { f = await rpc('fiche_marche', { p_carte: c.id }); } catch (e) { $('#mkInfo').innerHTML = '<p class="form-msg err">' + esc(e.message) + '</p>'; return; }
    if (MK.cur !== c.id) return;
    const r = mkRow(c.id), rr = RAR.find(function (q) { return q.id === c.rarity; }), own = S && S.collection ? (S.collection[c.id] || 0) : 0;
    const cur = (r && r.dernier) || (f.annonces[0] && f.annonces[0].prix) || null;
    const sugg = (r && r.dernier) || (f.annonces[0] && f.annonces[0].prix) || MK_BASE[c.rarity];
    $('#mkInfo').innerHTML =
      '<div><div class="mk-rar" style="color:' + rr.color + '">' + rr.name + ' · ' + esc(c.game || '') + '</div><h2>' + esc(c.name) + '</h2></div>' +
      '<div class="mk-big"><span class="num">' + (cur ? fmt(cur) : '—') + '</span><span class="muted">pièces</span>' + mkChip(mkVar(r)) + '<span class="muted" style="font-size:13px">sur 24 h</span></div>' +
      mkChart(f.cours) +
      '<div class="mk-stats"><div><b>' + (f.plus_bas ? fmt(f.plus_bas) : '—') + '</b><span>Plus bas</span></div><div><b>' + (f.plus_haut ? fmt(f.plus_haut) : '—') + '</b><span>Plus haut</span></div><div><b>' + fmt(f.volume || 0) + '</b><span>Ventes</span></div></div>' +
      '<div><div class="panel-head" style="margin-bottom:8px"><h2 style="font-size:17px">En vente (' + f.annonces.length + ')</h2></div><div class="mk-list">' +
      (f.annonces.length ? f.annonces.map(function (a) {
        return '<div class="mk-offer"><span class="num"><i class="coin"></i>' + fmt(a.prix) + '</span><span class="who">' + (a.moi ? 'Ton annonce' : 'par <a class="seller" href="#joueur/' + encodeURIComponent(a.vendeur) + '">' + esc(a.vendeur) + '</a>') + '</span>' +
          (a.moi ? '<button class="btn btn-dark btn-sm" type="button" data-mk-del="' + a.id + '">Retirer</button>' : USER ? '<button class="btn btn-gold btn-sm" type="button" data-mk-buy="' + a.id + '" data-prix="' + a.prix + '"' + (S && S.pieces < a.prix ? ' disabled title="Pas assez de pièces"' : '') + '>Acheter</button>' : '') + '</div>';
      }).join('') : '<p class="muted" style="margin:0">Personne ne vend cette carte pour l\'instant.</p>') + '</div></div>' +
      (!USER ? '<p class="mk-hint"><button class="linkish" type="button" data-action="login">Connecte-toi</button> pour acheter ou vendre.</p>' :
        own ? '<form class="mk-sell" id="mkSellForm"><div class="mk-hint">Tu en as <b>×' + own + '</b>. Mets-en une en vente :</div><div class="row"><input class="input" id="mkPrice" type="number" min="10" max="1000000" step="1" value="' + sugg + '" inputmode="numeric"><button class="btn btn-gold" type="submit">Mettre en vente</button></div><div class="mk-hint" id="mkNet"></div></form>' :
        '<p class="mk-hint">Tu n\'as pas cette carte.</p>');
    const net = function () { const p = +($('#mkPrice') || {}).value || 0, t = Math.ceil(p * f.taxe / 100); $('#mkNet').innerHTML = 'Tu toucheras <b>' + fmt(Math.max(0, p - t)) + '</b> pièces après la taxe de ' + f.taxe + ' %. La carte quitte ta collection tant qu\'elle est en vente.'; };
    if ($('#mkPrice')) { net(); $('#mkPrice').addEventListener('input', net); }
  }
  function closeMk() { MK.cur = null; closeModal($('#mkModal')); }
  async function mkAction(fn, args, msg) {
    try { await rpc(fn, args); toast(msg); await refresh(); await loadMarket(); if (MK.cur) openMk(MK.cur); }
    catch (e) { toast(e.message, true); }
  }
  $('#mkTabs').addEventListener('click', function (e) { const b = e.target.closest('[data-mk-tab]'); if (!b) return; MK.tab = b.dataset.mkTab; renderMarket(); });
  $('#mkRarity').addEventListener('click', function (e) { const b = e.target.closest('[data-mk-rar]'); if (!b) return; MK.rar = b.dataset.mkRar; renderMarket(); });
  $('#mkSearch').addEventListener('input', function () { MK.q = this.value.trim().toLowerCase(); renderMarket(); });
  $('#mkSort').addEventListener('change', function () { MK.sort = this.value; renderMarket(); });
  $('#mkGrid').addEventListener('click', function (e) { const t = e.target.closest('[data-mk]'); if (t) openMk(t.dataset.mk); });
  $('#mkModal').addEventListener('click', function (e) {
    if (e.target.closest('[data-mk-close]')) { closeMk(); return; }
    const buy = e.target.closest('[data-mk-buy]'); if (buy) { buy.disabled = true; mkAction('acheter_annonce', { p_id: +buy.dataset.mkBuy }, 'Carte achetée pour ' + fmt(+buy.dataset.prix) + ' pièces !'); return; }
    const del = e.target.closest('[data-mk-del]'); if (del) { del.disabled = true; mkAction('retirer_annonce', { p_id: +del.dataset.mkDel }, 'Annonce retirée : la carte est revenue dans ta collection.'); }
  });
  $('#mkModal').addEventListener('submit', function (e) {
    if (e.target.id !== 'mkSellForm') return; e.preventDefault();
    const p = Math.round(+$('#mkPrice').value);
    mkAction('mettre_en_vente', { p_carte: MK.cur, p_prix: p }, 'Carte mise en vente pour ' + fmt(p) + ' pièces.');
  });

  // =====================================================================
  // Démarrage
  // =====================================================================
  buildWheel();
  setInterval(renderBinds, 1000);
  renderAll(); route();
  (async function init() {
    if (!ONLINE) { const u = DEMO.user(); if (u) await setUser(u); return; }
    sb.auth.onAuthStateChange(function (ev, session) {
      if (ev === 'PASSWORD_RECOVERY') { openModal('#pwdModal'); }
      const u = session ? session.user : null;
      if ((u ? u.email : null) !== (USER ? USER.email : null)) setTimeout(function () { setUser(u); }, 0);
    });
    const r = await sb.auth.getSession();
    // Erreur renvoyée dans l'adresse après une connexion Google/Discord refusée
    const q = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));
    if (q.get('error_description')) { toast(q.get('error_description').replace(/\+/g, ' '), true); history.replaceState(null, '', SITE); }
    if (r.data.session) await setUser(r.data.session.user);
  })();
})();
