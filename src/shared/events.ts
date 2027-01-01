/**
 * Sim events (SPEC §2.3/§2.4): emitted by systems, never part of authoritative state or the
 * hash. Packed as fixed-width f64 records so they travel in pooled transferable buffers.
 */

export const EventKind = {
  /** a = formation id, b = nation, (x, y) = position. */
  FormationSpawned: 1,
  /** a = formation id, b = nation, (x, y) = last position. */
  FormationDestroyed: 2,
  /** a = command seq, b = 0, x = y = NaN (global): the command was carried out. */
  CommandApplied: 3,
  /** a = nation, b = 1 when it goes bankrupt / 0 when it recovers (global). */
  Bankruptcy: 4,
  /** a = production row, b = nation; (x, y) = NaN (global). */
  ProductionQueued: 5,
  /** a = template index, b = nation: not enough gold or manpower, or no such template (global). */
  ProductionRejected: 6,
  /** a = formation id, b = nation (0 where none is known), x = why (`RejectReason`, PLAN 4.9a), y = NaN (global). */
  MoveRejected: 7,
  /** a = formation id, b = nation, (x, y) = arrival position. */
  FormationArrived: 8,
  /** a = losing nation, b = capturer, (x, y) = the captured capital (PLAN 1.15). */
  CapitalCaptured: 9,
  /** a = nation, b = new capital city row (0 = a plain cell), (x, y) = new capital. */
  CapitalMoved: 10,
  /** a = nation (global). */
  NationEliminated: 11,
  /** a = attacker, b = defender (global; PLAN 1.16). */
  WarDeclared: 12,
  /** a = attacker, b = defender: dead, self, already at war, truce or puppet pair (global). */
  WarRejected: 13,
  /**
   * a = winning leader, b = losing leader (global); x = `PEACE_BY_TRACK_END` for a peace the historical track's end
   * signs (ROADMAP R86a), else NaN; y = NaN.
   */
  PeaceSigned: 14,
  /** a = nation, b = alliance id (global; PLAN 1.17). */
  AllianceLeft: 15,
  /** a = alliance id, b = last leader (global). */
  AllianceDissolved: 16,
  /** a = alliance id, b = leader (global). */
  UnionFormed: 17,
  /** a = nation, b = alliance id (global). */
  AllianceJoined: 18,
  /** a = puppet, b = overlord (global; PLAN 1.18). */
  PuppetCreated: 19,
  /** a = puppet, b = former overlord: released or left freely (global). */
  PuppetReleased: 20,
  /** a = puppet, b = overlord: loyalty broke, war of independence (global). */
  PuppetRevolt: 21,
  /** a = puppet, b = overlord: annexed by integration (global). */
  PuppetIntegrated: 22,
  /** a = rebel nation, b = former holder, (x, y) = rebel capital (PLAN 1.19). */
  RevoltSpawned: 23,
  /** a = nation, b = revivals left, (x, y) = its new capital (PLAN 1.20). */
  NationRevived: 24,
  /** a = nation (global). */
  NationCollapsed: 25,
  /** a = buff id, b = target (global; PLAN 1.21). */
  BuffGranted: 26,
  /** a = buff id, b = target: expired or removed (global). */
  BuffExpired: 27,
  /** a = Major Battle id, b = nearest city row, (x, y) = battle centre (PLAN 1.23). */
  MajorBattleStarted: 28,
  /** a = Major Battle id, b = winning nation (0 = none), (x, y) = battle centre. */
  MajorBattleEnded: 29,
  /** a = war id, b = the nation whose peace offer was refused (PLAN 1.33b). */
  PeaceRejected: 30,
  /** a = proposer, b = the nation that refused the alliance (PLAN 1.33b). */
  AllianceRejected: 31,
  /** a = annexed nation, b = annexer (global; PLAN 1.36 editor / God). */
  NationAnnexed: 32,
  /** a = city row, b = nation holding it, (x, y) = city (PLAN 1.36 editor, God Mode's Found city); in the history since PLAN 7.33b, its name kept (`History.towns`). */
  CitySpawned: 33,
  /**
   * An element's strength reached 0 (combat, attrition, desertion; PLAN 2.4b): a = element id,
   * b = its unit index, (x, y) = the slot it stood in. In a snapshot b is the `Wreck` its class
   * leaves (`shared/unitLooks`; the view has no unit rules), and only a view that draws elements
   * gets the event.
   */
  ElementDestroyed: 34,
  /**
   * a = nation, b = how many of its formations the economic AI disbanded this month because the
   * treasury could not carry them (global; PLAN 2.13). Each of them also has its
   * `FormationDestroyed`.
   */
  FormationsDisbanded: 35,
  /**
   * Land changed hands without a war and without a new state (PLAN 2.15d): a restless conquest
   * went back to its living core nation, or a God Mode Kill handed land to a core nation, a
   * claimant, a neighbour or the heir. Or a nation died, and what a living nation occupied of
   * its land became that nation's (PLAN 2.16Rf). a = who received it, b = who held it, (x, y) =
   * its middle.
   */
  LandCeded: 36,
  /** a = command seq, b = why (`Refusal`, shared/commands), x = y = NaN (global): the command was not carried out (PLAN 2.17a). */
  CommandRefused: 37,
  /** a = nation, b = tech (index into the scenario's techs): it knows the tech now (global; PLAN 3.1b). */
  TechResearched: 38,
  /** a = formation id, b = nation, (x, y) = where it broke off: with little org it leaves its battle (PLAN 3.5a). */
  FormationRetreated: 39,
  /**
   * A war ended with no peace signed (PLAN 3.12Rn): b, the last of its side, got a bond with a
   * nation of the other side (an overlord at a peace, or a new one when its overlord was annexed)
   * and left it. a = the leader of the side that stayed, b = the nation that left (global).
   */
  WarEnded: 40,
  /**
   * A sea battle ended (PLAN 4.3c): a and b are its two sides, each its first nation and the
   * ships the side lost, as nation + SIDE_SHIPS × ships (`seaSide`, shared/history); (x, y) =
   * where it began.
   */
  SeaBattle: 41,
  /** A nation's submarines raided a bloc's convoys in a month (PLAN 4.4d): a = the raiders' nation, b = the bloc raided; (x, y) = the middle of the zone. */
  ConvoyRaided: 42,
  /** A land formation went aboard its nation's transports (PLAN 4.5a): a = formation, b = nation, (x, y) = the port. */
  FormationEmbarked: 43,
  /** An embarked formation landed (PLAN 4.5a): a = formation, b = nation, (x, y) = where. */
  FormationLanded: 44,
  /** A landing was thrown back (PLAN 4.5b): the sea about it held by an enemy; a = formation, b = the zone's holder, (x, y) = the landing water. */
  LandingRepulsed: 45,
  /** A nation short of money laid up fleets in a month (PLAN 4.6e1): a = nation, b = how many. */
  FleetsLaidUp: 46,
  /** An hour's air fight in an air zone (PLAN 5.3a): a = the zone, b = the aircraft lost in it, both sides; (x, y) = a sortie's place in it. */
  AirBattle: 47,
  /** A strike sortie hit its target (PLAN 5.4b): a = the wing, b = the men, guns and vehicles it took; (x, y) = its target. */
  AirStrike: 48,
  /** A sortie fired on by AA in an hour (PLAN 5.7b): a = the wing, b = its nation; (x, y) = its place. Drawn as flak. */
  FlakFired: 49,
  /** A strike's bombs on a formation (PLAN 5.9): a = the formation hit, b = the wing; (x, y) = the formation's place. Drawn at T3 over its men. */
  StrikeHit: 50,
  /**
   * A month's air war of two nations (PLAN 5.11a, `airMonth`): their fights with losses, each the
   * leader of its side in them; a and b each its nation and the aircraft it lost, as nation +
   * SIDE_SHIPS × aircraft (`seaSide`); (x, y) = its first such fight of the month. Global.
   */
  AirWar: 51,
  /**
   * A month's strikes of a nation on another (PLAN 5.11a): a = the striker; b = the nation struck
   * and the men, guns and vehicles it lost, as nation + SIDE_SHIPS × them; (x, y) = the first.
   */
  AirRaids: 52,
  /** A warhead launched (PLAN 6.2): a = the nation, b = 1 by missile, 0 by bomber; (x, y) = its target. */
  NukeLaunched: 53,
  /** A warhead's bomber stopped short of its target (PLAN 6.2): a = the nation, b = the launch's id; (x, y) = the target. */
  NukeIntercepted: 54,
  /** A warhead burst at its target (PLAN 6.2; its effects PLAN 6.3): a = the nation, b = its yield (1, 2 thermonuclear); (x, y) = where. */
  NukeDetonated: 55,
  /**
   * A warhead's toll (PLAN 6.3a), the strike's history entry (PLAN 6.5a): a = the striker, b = the
   * nation whose land it burst on, its yield and the dead (men and people), packed (`nukeStrike`
   * in shared/history.ts); (x, y) = where it burst.
   */
  NukeCasualties: 56,
  /** An AI's decision to strike (PLAN 6.4b), in the history (PLAN 6.7): a = the nation, b = round(its utility × 1000); (x, y) = the target. */
  NukeDecided: 57,
  /**
   * What a burst destroyed of the forces there (PLAN 7.32b), logged right after its
   * `NukeCasualties`: a = the striker, b = the men, guns and tanks, packed (`nukeToll` in
   * shared/history.ts); (x, y) = where it burst. The history reads it into the strike's row.
   */
  NukeToll: 58,
  /**
   * God Mode's Spawn nation (PLAN 7.33b): a nation set down, not a rising. a = the new nation, b =
   * the nation whose land it took, (x, y) = its capital. A birth in the lives, not a revolt.
   */
  NationSpawned: 59,
  /**
   * A city removed, by God Mode's Raze city or the editor (PLAN 7.33b): a = its definition in the
   * scenario's city list (NO_DEF, sim/scenarioEdit, for a city placed in the game, whose name the
   * history keeps: `History.towns`), b = the nation holding it, (x, y) = where it stood.
   */
  CityRazed: 60,
  /**
   * A holder of warheads lost its last means of delivery (PLAN 7.37b3): its last strategic bomber
   * group, with no missiles, while it holds a warhead it may use. a = the nation, b = the enemy
   * that took the airbase its groups were lost with (0: lost in the air or otherwise); (x, y) =
   * that airbase.
   */
  NukeMeansLost: 61,
  /**
   * A nation learned to build the atomic bomb by its own research (PLAN 7.37i; run 10: Latvia and
   * Lithuania went for the bomb with no word in the game). a = the nation, b = its income's rank
   * among the living nations that day (1: the largest), (x, y) = its capital.
   */
  NuclearPower: 62,
  /**
   * A carrier's wings sank ships (PLAN 7.154a; critic run 17 counted none sunk from the air): a = the carrier's
   * nation, b = the ships, (x, y) = where. Out of a sea battle (a deck wing's own strike, `strikes`) the ships its
   * bombs sank; in one (`navalCombatSystem`) the ships the hour's fire sank, each shared by the damage its wings'
   * bombs did of it (a fraction). Not logged: the headless report sums b (`carrierSunk`).
   */
  CarrierSunk: 63,
  /**
   * A war forced by the player or God (PLAN 7.175a, ADR-780): the bonds that stood in its way,
   * broken in the hour its `WarDeclared` follows. a = the attacker, b = the nation war was
   * declared on, x = NaN (no place: the row is at b's capital), y = the bonds broken, a sum of
   * `Bond`'s bits (a truce ended, an alliance left, a puppet freed).
   */
  BondsBroken: 64,
  /**
   * A guarantee ended because its guarantor and target are at war (PLAN 7.190, ADR-797: a guarantor
   * that declares on its own, or is declared on by it). a = the guarantor, b = the target, x = y = NaN.
   * A pledge of a nation that dies goes with it, told by the death.
   */
  GuaranteeLapsed: 65,
  /**
   * A nation left a war that goes on without it (PLAN 7.190, critic run 25's 1): a bond took it
   * out (`leaveBondedWars`: made a puppet, handed over). a = the nation that left, b = the leader of
   * the side it fought, x = y = NaN. A war that ends so is `WarEnded`.
   */
  WarLeft: 66,
  /**
   * A hero lost (ROADMAP R12, critic run 29's N1: told nowhere but its Overview row): a = its nation,
   * b = its roster row (`World.heroRoster`), (x, y) = where. Not on its nation's death (told by it).
   */
  HeroLost: 67,
  /** A hero back (ROADMAP R12): a = its nation, b = its roster row, (x, y) = where it is raised. */
  HeroReturned: 68,
  /**
   * A default (ROADMAP R7): after COLLAPSE_MONTHS bankrupt months a nation with nothing to fragment
   * has its debts voided, and nothing else happens (a collapse that fragments it is
   * `NationCollapsed`). a = the nation, b = the debt voided, gold rounded, x = y = NaN.
   */
  NationDefaulted: 69,
  /**
   * A player's order over the sea asked for an escort and found no warfleet free (ROADMAP R17d): the
   * transports sail alone. a = the formation ordered, b = its nation, (x, y) = where it stands.
   */
  ConvoyUnescorted: 70,
  /**
   * A land formation idle on ground foreign to it (`foreignTo`) with no way home by land is set
   * on its nation's spawn point at the day start (`repatriationSystem`; ROADMAP R20 tells it).
   * a = the formation, b = its nation, (x, y) = where it stood.
   */
  FormationSentHome: 71,
  /**
   * The player's formations sent home in one day start (`FormationSentHome`, ROADMAP R21d): one
   * event for them all, kept in History and told by one row. a = the nation played, b = how many,
   * (x, y) = its spawn point. None for a nation not played (the AI's are not history).
   */
  FormationsSentHome: 72,
  /**
   * A player's division aboard a convoy still loading, or bound for one, took an order over the sea
   * to another landing and was put on other transports while others stay with its own (ROADMAP
   * R25b, R27c): it leaves its landing, and is told. a = the formation, b = its nation, (x, y) =
   * where it stands.
   */
  LeftLanding: 73,
  /**
   * A player's division at its landing's port had no room on the voyage that sailed: it waits there and
   * goes on the next, the transports coming back for it (ROADMAP R17b, R37a; critic runs 44–45: left
   * untold). a = the formation, b = its nation, (x, y) = where it stands.
   */
  NextVoyage: 74,
  /**
   * A land formation aboard transports that were sunk is lost at sea with them (ROADMAP R38a; critic run 46,
   * R46-B1: a player's division so lost was told "no transports at a port"). Before its FormationDestroyed.
   * a = the formation, b = its nation, (x, y) = where it was.
   */
  LostAtSea: 75,
  /**
   * A division's landing lost its last transport group, destroyed at port or at sea (ROADMAP R39a; critic run 47,
   * R47-B1: told "no transports ... at a port it can reach", false where another group stood idle, and nothing
   * said they were sunk). a = the division, b = its nation, x = 1 when another group was called to its port
   * (the landing goes on), 0 when none could come (the landing is over), y = NaN.
   */
  TransportsSunk: 76,
  /**
   * God Mode's Breakthrough at war (ROADMAP R49a; critic run 51, R51-N4: taken in silence, no mark and no row): a =
   * the nation, b = the city nearest its start (0: none), (x, y) = its start. After its corridor is made.
   */
  GodBreakthrough: 77,
  /**
   * A nation called into a war at its declaration by a bond (ROADMAP R55i; critic run 55, R55-N1: France joined
   * Germany's war on Poland as its guarantor and History said nothing of it). a = the nation, b = the one it stands
   * beside (the leader of its side, or the nation it guarantees), x = NaN, y = why (`JoinedBy`). Logged after its
   * `WarDeclared`, in the same hour. Not the leaders, nor puppets (with their overlords).
   */
  WarJoined: 78,
  /**
   * An event of the historical track that no longer applies (ROADMAP R62b, SPEC §7.7: a party dead, a war already
   * over) was passed over. a = the first nation it names (0: none living by its tag), b = its number in the timeline
   * (from 1), x = NaN, y = why (`Refusal`).
   */
  TrackSkipped: 79,
  /**
   * The historical track ended (ROADMAP R62b, SPEC §7.7): the world goes on by its usual rules. a = 0, b = why
   * (`TrackEnd`), x = y = NaN.
   */
  TrackEnded: 80,
  /**
   * A nation of the historical track born on its date (ROADMAP R62d): a = it, b = the nation that gave it most land,
   * (x, y) = its capital.
   */
  NationBorn: 81,
  /**
   * An event of the historical track applied that has a name (its `note`; ROADMAP R62j1): told in the ticker and the
   * History by that name. a = the event's number in its timeline (1 on), b = the nation it names first, (x, y) = its
   * place: its ring's middle, its point, else that nation's capital.
   */
  TrackEvent: 82,
  /**
   * A bloc's leader aids a nation of neither bloc at war with the other bloc (R67e, ADR-990): a = the giver, b = the
   * aided, x/y = the aided's capital. Monthly while the war lasts; with volunteers, a division queued for the aided.
   */
  BlocAid: 83,
  /**
   * An army is seen gathered at a border (ROADMAP R122, ADR-1107; critic run 73, R73-N2: "a massing is told
   * nowhere"): a = the massing nation, b = the neighbour it masses on, x/y = a point of that border. Once a
   * massing, when `MASS_SEEN` of its men stand there (`massStep`).
   */
  MassingSeen: 84,
  /**
   * A massing that was told of (`MassingSeen`) is over with no war on its target (ROADMAP R129, ADR-1109; critic
   * run 74, R74-N2: 14 of 112 told with no war and no word after): a = the nation, b = the neighbour, x/y = a
   * point of the border where there is one still, else NaN.
   */
  MassingCalledOff: 85,
  /**
   * A world of few nations at peace gives its reason, or a new one (ROADMAP R222, ADR-1149; critic run 90's R90-N2): a,
   * the reason most of its realms share (`PEACE_ORDER`'s index); b, how many realms share it. Told on a day start when
   * the peace line's headline (`peaceHeadline`) is given and differs from the last told since the last war.
   */
  PeaceHeld: 86,
  /** God Mode's giant pancake has come down (ROADMAP R422, `pancake.ts`): a = b = 0; (x, y) = where. */
  PancakeLanded: 87,
  /** It has leapt and come down flat (R422): a = b = 0; (x, y) = where it lies. Not in the log: the page's. */
  PancakeFlopped: 88,
  /** It has sunk away (R422): a = 0, b = its toll, the men and the people (`packPancakeToll`); (x, y) = where it lay. */
  PancakeGone: 89,
  /** God Mode's Halve (ROADMAP R429, `halving.ts`): a = 0, b = what went, the men and the people (`packHalvedToll`); no place. */
  WorldHalved: 90,
  /**
   * A rising of the scenario's start has come, its government is put back or ended, or a power comes to its help or against it
   * (ROADMAP R521, `risings.ts`), told by its headline: a = 1 + twice its row in the scenario's file, one more at its end, and
   * RISING_HELP times the place of the help in its row, from 1; b = the nation that rose, whose government fell, or that comes;
   * (x, y) = where. Before what it did (the people's return, a war), which has rows of its own.
   */
  Rising: 91,
  /**
   * What the peace of the row before it asked of the beaten (ROADMAP R526, `systems/settlement.ts`): a = the province of the most town
   * people it gave up (0: none), b = how many, x = the gold it pays a month, at its income of the day, y = for how many months. Told in the
   * peace's own row.
   */
  PeaceTerms: 92,
  /**
   * What the battle whose end is the row before it cost (ROADMAP R527, `systems/fieldBattles.ts`): a = the nation that won it, b = the one that lost it, x and y = the men
   * their camps lost in it. Told in the battle's own row.
   */
  BattleToll: 93,
  /** A siege goes on (ROADMAP R528, `systems/sieges.ts`): a = the fortress's number (its place in `fortresses.json`, from 1), b = the nation that leads it, at the fortress. */
  SiegeBegan: 94,
  /** A fortress fell to those who besieged it: a = its number, b = the nation that led them and has it now, at the fortress. */
  FortressFell: 95,
  /** Those who besieged a fortress went away, or were driven off: a = its number, b = the nation that led them, at the fortress. */
  SiegeRaised: 96,
  /**
   * Of the siege in the row before it (any of the three): a = the nation whose the fortress was, b = the one that led the siege, x = the days it had gone on, y = the men in the
   * fortress; at its fall those who laid down their arms. Told in the siege's own row.
   */
  SiegeToll: 97,
  /** A power stands by the state that leads a people to its union (ROADMAP R529, `unions.ts`): a = the friend, b = the lead, x = the power it will stand against. */
  FriendStands: 98,
  /** Who kept the states of a people apart was beaten: a = the one, b = the lead, x = the union's number (its place in `unions.json`, from 1). */
  KeeperBeaten: 99,
  /** The lead gave its friend the land it had asked for its help: a = the friend, b = the lead, x = the union's number. */
  FriendPaid: 100,
  /** The lead of a union has its people's name and flag from now on: a = the lead, x = the union's number. */
  UnionNamed: 101,
  /** News of a commander (ROADMAP R553, `commanders.ts`): a = his nation, b = his row in the scenario's file, `CommanderNews.each` times what it is, and `kinds` times that the nation he is a prisoner of; where he is. */
  CommanderNews: 102,
  /** A pledge of the scenario's time is given, or runs out (ROADMAP R555, `pledges.ts`): a = the guarantor, b = the target, x = NaN, y = which (`PledgeNews`). */
  PledgeNews: 103,
  /** An army has an arm of the century from now (ROADMAP R559, `research.ts`): a = its nation, b = the tech's place in the scenario's table times `NewArms.each`, and `first` more when no army had it before; x, y = its capital. */
  NewArms: 104,
} as const;
/** How the b of a `NewArms` counts. */
export const NewArms = { each: 2, first: 1 } as const;
/** What a `PledgeNews` tells. */
export const PledgeNews = { ends: 0, given: 1 } as const;

