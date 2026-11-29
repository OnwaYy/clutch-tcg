#!/usr/bin/env python3
"""Génère js/clutch-data.js et js/clutch-data.json : les cartes pour le combat « line-up » (5 joueurs).

Lancer : python3 tools/clutch_cartes.py
- Joueurs (k='J') : PV, ATQ, mots-clés, une capacité avec recharge, des passifs.
- Autres cartes (k='M') : achetées au Mercato pendant le match, avec de la Hype.
  m='act' effet immédiat · m='map' terrain partagé · m='club' passif d'équipe · m='obj' objet attaché à un joueur.
Les effets sont des données : le moteur (js/clutch-engine.js) les applique et écrit leur texte.
"""
import json, re, runpy, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OLD = runpy.run_path(str(ROOT / 'tools/pvp_cartes.py'))      # anciennes cartes (coûts, stats, effets) comme base
rows, C, GAME, FAM, TYPE, CLUBS, STREAM, CLUB_NAME = (OLD[k] for k in ('rows', 'C', 'GAME', 'FAM', 'TYPE', 'CLUBS', 'STREAM', 'CLUB_NAME'))
club = OLD['club']

# ---------- vocabulaire des effets ----------
def dmg(n, t='enemy', times=None, f=None):
    e = dict(o='dmg', n=n, t=t)
    if times: e['times'] = times
    if f: e['f'] = f
    return e
def strike(x, t='enemy'): return dict(o='strike', x=x, t=t)          # x fois l'ATQ du joueur
def heal(n, t='ally', f=None): return dict(o='heal', n=n, t=t, **({'f': f} if f else {}))
def buff(a, h, t='ally', f=None): return dict(o='buff', a=a, h=h, t=t, **({'f': f} if f else {}))
def kw(k, t='ally'): return dict(o='kw', k=k, t=t)
def frz(t='enemy'): return dict(o='freeze', t=t)
def sil(t='enemy'): return dict(o='silence', t=t)
def arm(n, t='ally', f=None): return dict(o='arm', n=n, t=t, **({'f': f} if f else {}))
def hype(n): return dict(o='hype', n=n)
def inc(n): return dict(o='inc', n=n)                                   # +n Hype par tour jusqu'à la fin
def cdr(n, t='ally', f=None): return dict(o='cdr', n=n, t=t, **({'f': f} if f else {}))
def exe(n, d): return dict(o='exe', n=n, d=d, t='enemy')               # élimine si PV <= n, sinon d dégâts
def duel(): return dict(o='duel', t='enemy')
def revive(n=1, pct=40): return dict(o='revive', n=n, pct=pct)
def buffper(a, h, f): return dict(o='buffPer', a=a, h=h, f=f)           # lui-même, par allié correspondant

def aura(a, h, f): return dict(w='aura', a=a, h=h, f=f)                # les autres alliés correspondants
def solo(a, h): return dict(w='solo', a=a, h=h)                        # aucun autre joueur du même jeu
def cond(a, h, f): return dict(w='cond', a=a, h=h, f=f)                # un allié correspondant dans le line-up
def hurt(a, h): return dict(w='hurt', a=a, h=h)                        # sous la moitié de ses PV
def start(*fx): return dict(w='start', fx=list(fx))                    # au début de chacun de tes tours
def death(*fx): return dict(w='death', fx=list(fx))                    # quand il est éliminé

