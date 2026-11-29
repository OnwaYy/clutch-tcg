// Fonction serveur « pvp » : arbitre les matchs classés.
// Le navigateur envoie seulement ses coups ; le serveur garde l'état complet (mains, decks, hasard),
// joue l'adversaire et calcule le résultat.
// Les règles viennent du site publié, donc identiques au jeu :
// - le moteur (pvp-engine.js) est du code : son empreinte SHA-256 est vérifiée. Après un changement du moteur,
//   publier le site puis redéployer cette fonction avec la nouvelle empreinte (sha256sum js/pvp-engine.js).
// - les cartes (pvp-data.json) ne sont que des données : relues toutes les 5 minutes, sans redéploiement.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const SITE = 'https://onwayy.github.io/clutch-tcg/js/';
const ENGINE_SHA = 'e77591e500e83d1f456846bf2284e049284b0659293574edfb320ff300c51480';
const sha256 = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map((b) => b.toString(16).padStart(2, '0')).join('');
const engineCode = await (await fetch(SITE + 'pvp-engine.js?v=' + ENGINE_SHA.slice(0, 8))).text();
if ((await sha256(engineCode)) !== ENGINE_SHA) throw new Error('Moteur PvP inattendu : redéployer la fonction.');
// deno-lint-ignore no-explicit-any
let PVP: any = null, CARDS: any[] = [], rulesAt = 0, dataSha = '';
async function loadRules() {
  if (PVP && Date.now() - rulesAt < 300000) return;
  try {
    const txt = await (await fetch(SITE + 'pvp-data.json?t=' + Math.floor(Date.now() / 300000))).text();
    const sha = await sha256(txt);
    if (!PVP || sha !== dataSha) {
      const data = JSON.parse(txt);
      if (!Array.isArray(data.cards) || !data.cards.length) throw new Error('cartes vides');
      // deno-lint-ignore no-explicit-any
      const g = globalThis as any;
      g.PVP_CARDS = data.cards; g.PVP_CLUBS = data.clubs || {};
      (0, eval)(engineCode);
      PVP = g.PVP; CARDS = data.cards; dataSha = sha;
    }
    rulesAt = Date.now();
  } catch (e) {
    if (!PVP) throw e;                     // on garde les anciennes cartes si le site ne répond pas
    console.error('cartes non rechargées', e); rulesAt = Date.now();
  }
}
await loadRules();

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (m: string, s = 400) => json({ error: m }, s);

// Decks des adversaires « académie » quand aucun vrai joueur n'a de deck : 14 serviteurs + 6 sorts
const BOTS: [string, (d: any) => boolean][] = [
  ['Académie Counter-Strike', (d) => d.g === 'CS' || (d.fam === 'FPS' && d.k === 's')],
  ['Académie League of Legends', (d) => d.g === 'LoL' || (d.fam === 'MOBA' && d.k === 's')],
  ['Académie Dota 2', (d) => d.g === 'Dota' || d.fam === 'MOBA'],
  ['Académie des solistes', (d) => ['RTS', 'COMBAT'].includes(d.fam) || d.k === 's'],
  ['Académie FPS', (d) => d.fam === 'FPS'],
];
const FAMN: Record<string, string> = { FPS: 'FPS', MOBA: 'MOBA', RTS: 'Stratégie', COMBAT: 'Combat', SPORT: 'Rocket League' };
const val = (d: any) => (d.k === 'u' ? d.a + d.h : 4) + d.fx.length * 2 + d.kw.length;
function botDeck(f: (d: any) => boolean, rarOk: string) {
  const ok = CARDS.filter((d) => d.t !== 'Tok' && f(d) && rarOk.includes(d.r)), deck: number[] = [], curve: Record<number, number> = {};
  const add = (list: any[], cap: number) => {
    for (const d of list) {
      const max = 'LSG'.includes(d.r) ? 1 : 2;
      for (let k = 0; k < max && deck.length < cap; k++) { if ((curve[d.c] || 0) >= (d.c >= 6 ? 2 : d.c >= 4 ? 4 : 5)) break; deck.push(d.id); curve[d.c] = (curve[d.c] || 0) + 1; }
      if (deck.length >= cap) break;
    }
  };
  const byVal = (a: any, b: any) => val(b) / (b.c + 1) - val(a) / (a.c + 1);
  add(ok.filter((d) => d.k === 'u').sort(byVal), 14);
  add(ok.filter((d) => d.k === 's').sort(byVal), 20);
  for (const d of CARDS) { if (deck.length >= 20) break; if (d.t !== 'Tok' && d.k === 'u' && 'CP'.includes(d.r) && !deck.includes(d.id)) deck.push(d.id); }
  return deck;
}