/** What a `CommanderNews` tells: he comes into service, is taken prisoner, is free again, leaves the service, dies; and how its b counts. */
export const CommanderNews = { comes: 0, taken: 1, free: 2, leaves: 3, dies: 4, kinds: 10, each: 1000 } as const;

/** `Rising`: what a counts the help by. */
export const RISING_HELP = 1000;

/** Why a nation joined a war (`WarJoined`'s y). */
export const JoinedBy = { alliance: 1, guarantee: 2, track: 3, rising: 4, league: 5, friend: 6 } as const;

/** Why the historical track ended (`TrackEnded`'s b; ROADMAP R62b, R62j). */
/** `intervention` (R62j): the first command applied while it runs, a God Mode act, an editor edit or a nation taken. */
/** `free` (R68b): a game started from a year of it to play free (`leaveTrack`). */
/**
 * `PeaceSigned`'s x for a peace the track's end signs (ROADMAP R86a; critic run 71, R71-N1: a God "Make peace" in the
 * replay, signed in the hour its act ends the track, read "…as history's course ended").
 */
export const PEACE_BY_TRACK_END = 1;

export const TrackEnd = { timelineChanged: 1, date: 2, intervention: 3, free: 4 } as const;

/** The bonds a forced war broke (`BondsBroken`'s y; PLAN 7.175a). */
export const Bond = { truce: 1, alliance: 2, puppet: 4 } as const;
export type EventKind = (typeof EventKind)[keyof typeof EventKind];