# ---------- les joueurs ----------
# id : (nom de la capacité, recharge, [effets]), [passifs], (bonus ATQ, bonus PV)
P = {
    # League of Legends
    33: (('First Blood', 3, [dmg(260)]), [], (0, 0)),
    34: (('Engage', 3, [dmg(160), frz()]), [], (0, 60)),
    35: (('Peel', 2, [kw('shield'), arm(100)]), [], (0, 0)),
    36: (('Kite', 2, [strike(1.6)]), [cond(25, 0, 'J&LoL')], (0, 0)),
    37: (('Tir critique', 2, [strike(2)]), [], (0, 0)),
    38: (('Flex', 3, [dmg(180), arm(150, 'self')]), [cond(50, 0, club('Fnatic'))], (0, 0)),
    88: (('Le roi d\'Europe', 3, [buff(40, 100, 'self'), buff(40, 100, 'allAlly', club('G2'))]), [], (0, 0)),
    89: (('Contrôle du mid', 3, [dmg(240), hype(1)]), [], (0, 0)),
    91: (('Flèche de cristal', 3, [dmg(200), frz()]), [cond(25, 60, club('T1'))], (0, 0)),
    92: (('Le meilleur ADC', 2, [strike(1.7)]), [solo(60, 0)], (0, 0)),
    93: (('Le hook', 3, [dmg(150), frz()]), [], (0, 0)),
    94: (('Late game', 3, [buffper(30, 0, 'J&LoL')]), [], (0, 0)),
    95: (('Roaming', 2, [dmg(180)]), [start(buff(10, 30, 'self'))], (0, 0)),
    96: (('Solo kill', 3, [dmg(320)]), [], (0, 0)),
    97: (('CS parfait', 3, [dmg(150), hype(2)]), [start(buff(10, 0, 'self'))], (0, 0)),
    117: (('Hyper carry', 3, [strike(2.2)]), [], (0, 0)),
    118: (('Caps-lock', 3, [dmg(90, 'allEnemy')]), [], (0, 0)),
    119: (('Zéro mort', 3, [heal(200, 'self'), strike(1.5)]), [cond(40, 100, club('Fnatic'))], (0, 0)),
    120: (('Shotcall', 3, [buff(30, 80, 'allAlly')]), [], (0, 0)),
    176: (('Outplay', 3, [dmg(350), kw('stealth', 'self')]), [aura(30, 0, 'J&LoL')], (0, 0)),
    # Counter-Strike
    39: (('Entry', 2, [dmg(240)]), [], (0, 0)),
    40: (('Headshot', 2, [dmg(220)]), [], (0, 0)),
    41: (('Lurk', 3, [dmg(260, 'lowEnemy')]), [], (0, 0)),
    42: (('Le clutch', 3, [strike(1.8)]), [hurt(60, 0)], (0, 0)),
    46: (('Aim', 2, [dmg(230), hype(1)]), [], (0, 0)),
    98: (('Clutch minister', 3, [heal(200, 'self'), kw('shield', 'self')]), [hurt(60, 0)], (0, 0)),
    99: (('Deagle', 2, [dmg(260)]), [], (0, 0)),
    100: (('Dynastie', 3, [buff(40, 100, 'self'), buff(40, 100, 'allAlly', club('Astralis'))]), [], (0, 0)),
    101: (('Appel tactique', 3, [frz(), cdr(1, 'allAlly')]), [aura(25, 0, 'J&CS')], (0, 0)),
    102: (('One tap', 3, [dmg(330)]), [], (0, 0)),
    121: (('AWP', 3, [dmg(380)]), [], (0, 0)),
    122: (('Clutch', 2, [strike(1.8)]), [cond(40, 100, club('Vitality'))], (0, 0)),
    123: (('Lurk', 3, [dmg(280, 'lowEnemy')]), [], (0, 0)),
    124: (('Rifle', 2, [strike(1.7)]), [cond(60, 150, 'id:123')], (0, 0)),
    125: (('AWP', 3, [dmg(340)]), [], (0, 0)),
    154: (('Spray', 3, [dmg(110, 'allEnemy')]), [], (0, 0)),
    165: (('Le capitaine', 3, [arm(120, 'allAlly')]), [aura(20, 60, 'J&CS')], (0, 0)),
    177: (('AWP de légende', 3, [dmg(450)]), [], (0, 0)),
    # Valorant, Call of Duty, Overwatch, Fortnite, Quake
    43: (('El Diablo', 2, [dmg(240)]), [], (0, 0)),
    106: (('Operator', 3, [dmg(320)]), [], (0, 0)),
    107: (('Duelliste', 3, [strike(1.6)]), [], (0, 0)),
    108: (('Dash', 2, [strike(1.6)]), [cond(40, 0, club('Fnatic'))], (0, 0)),
    109: (('Appel d\'IGL', 3, [buff(30, 0, 'allAlly')]), [aura(25, 0, 'J&Val')], (0, 0)),
    131: (('Flick', 2, [dmg(230)]), [], (0, 80)),
    44: (('Objectif', 3, [arm(250, 'self'), hype(1)]), [], (0, 60)),
    114: (('Leader', 3, [buff(25, 80, 'allAlly')]), [aura(20, 0, 'J&CoD')], (0, 0)),
    175: (('Le Roi', 3, [dmg(200), hype(2)]), [], (0, 0)),
    179: (('Slide cancel', 3, [dmg(130, 'allEnemy')]), [], (0, 0)),
    115: (('Graviton', 4, [dmg(120, 'allEnemy')]), [], (0, 0)),
    116: (('En live', 2, [dmg(120), hype(2)]), [], (0, 60)),
    149: (('Railgun', 3, [dmg(300)]), [], (0, 0)),
    # Dota 2
    45: (('Capitaine', 3, [frz(), heal(150, 'lowAlly')]), [aura(20, 0, 'J&Dota')], (0, 0)),
    90: (('Farm', 3, [strike(2)]), [], (0, 0)),
    103: (('Carry', 3, [strike(1.8)]), [], (0, 0)),
    104: (('Le mur', 3, [arm(300, 'self'), heal(80, 'allAlly')]), [], (0, 0)),
    105: (('Carry', 3, [strike(1.6)]), [], (0, 0)),
    126: (('Hook', 3, [dmg(240), frz()]), [], (0, 0)),
    127: (('Soutien', 3, [heal(120, 'allAlly')]), [aura(30, 80, club('OG'))], (0, 0)),
    128: (('Draft', 3, [hype(2), cdr(1, 'allAlly')]), [], (0, 80)),
    174: (('Ceeeeb', 3, [arm(150, 'allAlly')]), [death(heal(150, 'allAlly'))], (0, 0)),
    180: (('Le doublé', 4, [heal(180, 'allAlly')]), [aura(20, 60, '*')], (0, 0)),
    # Stratégie (StarCraft, Brood War, Warcraft III)
    110: (('Marine split', 2, [dmg(80, 'randEnemy', 3)]), [solo(50, 150)], (0, 0)),
    111: (('Essaim zerg', 3, [strike(1.8)]), [solo(50, 150)], (0, 0)),
    129: (('Harcèlement', 3, [dmg(90, 'randEnemy', 3)]), [solo(50, 150)], (0, 0)),
    130: (('Macro', 3, [dmg(150), hype(2)]), [solo(70, 200)], (0, 0)),
    155: (('L\'Empereur', 3, [dmg(80, 'randEnemy', 4)]), [solo(70, 200)], (0, 0)),
    156: (('Le Dieu', 4, [exe(400, 250)]), [solo(50, 150)], (0, 0)),
    157: (('Maître-lame', 3, [strike(1.8)]), [aura(25, 75, 'J&RTS')], (0, 0)),
    161: (('L\'essaim', 3, [dmg(70, 'randEnemy', 5)]), [solo(50, 150)], (0, 0)),
    223: (('Elfe de la nuit', 3, [dmg(220), heal(200, 'self')]), [], (0, 80)),
    224: (('Bouclier protoss', 3, [kw('shield'), dmg(200)]), [], (0, 80)),
    225: (('Vague zerg', 3, [dmg(70, 'randEnemy', 4)]), [solo(40, 120)], (0, 0)),
    226: (('Terran', 3, [dmg(130, 'allEnemy')]), [solo(40, 120)], (0, 0)),
    # Rocket League
    153: (('Prodige', 3, [strike(1.8)]), [start(buff(10, 20, 'self'))], (0, 0)),
    163: (('Air dribble', 3, [dmg(280)]), [aura(30, 90, 'J&RL')], (0, 0)),
    178: (('Triple champion', 3, [strike(2)]), [], (0, 0)),
    205: (('Démo', 2, [dmg(200), hype(1)]), [], (0, 60)),
    206: (('Flip reset', 2, [strike(1.8)]), [], (0, 0)),
    207: (('La passe', 2, [buff(40, 120, 'ally')]), [], (0, 0)),
    208: (('Arrêt', 2, [arm(200, 'ally')]), [], (0, 0)),
    209: (('Défense de l\'ombre', 3, [arm(120, 'allAlly')]), [], (0, 0)),
    210: (('Pinch', 2, [dmg(240)]), [], (0, 0)),
    211: (('But à 0 seconde', 4, [dmg(420)]), [], (0, 0)),
    212: (('Le champion', 3, [buff(40, 100, 'self'), buff(40, 100, 'allAlly', 'J&RL')]), [], (0, 0)),
    # Jeux de combat
    112: (('Murderface', 3, [duel()]), [], (0, 120)),
    113: (('Le duel', 3, [duel()]), [], (0, 140)),
    133: (('Le duel', 3, [duel()]), [], (0, 140)),
    132: (('Princesse Peach', 3, [arm(250, 'self'), kw('shield', 'self')]), [], (0, 0)),
    213: (('Combo', 2, [dmg(240)]), [], (0, 80)),
    214: (('Parade', 2, [arm(250, 'self'), dmg(120)]), [], (0, 160)),
    215: (('Juggle', 2, [dmg(240)]), [], (5, 120)),
    216: (('Robot', 2, [dmg(160), hype(1)]), [], (10, 160)),
    217: (('Repos', 3, [heal(350, 'self')]), [], (0, 60)),
    218: (('Laser', 3, [strike(1.6)]), [], (0, 60)),
    219: (('Lecture', 3, [frz(), dmg(180)]), [], (0, 60)),
    220: (('Marth', 3, [strike(1.8)]), [], (0, 0)),
    221: (('Polyvalent', 3, [buff(30, 80, 'allAlly')]), [aura(20, 0, 'J&COMBAT')], (0, 0)),
    222: (('Evo Moment 37', 4, [kw('shield', 'self'), dmg(300)]), [], (0, 0)),
}
BUDGET = {'C': 1250, 'P': 1290, 'E': 1330, 'L': 1400, 'S': 1420, 'G': 1500}
KWMAP = {'taunt': 'taunt', 'shield': 'shield', 'stealth': 'stealth', 'wind': 'wind', 'life': 'life', 'charge': 'init', 'rush': 'init'}
def r5(x): return int(round(x / 5.0) * 5)
def r10(x): return int(round(x / 10.0) * 10)