async function finish(id: string, res: number) {
  const { data, error } = await admin.rpc('_pvp_fin', { p_match: id, p_res: res });
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------
// Matchs en direct entre deux joueurs
// ---------------------------------------------------------------------
const TURN_MS = 75000, AFK_MAX = 3, LOG_MAX = 40;
// deno-lint-ignore no-explicit-any
type Any = any;
const sideRes = (st: Any, s: number) => (!st.over ? null : st.res && st.res.w === s ? 1 : st.res && st.res.w === 1 - s ? -1 : 0);
// on ne montre pas à un joueur les cartes que l'autre pioche
const hide = (ev: Any[], s: number) => ev.map((e) => (e.p !== undefined && e.p !== s && (e.t === 'draw' || e.t === 'pick') ? { t: e.t, p: e.p } : e));
const loadDuel = async (id: string) => (await admin.from('pvp_duels').select('*').eq('id', id).single()).data;
const saison = async () => (await admin.rpc('pvp_saison')).data;
const pseudoOf = async (id: string) => (await admin.from('profils').select('pseudo').eq('id', id).single()).data?.pseudo || 'Joueur';

function packLive(row: Any, d: Any) {
  return { id: row.id, seq: d.seq, view: PVP.view(d.etat, row.cote), adv: row.adversaire, bot: false, live: true, classe: d.classe, limite: Math.max(0, Date.parse(d.limite) - Date.now()) };
}
async function packAny(row: Any) {
  if (row.duel) { const d = await loadDuel(row.duel); if (d) return packLive(row, d); }
  return { id: row.id, seq: row.tour, view: PVP.view(row.etat, 0), adv: row.adversaire, bot: !row.adv_id, training: !!row.entrainement };
}
// Applique une suite d'actions au duel ; renvoie les entrées ajoutées au journal
function runLive(d: Any, list: { p: number; a: Any }[]) {
  const st = d.etat, out: Any[] = [];
  for (const { p, a } of list) {
    if (st.over) break;
    const before = st.cur, wasMull = !!st.mull, ev = PVP.act(st, p, a);
    d.seq++;
    out.push({ s: d.seq, p, a: { t: a.t }, ev, v: [PVP.view(st, 0), PVP.view(st, 1)] });
    if (st.cur !== before || (wasMull && !st.mull)) d.limite = new Date(Date.now() + TURN_MS).toISOString();
  }
  d.log = (d.log || []).concat(out).slice(-LOG_MAX);
  return out;
}
async function saveDuel(d: Any, oldSeq: number) {
  const { data } = await admin.from('pvp_duels').update({ etat: d.etat, seq: d.seq, log: d.log, limite: d.limite, afk: d.afk, maj_le: new Date().toISOString() })
    .eq('id', d.id).eq('seq', oldSeq).eq('fini', false).select('id');
  return !!data?.length;
}
async function finishLive(d: Any) {
  const fins: Any[] = [null, null];
  for (const s of [0, 1]) {
    const res = sideRes(d.etat, s) ?? 0, mid = d['m' + s];
    if (d.classe) fins[s] = await finish(mid, res);
    else await admin.from('pvp_matchs').update({ fini: true, resultat: res, points: 0, maj_le: new Date().toISOString() }).eq('id', mid);
  }
  const w = d.etat.res ? d.etat.res.w : null;
  await admin.from('pvp_duels').update({ fini: true, gagnant: w === 0 || w === 1 ? w : null, fins }).eq('id', d.id);
  d.fini = true; d.fins = fins;
}
// Tour dépassé : on passe le tour du joueur absent ; 3 fois d'affilée = défaite
async function applyTimeout(d: Any) {
  for (let k = 0; k < 2 && d && !d.fini && Date.now() > Date.parse(d.limite); k++) {
    const st = d.etat, p = st.cur, old = d.seq, acts: { p: number; a: Any }[] = [];
    if (st.mull) {                                        // mulligan pas fait à temps : on garde la main
      for (const s of [0, 1]) if (st.mull[s]) acts.push({ p: s, a: { t: 'mull', swap: [] } });
      runLive(d, acts);
      if (!(await saveDuel(d, old))) d = await loadDuel(d.id);
      continue;
    }
    if (st.choice && st.choice.p === p) acts.push({ p, a: { t: 'pick', i: 0 } });
    acts.push({ p, a: { t: 'end' } });
    d.afk = [d.afk[0], d.afk[1]]; d.afk[p] = (d.afk[p] || 0) + 1;
    runLive(d, acts);
    if (d.afk[p] >= AFK_MAX && !st.over) { st.over = true; st.res = { w: 1 - p }; d.seq++; d.log = d.log.concat([{ s: d.seq, p, a: { t: 'afk' }, ev: [{ t: 'afk', p }], v: [PVP.view(st, 0), PVP.view(st, 1)] }]).slice(-LOG_MAX); }
    if (!(await saveDuel(d, old))) { d = await loadDuel(d.id); continue; }
    if (st.over) await finishLive(d);
  }
  return d;
}
async function createDuel(id: string, A: Any, B: Any, classe: boolean) {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const st = PVP.newMatch(A.cartes, B.cartes, { seed, names: [A.pseudo, B.pseudo], pw: [A.pw, B.pw] });
  const { error: e1 } = await admin.from('pvp_duels').insert({ id, j0: A.u, j1: B.u, classe, etat: st, seq: 1, log: [], limite: new Date(Date.now() + TURN_MS + 5000).toISOString() });
  if (e1) throw e1;
  const s = await saison();
  const { data: rows, error: e2 } = await admin.from('pvp_matchs').insert([
    { joueur: A.u, deck: A.cartes, adversaire: B.pseudo, adv_id: B.u, adv_deck: B.cartes, etat: {}, tour: 1, saison: s, duel: id, cote: 0 },
    { joueur: B.u, deck: B.cartes, adversaire: A.pseudo, adv_id: A.u, adv_deck: A.cartes, etat: {}, tour: 1, saison: s, duel: id, cote: 1 },
  ]).select('*');
  if (e2) throw e2;
  const r0 = rows!.find((r: Any) => r.cote === 0), r1 = rows!.find((r: Any) => r.cote === 1);
  await admin.from('pvp_duels').update({ m0: r0.id, m1: r1.id }).eq('id', id);
  return [r0, r1];
}
async function myDeck(u: string, deckId: Any) {
  const { data: deck } = await admin.from('decks').select('cartes, pouvoir').eq('id', deckId).eq('joueur', u).single();
  if (!deck) return { err: 'Deck introuvable.' };
  const { data: err } = await admin.rpc('_deck_erreur', { u, cartes: deck.cartes });
  return err ? { err } : { deck };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    await loadRules();
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: auth } = await admin.auth.getUser(jwt);
    const u = auth?.user?.id;
    if (!u) return fail('Connecte-toi pour jouer.', 401);
    const body = await req.json().catch(() => ({}));
    const act = body.action;

    const current = async () => (await admin.from('pvp_matchs').select('*').eq('joueur', u).eq('fini', false).order('cree_le', { ascending: false }).limit(1)).data?.[0];
    const pack = (m: Any) => ({ id: m.id, seq: m.tour, view: PVP.view(m.etat, 0), adv: m.adversaire, bot: !m.adv_id, training: !!m.entrainement });
    const myRow = async (id: Any) => (await admin.from('pvp_matchs').select('*').eq('id', id).eq('joueur', u).single()).data;

    if (act === 'state') {
      const m = body.id ? await myRow(body.id) : await current();
      if (!m) return json({ match: null });
      if (!m.duel) return json({ match: pack(m) });
      const d = await applyTimeout(await loadDuel(m.duel));
      if (!d) return json({ match: null });
      const side = m.cote, since = body.since | 0;
      const log = (d.log || []).filter((e: Any) => e.s > since).map((e: Any) => ({ a: e.a, p: e.p, ev: hide(e.ev, side), view: e.v[side] }));
      return json({ match: packLive(m, d), log, res: d.fini ? sideRes(d.etat, side) ?? 0 : null, fin: d.fini ? d.fins[side] : null });
    }

    // ---------- File d'attente (matchs classés en direct) ----------
    if (act === 'queue') {
      const open = await current();
      if (open) { await admin.from('pvp_file').delete().eq('joueur', u); return json({ match: await packAny(open), resumed: true }); }
      let { data: row } = await admin.from('pvp_file').select('*').eq('joueur', u).maybeSingle();
      if (row?.duel) {
        const { data: mine } = await admin.from('pvp_matchs').select('*').eq('joueur', u).eq('duel', row.duel).maybeSingle();
        if (mine) { await admin.from('pvp_file').delete().eq('joueur', u); return json({ match: await packAny(mine) }); }
        if (Date.now() - Date.parse(row.reserve_le) > 10000) await admin.from('pvp_file').update({ duel: null, reserve_le: null }).eq('joueur', u).eq('duel', row.duel);
        else return json({ wait: true, depuis: Date.now() - Date.parse(row.entree) });
      }
      if (!row) {
        const r = await myDeck(u, body.deck); if (r.err) return fail(r.err);
        const { data: rang } = await admin.from('pvp_rangs').select('points').eq('joueur', u).eq('saison', await saison()).maybeSingle();
        const ins = await admin.from('pvp_file').upsert({ joueur: u, deck: r.deck!.cartes, pouvoir: r.deck!.pouvoir, points: rang?.points || 0, entree: new Date().toISOString(), vu: new Date().toISOString(), duel: null, reserve_le: null }).select('*').single();
        row = ins.data;
      } else await admin.from('pvp_file').update({ vu: new Date().toISOString() }).eq('joueur', u);
      const { data: opp } = await admin.rpc('_pvp_apparier', { u });
      if (!opp) return json({ wait: true, depuis: Date.now() - Date.parse(row.entree) });
      const [rows] = [await createDuel(opp.duel,
        { u, cartes: row.deck, pw: row.pouvoir, pseudo: await pseudoOf(u) },
        { u: opp.joueur, cartes: opp.deck, pw: opp.pouvoir, pseudo: await pseudoOf(opp.joueur) }, true)];
      await admin.from('pvp_file').delete().eq('joueur', u);
      return json({ match: await packAny(rows[0]) });
    }
    if (act === 'unqueue') {
      await admin.from('pvp_file').delete().eq('joueur', u).is('duel', null);
      const { data: row } = await admin.from('pvp_file').select('duel').eq('joueur', u).maybeSingle();
      return json({ ok: !row });                 // ok:false : un adversaire vient d'être trouvé
    }

    // ---------- Défis entre amis ----------
    if (act === 'challenge') {
      const { data: f } = await admin.from('profils').select('id, pseudo').eq('pseudo', String(body.ami || '')).maybeSingle();
      if (!f || f.id === u) return fail('Joueur introuvable.');
      const { data: ami } = await admin.from('amis').select('statut').or(`and(a.eq.${u},b.eq.${f.id}),and(a.eq.${f.id},b.eq.${u})`).maybeSingle();
      if (ami?.statut !== 'ok') return fail('Tu ne peux défier que tes amis.');
      if (await current()) return fail('Termine d\'abord ton match en cours.');
      const r = await myDeck(u, body.deck); if (r.err) return fail(r.err);
      await admin.from('pvp_defis').update({ statut: 'annule' }).eq('de', u).eq('statut', 'attente');
      const { data: d, error } = await admin.from('pvp_defis').insert({ de: u, a: f.id, deck: r.deck!.cartes, pouvoir: r.deck!.pouvoir }).select('id').single();
      if (error) throw error;
      return json({ defi: d.id });
    }
    if (act === 'challenge_state') {
      const { data: d } = await admin.from('pvp_defis').select('*').eq('id', body.defi).eq('de', u).single();
      if (!d) return fail('Défi introuvable.');
      if (d.statut === 'accepte' && d.duel) { const { data: m } = await admin.from('pvp_matchs').select('*').eq('joueur', u).eq('duel', d.duel).single(); return json({ match: await packAny(m) }); }
      if (d.statut === 'attente' && Date.now() - Date.parse(d.cree_le) > 120000) { await admin.from('pvp_defis').update({ statut: 'annule' }).eq('id', d.id); return json({ statut: 'expire' }); }
      return json({ statut: d.statut });
    }
    if (act === 'challenge_cancel') { await admin.from('pvp_defis').update({ statut: 'annule' }).eq('id', body.defi).eq('de', u).eq('statut', 'attente'); return json({ ok: true }); }
    if (act === 'decline') { await admin.from('pvp_defis').update({ statut: 'refuse' }).eq('id', body.defi).eq('a', u).eq('statut', 'attente'); return json({ ok: true }); }
    if (act === 'accept') {
      const { data: df } = await admin.from('pvp_defis').select('*').eq('id', body.defi).eq('a', u).single();
      if (!df || df.statut !== 'attente' || Date.now() - Date.parse(df.cree_le) > 120000) return fail('Ce défi n\'est plus valable.');
      if (await current()) return fail('Termine d\'abord ton match en cours.');
      const { data: busyDe } = await admin.from('pvp_matchs').select('id').eq('joueur', df.de).eq('fini', false).limit(1);
      if (busyDe?.length) return fail('Ton ami est déjà en match.');
      const r = await myDeck(u, body.deck); if (r.err) return fail(r.err);
      const { data: ok } = await admin.from('pvp_defis').update({ statut: 'accepte' }).eq('id', df.id).eq('statut', 'attente').select('id');
      if (!ok?.length) return fail('Ce défi n\'est plus valable.');
      const id = crypto.randomUUID();
      const rows = await createDuel(id, { u: df.de, cartes: df.deck, pw: df.pouvoir, pseudo: await pseudoOf(df.de) }, { u, cartes: r.deck!.cartes, pw: r.deck!.pouvoir, pseudo: await pseudoOf(u) }, false);
      await admin.from('pvp_defis').update({ duel: id }).eq('id', df.id);
      return json({ match: await packAny(rows[1]) });
    }

    // ---------- Match contre l'ordinateur ----------
    if (act === 'start') {
      const open = await current();
      if (open) return json({ match: await packAny(open), resumed: true });
      const { data: deck } = await admin.from('decks').select('cartes, pouvoir').eq('id', body.deck).eq('joueur', u).single();
      if (!deck) return fail('Deck introuvable.');
      const { data: err } = await admin.rpc('_deck_erreur', { u, cartes: deck.cartes });
      if (err) return fail(err);
      const { data: me } = await admin.from('profils').select('pseudo').eq('id', u).single();
      // adversaire : le deck d'un vrai joueur (joué par l'ordinateur), sinon une académie.
      // Entraînement « facile » : un deck de départ (Communes) ; « difficile » : une académie avec les meilleures cartes.
      let adv = '', advId: string | null = null, advDeck: number[] | null = null, advPw: string | null = null;
      const diff = body.training ? String(body.diff || 'normal') : 'normal';
      if (diff === 'facile') {
        const dd = (await admin.from('reglages').select('valeur').eq('cle', 'decks_depart').single()).data?.valeur || {};
        const fams = Object.keys(dd), f = fams[Math.floor(Math.random() * fams.length)];
        if (f) { adv = 'Recrue ' + (FAMN[f] || f); advDeck = dd[f]; advPw = f; }
      } else if (diff === 'difficile') {
        const b = BOTS[Math.floor(Math.random() * BOTS.length)]; adv = b[0] + ' (élite)'; advDeck = botDeck(b[1], 'CPELSG');
      } else {
        const { data: pool } = await admin.from('decks').select('cartes, pouvoir, joueur, profils(pseudo)').neq('joueur', u).order('maj_le', { ascending: false }).limit(40);
        const cand = (pool || []).filter((d: Any) => d.profils?.pseudo && !PVP.deckError(d.cartes)).sort(() => Math.random() - .5);
        for (const d of cand.slice(0, 4)) {
          const { data: e2 } = await admin.rpc('_deck_erreur', { u: d.joueur, cartes: d.cartes });
          if (!e2) { adv = d.profils.pseudo; advId = d.joueur; advDeck = d.cartes; advPw = d.pouvoir; break; }
        }
      }
      if (!advDeck) { const b = BOTS[Math.floor(Math.random() * BOTS.length)]; adv = b[0]; advDeck = botDeck(b[1], Math.random() < .5 ? 'CPE' : 'CPEL'); }
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      const st = PVP.newMatch(deck.cartes, advDeck, { seed, names: [me?.pseudo || 'Toi', adv], pw: [deck.pouvoir, advPw] });
      PVP.act(st, 1, PVP.aiStep(st, 1)); const steps: Any[] = [];          // l'ordinateur fait son mulligan
      const { data: row, error } = await admin.from('pvp_matchs').insert({ joueur: u, deck: deck.cartes, adversaire: adv, adv_id: advId, adv_deck: advDeck, etat: st, tour: 1, saison: await saison(), entrainement: !!body.training }).select('*').single();
      if (error?.code === '23505') { const o = await current(); if (o) return json({ match: await packAny(o), resumed: true }); }
      if (error) throw error;
      return json({ match: pack(row), steps });
    }

    if (act === 'act' || act === 'forfeit') {
      const m = await myRow(body.id);
      if (!m || m.fini) return fail('Ce match est terminé.');
      const x = body.a || {};
      const a = x.t === 'play' ? { t: 'play', h: x.h | 0, tgt: x.tgt == null ? undefined : (typeof x.tgt === 'number' ? x.tgt : String(x.tgt)) }
        : x.t === 'atk' ? { t: 'atk', from: x.from | 0, to: typeof x.to === 'number' ? x.to : String(x.to) }
        : x.t === 'power' ? { t: 'power', tgt: x.tgt == null ? undefined : (typeof x.tgt === 'number' ? x.tgt : String(x.tgt)) }
        : x.t === 'pick' ? { t: 'pick', i: x.i | 0 }
        : x.t === 'mull' ? { t: 'mull', swap: Array.isArray(x.swap) ? x.swap.slice(0, 10).map((i: Any) => i | 0) : [] } : { t: 'end' };

      // --- match en direct ---
      if (m.duel) {
        const d = await applyTimeout(await loadDuel(m.duel)), side = m.cote;
        if (!d || d.fini) return fail('Ce match est terminé.');
        if (body.seq !== d.seq) return fail('Le match a changé, on recharge.', 409);
        const old = d.seq, st = d.etat;
        if (act === 'forfeit') {
          st.over = true; st.res = { w: 1 - side }; d.seq++;
          d.log = (d.log || []).concat([{ s: d.seq, p: side, a: { t: 'forfeit' }, ev: [{ t: 'forfeit', p: side }], v: [PVP.view(st, 0), PVP.view(st, 1)] }]).slice(-LOG_MAX);
          if (!(await saveDuel(d, old))) return fail('Réessaie.', 409);
          await finishLive(d);
          return json({ fin: d.fins[side], res: -1 });
        }
        const err = PVP.check(st, side, a);
        if (err) return fail(err);
        d.afk = [d.afk[0], d.afk[1]]; d.afk[side] = 0;
        const out = runLive(d, [{ p: side, a }]);
        if (!(await saveDuel(d, old))) return fail('Le match a changé, on recharge.', 409);
        if (st.over) await finishLive(d);
        return json({ steps: out.map((e: Any) => ({ a: e.a, ev: e.ev, view: e.v[side] })), view: PVP.view(st, side), seq: d.seq, limite: Math.max(0, Date.parse(d.limite) - Date.now()),
          fin: st.over ? d.fins[side] : null, res: st.over ? sideRes(st, side) ?? 0 : null });
      }

      // --- match contre l'ordinateur ---
      if (body.seq !== m.tour) return fail('Le match a changé, on recharge.', 409);
      const next = m.tour + 1;
      if (act === 'forfeit') {
        const { data: ok } = await admin.from('pvp_matchs').update({ tour: next, maj_le: new Date().toISOString() }).eq('id', m.id).eq('tour', m.tour).eq('fini', false).select('id');
        if (!ok?.length) return fail('Réessaie.', 409);
        if (m.entrainement) { await admin.from('pvp_matchs').update({ fini: true, resultat: -1, points: 0 }).eq('id', m.id); return json({ fin: null, res: -1 }); }
        return json({ fin: await finish(m.id, -1), res: -1 });
      }
      const st = m.etat;
      const err = PVP.check(st, 0, a);
      if (err) return fail(err);
      const steps = [{ a, ev: PVP.act(st, 0, a), view: PVP.view(st, 0) }];
      if ((a.t === 'end' || a.t === 'mull') && !st.over && !st.mull && st.cur === 1) steps.push(...PVP.aiTurn(st, 1, 0));
      // verrou optimiste : une action à la fois
      const { data: ok } = await admin.from('pvp_matchs').update({ etat: st, tour: next, maj_le: new Date().toISOString() }).eq('id', m.id).eq('tour', m.tour).select('id');
      if (!ok?.length) return fail('Le match a changé, on recharge.', 409);
      let fin = null, res = null;
      if (st.over) {
        res = st.res.w === 0 ? 1 : st.res.w === 1 ? -1 : 0;
        if (m.entrainement) await admin.from('pvp_matchs').update({ fini: true, resultat: res, points: 0 }).eq('id', m.id);
        else fin = await finish(m.id, res);
      }
      return json({ steps, view: PVP.view(st, 0), seq: next, fin, res });
    }
    return fail('Action inconnue.');
  } catch (e) {
    console.error(e);
    return fail('Erreur du serveur, réessaie.', 500);
  }
});