/** Why a formation's order was refused (`MoveRejected`'s x, PLAN 4.9a). */
export const RejectReason = {
  /** Aboard transports: it takes no order until it lands. */
  Aboard: 1,
  /** No formation of the order's kind (none, a fleet ordered to march, an army to sail), or a target off the map. */
  NotLand: 2,
  /** No way by land that keeps off the ground of nations outside its wars. */
  NoRoute: 3,
  /** A march barred on its way: the next cell became ground closed to it. */
  Barred: 4,
  /** Over the sea: it stands at no port its nation holds. */
  NoPort: 5,
  /** Over the sea: no transports of its nation at that port, standing, with room for it. */
  NoTransports: 6,
  /** Over the sea: no water near the target, or no land of the target's by it. */
  NoLanding: 7,
  /** Over the sea, or a fleet's order: no way over the water (the ice, a shut passage, no lane). */
  NoSeaWay: 8,
  /** A fleet's order to a place that is no water and no port. */
  NotWater: 9,
  /** An air wing's order beyond its range from its base (PLAN 5.1e). */
  OutOfRange: 10,
  /** An air wing's rebase: no airbase of its side and no carrier of its nation there with room for it (PLAN 5.1e). */
  NoBase: 11,
  /** A paradrop (PLAN 5.8u2): no transport wings of its nation, on the ground at an airbase it stands at, can lift it now (or it is in contact). */
  NoAirlift: 12,
  /** The AI's order (PLAN 1.42h, ADR-422): the way there is several times the straight line (`LONG_WAY`). */
  LongWay: 13,
  /** A player's march that met the enemy on its way (ADR-759): cancelled, and the formation stands and fights. */
  Contact: 14,
  /** A player's order over the sea (ROADMAP R20): the landing or the target is the ground of a nation outside its wars. */
  Neutral: 15,
  /** Over the sea (ROADMAP R21b): the port of its nation it stands at is bombed shut. */
  PortShut: 16,
  /** A land formation's order to open sea (ROADMAP R22g, critic run 34, R34-N4): water, and no land of its own near it to go to. */
  OpenSea: 17,
  /**
   * A player's division aboard transports loading for one landing, ordered over the sea to another
   * (ROADMAP R24d, critic run 36, R36-N2): its transports are that landing's, and no others with room
   * are at a port it can reach. Before, `NoTransports`, while it sat aboard transports at the port.
   */
  Loading: 18,
  /**
   * A player's order to transports carrying a landing's divisions or loading for one (ROADMAP R31a,
   * critic run 42, R42-N3: ordered onto the Channel, they stood there with the one aboard for weeks):
   * they sail with the landing.
   */
  Convoy: 19,
  /**
   * A player's division aboard its landing's transports at sea, ordered without the rest of that landing
   * (ROADMAP R33c, ADR-830): a landing at sea is ordered as one (all of its divisions by one click).
   */
  AtSea: 20,
} as const;
export type RejectReason = (typeof RejectReason)[keyof typeof RejectReason];