# ---------- les autres cartes (Mercato) ----------
def conv(e):
    """Ancien effet de sort -> effet immédiat (valeurs à la nouvelle échelle)."""
    o, t, n, f = e['o'], e.get('t'), e.get('n', 0), e.get('f')
    flt = f if f and f not in ('*',) else None
    if o == 'dmg':
        if t in ('allEnemyMin', 'allEnemy'): return [dmg(45 * n, 'allEnemy')]
        if t == 'allMin': return [dmg(50 * n, 'all')]
        if t == 'randEnemy': return [dmg(80 * n, 'randEnemy', e.get('times'))]
        if t == 'foeHero': return [dmg(40 * n, 'allEnemy')]
        return [dmg(70 * n + 40, 'enemy')]
    if o == 'buff':
        tt = 'allAlly' if t == 'allFriendMin' else 'ally'
        return [buff(25 * e['a'], 70 * e['h'], tt, flt.replace('J&', 'J&') if flt else None)]
    if o == 'kw':
        tt = 'allAlly' if t == 'allFriendMin' else 'ally'
        return [cdr(5, tt)] if e['k'] in ('charge', 'rush') else [kw(e['k'], tt)]
    if o == 'heal': return [heal(20 * n, 'allAlly')] if t == 'myHero' else [heal(40 * n, 'ally')]
    if o == 'armor': return [arm(30 * n, 'allAlly')]
    if o == 'draw': return [cdr(min(2, n), 'allAlly', flt)] if flt else [hype(n)]
    if o == 'draft': return [cdr(1, 'allAlly', flt)] if flt else [hype(1)]
    if o == 'cost': return [hype(e['v'] + 1)]
    if o == 'freeze': return [frz('allEnemy' if t == 'allEnemyMin' else 'enemy')]
    if o == 'silence': return [sil('enemy')]
    if o == 'destroy': return [exe(450, 300)]
    if o == 'summon': return [dmg(70, 'randEnemy', n)] if e.get('tok') == 904 else [revive(1, 40)] if e.get('tok') == 902 else [hype(n + 1)]
    if o == 'revive': return [revive(n, 40)]
    if o == 'ramp': return [inc(n)]
    if o == 'mana': return [hype(n)]
    raise ValueError(e)

def merge(fx):
    out = []
    for e in fx:
        if out and e['o'] == 'hype' and out[-1]['o'] == 'hype': out[-1]['n'] += e['n']; continue
        out.append(e)
    return out

def club_fx(i, old):
    """Passif d'équipe d'un club : un petit bonus pour tous, un gros pour ses propres joueurs."""
    tags = [k for k, ids in CLUBS.items() if i in ids]
    a = [x for x in old['fx'] if x['w'] == 'aura' and x['f'].startswith('club:')]
    if a: return [aura(15, 40, '*'), aura(40, 120, a[0]['f'])]
    return None

CLUBFX = {   # clubs sans joueurs dans la série : un passif propre
    1: [aura(20, 0, '*')], 3: [aura(0, 100, '*')], 5: [start(hype(1))], 7: [aura(30, 60, 'J&Dota')], 8: [start(cdr(1, 'randAlly'))],
    11: [start(hype(1)), aura(0, 40, '*')], 12: [aura(30, 0, '*')], 13: [aura(30, 60, 'J&CS')], 47: [start(dmg(40, 'randEnemy'))],
    78: [death(hype(2))], 139: [aura(20, 80, 'J&LoL')], 172: [aura(30, 80, 'J&LoL')], 203: [aura(35, 0, 'J&RL')], 204: [aura(0, 120, '*')],
}
MAPFX = {   # terrains : effet pour tout le monde, le propriétaire le pose quand ça l'arrange
    25: [aura(30, 0, 'J&FPS')],
    26: [start(dmg(60, 'randEnemy'))],
    27: [start(dmg(30, 'allEnemy'))],
    28: [start(dmg(40, 'all'))],
    29: [aura(40, 0, 'kw:taunt')],
    30: [aura(20, 0, '*')],
    31: [aura(30, 60, 'J&MOBA')],
    32: [start(hype(1))],
    79: [aura(20, 100, 'J&FPS')],
    80: [aura(40, 100, 'J&CS')],
}
OBJFX = {   # objets : bonus pour le porteur (plus fort s'il vient du bon jeu)
    'Jeu': lambda g: [dict(o='stat', a=30, h=60), dict(o='stat', a=30, h=60, f=g)],
    'Lig': lambda g: [dict(o='stat', a=20, h=120), dict(o='stat', a=30, h=80, f=g)],
}