/** Record layout: [seq, tick, kind, a, b, x, y]. */
export const EVENT_STRIDE = 7;

export interface SimEvent {
  seq: number;
  tick: number;
  kind: EventKind;
  a: number;
  b: number;
  /** NaN for global (non-spatial) events, which are always delivered. */
  x: number;
  y: number;
}

/**
 * Fire events (SPEC §5.2 step 5): one record per volley, emitted by combat into
 * `TickOutputs.fires`. Like the events above they are never state and never hashed.
 * Record layout: [tick, subtick, shooter, target, unit, dmg, x0, y0, x1, y1], shooter and target
 * being element ids and the points their slot poses. In a snapshot the `unit` slot carries the
 * `Weapon` of the shooter's class (`shared/unitLooks`; the view has no unit rules).
 */
/** A fire record (`World.out.fires`): FIRE_STRIDE numbers, by `FireField`. In the sim's records the weapon field is the shooter's unit type, −1 − the type for a torpedo (PLAN 4.7c); the worker sends a `Weapon` there. */
export const FIRE_STRIDE = 10;
export const FireField = { tick: 0, subtick: 1, shooter: 2, target: 3, weapon: 4, dmg: 5, x0: 6, y0: 7, x1: 8, y1: 9 } as const;

/**
 * The fire records of the sim (`World.out.fires`): `length` numbers in `data`, FIRE_STRIDE a
 * record; `length = 0` empties it and keeps the buffer. PLAN 7.1e: a `number[]` emptied each
 * hour gave its buffer back and grew it again from nothing, 0.5 s of combat's 6 in a year of
 * seed 99. Read `data` below `length`, or a copy (`slice`).
 */