def price(c): return max(1, min(7, c))

out = []
for i, (name, rar, typ, game) in enumerate(rows, 1):
    g = GAME.get(game, game); old = C[i]; t = TYPE[typ]
    tags = [club(k) for k, ids in CLUBS.items() if i in ids] + (['stream'] if i in STREAM else [])
    d = dict(id=i, nom=name.split(' — ')[0], g=g, fam=FAM[g], t=t, r=rar, tags=tags)
    if t == 'J':
        (cn, cd, cfx), pas, (da, dh) = P[i]
        c, a, h = old['c'], old['a'], old['h']
        # pas de coût en match : chaque joueur occupe une place du line-up, la puissance dépend de la rareté
        A = a / (a + h); atq = r5(50 + 120 * A) + da
        d.update(k='J', atq=atq, pv=r10(BUDGET[rar] - 4 * atq) + dh,
                 kw=sorted(set(KWMAP[k] for k in old['kw'])), cap=dict(n=cn, cd=cd, fx=cfx), pas=pas)
    else:
        d.update(k='M', prix=price(old['c']))
        if t == 'Club' or i in CLUBFX:
            d.update(m='club', fx=CLUBFX.get(i) or club_fx(i, old))
        elif t in ('Map', 'Lieu') and i in MAPFX:
            d.update(m='map', fx=MAPFX[i])
        elif t in ('Jeu', 'Lig'):
            fam_or_game = g if g != 'Multi' else '*'
            d.update(m='obj', fx=OBJFX[t]('J&' + g))
        elif t == 'Tro':
            fl = next(x['f'] for x in old['fx'] if x['w'] == 'aura')
            d.update(m='obj', fx=[dict(o='stat', a=0, h=150), dict(o='kw', k='taunt'), aura(30, 0, fl)])
        elif t == 'Cast':
            d.update(m='obj', fx=[dict(o='stat', a=20, h=80), aura(20, 60, 'J&CS' if i == 86 else 'J&RTS')])
        else:
            d.update(m='act', fx=merge([x for e in old['fx'] if e['w'] == 'play' and not e.get('if') for x in conv(e)]))
            if not d['fx']: d['fx'] = merge([x for e in old['fx'] for x in conv(e)])
        assert d['fx'], (i, name)
    out.append(d)

# Ajustements à la main (sorts devenus trop forts/faibles une fois convertis)
FIX = {
    173: dict(fx=[heal(120, 'allAlly'), hype(2)]),                  # Team Liquid TI7 : le remontada
    182: dict(fx=[revive(1, 45)], prix=3),                           # Remplaçant
    181: dict(fx=[frz(), hype(1)]),                                  # Pause tactique
    184: dict(fx=[arm(120, 'allAlly')]),                             # Prolongations
    190: dict(fx=[buff(60, 150, 'allAlly')], prix=7),                # Baron Nashor
    140: dict(fx=[dmg(200, 'allEnemy')], prix=7),                    # Le dragon des Worlds
    171: dict(fx=[buff(60, 150, 'allAlly')], prix=7),                # Vitality — la saison record
    136: dict(fx=[exe(500, 300)]),                                   # Worlds 2017 : l'exploit
    146: dict(fx=[exe(450, 300)]),                                   # le hold-up
    81: dict(fx=[cdr(1, 'allAlly')], prix=2),                        # DreamHack
    85: dict(fx=[inc(1)], prix=2),                                   # Twitch
    143: dict(fx=[cdr(2, 'allAlly')], prix=4),                       # EG — TI5
    186: dict(fx=[inc(1), hype(1)], prix=3),                         # Sponsor
    152: dict(fx=[inc(1)], prix=2),                                  # Na'Vi — le premier million
}
byid = {d['id']: d for d in out}
for i, v in FIX.items(): byid[i].update(v)

DMG = 0.8   # échelle des dégâts fixes (capacités, actions, terrains) par rapport aux ATQ
def scale(fx):
    for e in fx:
        if e.get('o') == 'dmg': e['n'] = r10(e['n'] * DMG)
        if e.get('o') == 'exe': e['d'] = r10(e['d'] * DMG)
        if 'fx' in e: scale(e['fx'])