export class FireLog {
  data = new Float64Array(FIRE_STRIDE * 256);
  length = 0;
  /**
   * Whether anyone reads the records (ROADMAP R227, ADR-1158): set by the reader, never by the sim. The worker
   * sets it as its subscription draws elements (T1.5 and closer), a headless run to false. While false the
   * systems that fire write no record and work out nothing that only a record needs (the two elements' places
   * of each shot). Not state, and no state hangs on it: the world is the same either way.
   */
  wanted = true;

  push(tick: number, subtick: number, shooter: number, target: number, weapon: number, dmg: number, x0: number, y0: number, x1: number, y1: number): void {
    let d = this.data;
    const i = this.length;
    if (i + FIRE_STRIDE > d.length) {
      d = new Float64Array(2 * d.length);
      d.set(this.data);
      this.data = d;
    }
    d[i] = tick;
    d[i + 1] = subtick;
    d[i + 2] = shooter;
    d[i + 3] = target;
    d[i + 4] = weapon;
    d[i + 5] = dmg;
    d[i + 6] = x0;
    d[i + 7] = y0;
    d[i + 8] = x1;
    d[i + 9] = y1;
    this.length = i + FIRE_STRIDE;
  }

  /** The records as numbers, a copy. */
  slice(): number[] {
    return Array.from(this.data.subarray(0, this.length));
  }
}

export function readEvent(buf: Float64Array, i: number): SimEvent {
  const o = i * EVENT_STRIDE;
  return {
    seq: buf[o]!,
    tick: buf[o + 1]!,
    kind: buf[o + 2]! as EventKind,
    a: buf[o + 3]!,
    b: buf[o + 4]!,
    x: buf[o + 5]!,
    y: buf[o + 6]!,
  };
}