for d in out:
    scale(d['cap']['fx'] if d['k'] == 'J' else d['fx'])
    if d['k'] == 'J': scale(d['pas'])

# ---------- capacités des joueurs : 1 à 3 lignes (capacités + passifs), toutes lançables à chaque tour si prêtes ----------
ATKN = {'CS': 'Tir', 'Val': 'Tir', 'CoD': 'Rafale', 'OW': 'Tir', 'FN': 'Tir', 'Quake': 'Rail', 'Halo': 'Tir', 'R6': 'Tir',
        'LoL': 'Auto-attaque', 'Dota': 'Auto-attaque', 'SC2': 'Assaut', 'BW': 'Assaut', 'WC3': 'Assaut',
        'Smash': 'Smash', 'SF': 'Coup', 'FGC': 'Coup', 'Tekken': 'Coup', 'RL': 'Frappe'}
# supports : pas d'attaque, une capacité d'aide à chaque tour à la place
SUP = {35: ('Protection', [arm(90, 'lowAlly')]), 45: ('Soin', [heal(80, 'lowAlly')]), 109: ('Coaching', [buff(10, 0, 'ally')]),
       127: ('Soin', [heal(90, 'lowAlly')]), 128: ('Soin', [heal(80, 'lowAlly')]), 180: ('Soin', [heal(110, 'lowAlly')]),
       208: ('Arrêt', [arm(90, 'lowAlly')])}
def toab(fx, atq):
    out = []
    for e in fx:
        if e['o'] == 'strike': out.append(dict(o='dmg', n=r10(e['x'] * atq), t=e['t']))
        elif e['o'] == 'duel': out.append(dict(o='duel', n=r10(2 * atq), t='enemy'))
        else: out.append(e)
    return out
for d in out:
    if d['k'] != 'J': continue
    atq, cap = d['atq'], d.pop('cap')
    ab = []
    if d['id'] in SUP:
        n, fx = SUP[d['id']]; ab.append(dict(n=n, cd=1, fx=fx)); d['pv'] += 100
    else:
        ab.append(dict(n=ATKN[d['g']], cd=1, fx=[dmg(atq)], atk=1))
    ab.append(dict(n=cap['n'], cd=cap['cd'], fx=toab(cap['fx'], atq)))
    d['ab'] = ab
    assert len(ab) + len(d['pas']) <= 3, (d['id'], d['nom'])

clubs = {k: CLUB_NAME[k] for k in CLUBS}
names = {d['id']: rows[d['id'] - 1][0] for d in out}
js = ('// Généré par tools/clutch_cartes.py — ne pas modifier à la main.\n'
      '(function (root) {\n  root.CLUTCH_CARDS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
      '  root.CLUTCH_CLUBS = ' + json.dumps(clubs, ensure_ascii=False) + ';\n'
      '})(typeof window !== \'undefined\' ? window : globalThis);\n')
(ROOT / 'js/clutch-data.js').write_text(js, encoding='utf-8')
(ROOT / 'js/clutch-data.json').write_text(json.dumps({'cards': out, 'clubs': clubs}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
import collections
print('ok', len(out), 'cartes', collections.Counter(d.get('m', 'J') for d in out))

# ---------- réglages d'équilibre (simulations) ----------
def abfix(i, k, **kv):
    d = byid[i]; d['ab'][k].update(kv)
abfix(101, 1, fx=[frz(), cdr(1, 'randAlly')])                              # gla1ve
abfix(92, 1, fx=[dmg(200)])                                                # Doublelift
abfix(224, 1, cd=2)                                                        # Bisu
abfix(109, 0, fx=[buff(15, 0, 'ally')])                                    # Boaster
abfix(209, 1, cd=2)                                                        # GarrettG
abfix(127, 1, fx=[heal(150, 'allAlly')])                                   # N0tail
abfix(217, 1, cd=2)                                                        # Hungrybox
abfix(219, 1, fx=[frz(), dmg(200)])                                        # Arslan Ash
byid[133]['pv'] += 100                                                     # Justin Wong
abfix(45, 0, fx=[heal(100, 'lowAlly')])                                    # KuroKy
abfix(104, 1, cd=2)                                                        # Ceb
abfix(116, 1, fx=[dmg(160), hype(2)])                                      # Ninja
abfix(94, 1, fx=[buffper(40, 0, 'J&LoL')])                                 # Ruler
abfix(175, 1, fx=[dmg(200), hype(2)])                                      # Gotaga
js = ('// Généré par tools/clutch_cartes.py — ne pas modifier à la main.\n'
      '(function (root) {\n  root.CLUTCH_CARDS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
      '  root.CLUTCH_CLUBS = ' + json.dumps(clubs, ensure_ascii=False) + ';\n'
      '})(typeof window !== \'undefined\' ? window : globalThis);\n')
(ROOT / 'js/clutch-data.js').write_text(js, encoding='utf-8')
(ROOT / 'js/clutch-data.json').write_text(json.dumps({'cards': out, 'clubs': clubs}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
# second passage (simulations avec la boutique aléatoire)
abfix(35, 0, fx=[arm(130, 'lowAlly')])                                     # Mikyx
abfix(45, 0, fx=[heal(140, 'lowAlly')])                                    # KuroKy
abfix(127, 0, fx=[heal(130, 'lowAlly')])                                   # N0tail
abfix(128, 0, fx=[heal(110, 'lowAlly')])                                   # Puppey
abfix(109, 0, fx=[buff(20, 0, 'ally')]); abfix(109, 1, fx=[buff(40, 0, 'allAlly')])   # Boaster
abfix(224, 1, fx=[kw('shield'), dmg(220)]); byid[224]['pv'] += 100         # Bisu
abfix(106, 1, fx=[dmg(320)])                                               # cNed
abfix(94, 1, fx=[dmg(150), buff(20, 0, 'self')])                           # Ruler
abfix(177, 1, fx=[dmg(320)])                                               # ZywOo
js = ('// Généré par tools/clutch_cartes.py — ne pas modifier à la main.\n'
      '(function (root) {\n  root.CLUTCH_CARDS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
      '  root.CLUTCH_CLUBS = ' + json.dumps(clubs, ensure_ascii=False) + ';\n'
      '})(typeof window !== \'undefined\' ? window : globalThis);\n')
(ROOT / 'js/clutch-data.js').write_text(js, encoding='utf-8')
(ROOT / 'js/clutch-data.json').write_text(json.dumps({'cards': out, 'clubs': clubs}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

# ---------- améliorations de boutique (équipement) : une capacité ou un passif à poser sur un joueur ----------
def P_(w, **k): return dict(w=w, **k)
UPG = [
    # id, nom, rareté, prix, icône, capacité (nom, recharge, effets) ou passif
    (1001, 'Casque pro', 'C', 3, 'casque', None, P_('stat', a=0, h=150)),
    (1002, 'Souris pro', 'C', 3, 'souris', None, P_('stat', a=25, h=0)),
    (1003, 'Boisson énergisante', 'C', 2, 'boisson', None, P_('start', fx=[heal(60, 'self')])),
    (1004, 'Trousse de soin', 'C', 3, 'trousse', ('Soin d\'équipe', 3, [heal(100, 'allAlly')]), None),
    (1005, 'Grenade', 'C', 3, 'grenade', ('Grenade', 3, [dmg(90, 'allEnemy')]), None),
    (1006, 'Maillot officiel', 'P', 3, 'maillot', None, P_('stat', a=15, h=90)),
    (1007, 'Chaise gaming', 'P', 4, 'chaise', None, P_('start', fx=[arm(50, 'self')])),
    (1008, 'Clavier mécanique', 'P', 4, 'clavier', None, P_('haste')),
    (1009, 'Drone de repérage', 'P', 4, 'drone', ('Repérage', 2, [dmg(160, 'lowEnemy')]), None),
    (1010, 'Mégaphone', 'P', 4, 'megaphone', ('Shotcall', 3, [buff(20, 0, 'allAlly')]), None),
    (1011, 'Écran 360 Hz', 'E', 5, 'ecran', None, P_('kw', k='wind')),
    (1012, 'Garde du corps', 'E', 5, 'garde', None, P_('kw', k='taunt')),
    (1013, 'Régime de champion', 'E', 5, 'regime', None, P_('kw', k='life')),
    (1014, 'Mental d\'acier', 'E', 5, 'mental', None, P_('hurt', a=80, h=0)),
    (1015, 'Fusil de précision', 'E', 5, 'fusil', ('Tir de précision', 3, [dmg(300)]), None),
    (1016, 'Coach personnel', 'E', 5, 'coach', None, P_('start', fx=[hype(1)])),
    (1017, 'Contrat de star', 'L', 7, 'contrat', None, P_('mult', x=2)),
    (1018, 'Trophée de MVP', 'L', 6, 'trophee', None, P_('stat', a=40, h=200)),
    (1019, 'Frappe orbitale', 'L', 7, 'orbitale', ('Frappe orbitale', 4, [dmg(200, 'allEnemy')]), None),
]
UPG += [
    (1020, 'Routine d\'échauffement', 'P', 3, 'routine', None, P_('start', fx=[dict(o='charge', el='own', n=2)])),
    (1021, 'Instinct de tueur', 'E', 5, 'instinct', None, P_('kill', fx=[cdr(5, 'self')])),
]
for i, nom, r, prix, ic, ab, pas in UPG:
    d = dict(id=i, k='U', nom=nom, r=r, prix=prix, ic=ic, g='Multi', fam='MULTI', t='Up', tags=[])
    if ab: d['ab'] = dict(n=ab[0], cd=ab[1], fx=ab[2])
    else: d['pas'] = pas
    out.append(d)

# ---------- v4 : éléments (Aim, Rush, Tactique, Mental, Clutch) et dégâts de départ bas ----------
# Chaque capacité a un élément ; la lancer donne +1 charge de cet élément à l'équipe ; chaque charge ajoute
# +2 aux dégâts / soins / armure des capacités de cet élément (+1 en zone). Les valeurs de base sont donc basses.
def elem_of(fx):
    ops = [e['o'] for e in fx]
    if 'exe' in ops or 'duel' in ops or any(e.get('t') == 'lowEnemy' for e in fx): return 'clutch'
    if any(e['o'] == 'dmg' and (e.get('t') in ('allEnemy', 'all', 'randEnemy') or e.get('times')) for e in fx): return 'rush'
    if any(o in ('freeze', 'cdr', 'buff', 'buffPer', 'silence') for o in ops): return 'tac'
    if any(o in ('heal', 'arm') for o in ops) or any(e['o'] == 'kw' and e['k'] == 'shield' for e in fx): return 'mental'
    if 'dmg' not in ops: return 'tac'
    return 'aim'
S = 0.3
def sc(v): return max(5, r5(v * S))
def scale4(x):
    if isinstance(x, list):
        for y in x: scale4(y)
        return
    o = x.get('o'); w = x.get('w')
    if o in ('dmg', 'duel', 'heal', 'arm') and 'n' in x: x['n'] = sc(x['n'])
    if o == 'exe': x['d'] = sc(x['d'])
    if (o in ('buff', 'buffPer', 'stat') or w in ('aura', 'solo', 'cond', 'hurt', 'stat')) and x.get('a'): x['a'] = sc(x['a'])
    if 'fx' in x: scale4(x['fx'])
EL_FIX = {**{i: 'clutch' for i in (42, 122, 96, 102, 211, 99, 176, 33)},
          **{i: 'rush' for i in (39, 43, 108, 95, 213, 215, 205, 206, 111, 107)},
          **{i: 'tac' for i in (97, 130, 89, 175, 116)}}
for d in out:
    if d['k'] == 'J':
        d['el'] = EL_FIX.get(d['id']) or elem_of(d['ab'][1]['fx'])
        for a in d['ab']:
            a['el'] = d['el']                            # un élément par carte : toutes ses capacités
            scale4(a['fx'])
        scale4(d['pas']); d['atq'] = sc(d['atq'])
        rows_ = len(d['ab']) + len(d['pas'])
        if rows_ < 3 and d['el'] == 'clutch': d['pas'].append(dict(w='kill', fx=[cdr(5, 'self')]))
        elif rows_ < 3 and d['el'] == 'aim' and d['r'] in 'ELSG': d['pas'].append(dict(w='grow', a=3))
        elif rows_ < 3 and d['el'] == 'mental' and d['r'] in 'LSG': d['pas'].append(dict(w='start', fx=[dict(o='charge', el='mental', n=1)]))
    elif d['k'] == 'M': scale4(d['fx'])
    elif d['k'] == 'U':
        if d.get('ab'): scale4(d['ab']['fx'])           # prend l'élément du joueur qui l'équipe
        else: scale4(d['pas'])
# équilibre v4 : les buffs d'équipe se cumulent tout le match → moitié ; N0tail se recharge plus vite
for d in out:
    if d['k'] == 'J':
        for ab_ in d['ab']:
            for e in ab_['fx']:
                if e['o'] == 'buff' and e['t'] == 'allAlly' and e.get('a'): e['a'] = max(5, r5(e['a'] / 2))
byid[180]['ab'][1]['cd'] = 3
print('éléments', collections.Counter(d['el'] for d in out if d['k'] == 'J'))
js = ('// Généré par tools/clutch_cartes.py — ne pas modifier à la main.\n'
      '(function (root) {\n  root.CLUTCH_CARDS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
      '  root.CLUTCH_CLUBS = ' + json.dumps(clubs, ensure_ascii=False) + ';\n'
      '})(typeof window !== \'undefined\' ? window : globalThis);\n')
(ROOT / 'js/clutch-data.js').write_text(js, encoding='utf-8')
(ROOT / 'js/clutch-data.json').write_text(json.dumps({'cards': out, 'clubs': clubs}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
