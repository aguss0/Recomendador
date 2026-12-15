/**
 * Catálogo chico, armado a mano, para desarrollar y testear sin credenciales de IGDB.
 * Las features son una curación aproximada y los puntajes son de relleno (todos iguales).
 */
export interface SampleGame {
  slug: string;
  name: string;
  year: number;
  features: string[];
  platforms: string[];
}

const PC = 'win';
const PS4 = 'ps4--1';
const PS5 = 'ps5';
const XONE = 'xboxone';
const SWITCH = 'switch';

export const SAMPLE_PLATFORMS: Record<string, string> = {
  [PC]: 'PC (Microsoft Windows)',
  [PS4]: 'PlayStation 4',
  [PS5]: 'PlayStation 5',
  [XONE]: 'Xbox One',
  [SWITCH]: 'Nintendo Switch',
};

const game = (slug: string, name: string, year: number, platforms: string[], features: string): SampleGame => ({
  slug,
  name,
  year,
  platforms,
  features: features.split(' '),
});

export const SAMPLE_GAMES: SampleGame[] = [
  game('the-witcher-3-wild-hunt', 'The Witcher 3: Wild Hunt', 2015, [PC, PS4, PS5, XONE, SWITCH],
    'rpg adventure action open-world exploration choices-matter melee-combat fantasy dark-fantasy medieval single-player realistic third-person'),
  game('the-elder-scrolls-v-skyrim', 'The Elder Scrolls V: Skyrim', 2011, [PC, PS4, XONE, SWITCH],
    'rpg action open-world exploration crafting character-customization fantasy medieval single-player realistic first-person third-person'),
  game('elden-ring', 'Elden Ring', 2022, [PC, PS4, PS5, XONE],
    'rpg action open-world exploration demanding-combat melee-combat boss-fights character-customization fantasy dark-fantasy single-player co-op realistic third-person'),
  game('dark-souls-iii', 'Dark Souls III', 2016, [PC, PS4, XONE],
    'rpg action exploration demanding-combat melee-combat boss-fights character-customization fantasy dark-fantasy single-player co-op realistic third-person'),
  game('bloodborne', 'Bloodborne', 2015, [PS4],
    'rpg action exploration demanding-combat melee-combat boss-fights character-customization dark-fantasy horror single-player co-op realistic third-person'),
  game('sekiro-shadows-die-twice', 'Sekiro: Shadows Die Twice', 2019, [PC, PS4, XONE],
    'action adventure demanding-combat melee-combat boss-fights stealth historical fantasy single-player realistic third-person'),
  game('dragons-dogma-ii', "Dragon's Dogma II", 2024, [PC, PS5],
    'rpg action open-world exploration melee-combat boss-fights character-customization fantasy medieval single-player realistic third-person'),
  game('kingdom-come-deliverance', 'Kingdom Come: Deliverance', 2018, [PC, PS4, XONE],
    'rpg adventure open-world exploration choices-matter melee-combat historical medieval single-player realistic first-person'),
  game('the-legend-of-zelda-breath-of-the-wild', 'The Legend of Zelda: Breath of the Wild', 2017, [SWITCH],
    'adventure action puzzle open-world exploration melee-combat fantasy single-player stylized third-person'),
  game('horizon-zero-dawn', 'Horizon Zero Dawn', 2017, [PC, PS4],
    'rpg action open-world exploration crafting stealth science-fiction post-apocalyptic single-player realistic third-person'),
  game('god-of-war--1', 'God of War', 2018, [PC, PS4],
    'action adventure melee-combat boss-fights exploration fantasy mythology single-player realistic third-person'),
  game('hollow-knight', 'Hollow Knight', 2017, [PC, PS4, XONE, SWITCH],
    'platformer adventure action metroidvania exploration demanding-combat melee-combat boss-fights fantasy dark-fantasy single-player hand-drawn side-view'),
  game('ori-and-the-will-of-the-wisps', 'Ori and the Will of the Wisps', 2020, [PC, XONE, SWITCH],
    'platformer adventure metroidvania exploration fantasy drama single-player hand-drawn side-view'),
  game('hades--1', 'Hades', 2020, [PC, PS4, PS5, XONE, SWITCH],
    'rpg action roguelike procedural melee-combat boss-fights mythology fantasy single-player hand-drawn isometric'),
  game('dead-cells', 'Dead Cells', 2018, [PC, PS4, XONE, SWITCH],
    'platformer action roguelike procedural permadeath metroidvania demanding-combat melee-combat single-player pixel-art side-view'),
  game('slay-the-spire', 'Slay the Spire', 2019, [PC, PS4, XONE, SWITCH],
    'card-game strategy roguelike procedural permadeath deck-building turn-based-combat fantasy single-player side-view'),
  game('baldurs-gate-3', "Baldur's Gate 3", 2023, [PC, PS5],
    'rpg adventure strategy turn-based-combat tactical choices-matter character-customization exploration fantasy romance single-player co-op realistic isometric'),
  game('divinity-original-sin-ii', 'Divinity: Original Sin II', 2017, [PC, PS4, XONE, SWITCH],
    'rpg strategy turn-based-combat tactical choices-matter character-customization exploration fantasy single-player co-op isometric'),
  game('cyberpunk-2077', 'Cyberpunk 2077', 2020, [PC, PS4, PS5, XONE],
    'rpg action shooter open-world choices-matter character-customization loot science-fiction cyberpunk single-player realistic first-person'),
  game('doom-eternal', 'DOOM Eternal', 2020, [PC, PS4, PS5, XONE, SWITCH],
    'shooter action demanding-combat boss-fights science-fiction horror single-player multiplayer realistic first-person'),
  game('counter-strike-2', 'Counter-Strike 2', 2023, [PC],
    'shooter action tactical warfare multiplayer realistic first-person'),
  game('stardew-valley', 'Stardew Valley', 2016, [PC, PS4, XONE, SWITCH],
    'rpg simulation farming crafting sandbox romance single-player co-op pixel-art isometric'),
  game('terraria', 'Terraria', 2011, [PC, PS4, XONE, SWITCH],
    'adventure action platformer sandbox crafting base-building exploration survival boss-fights fantasy single-player co-op multiplayer pixel-art side-view'),
  game('minecraft', 'Minecraft', 2011, [PC, PS4, XONE, SWITCH],
    'simulation adventure sandbox crafting base-building exploration survival open-world procedural kids single-player co-op multiplayer voxel first-person'),
  game('subnautica', 'Subnautica', 2018, [PC, PS4, XONE, SWITCH],
    'adventure survival crafting base-building exploration open-world science-fiction single-player first-person'),
  game('resident-evil-4--1', 'Resident Evil 4', 2023, [PC, PS4, PS5],
    'shooter adventure action survival horror single-player realistic third-person'),
  game('ea-sports-fc-24', 'EA Sports FC 24', 2023, [PC, PS4, PS5, XONE, SWITCH],
    'sports simulation single-player multiplayer co-op realistic'),
  game('forza-horizon-5', 'Forza Horizon 5', 2021, [PC, XONE],
    'racing sports simulation open-world single-player multiplayer co-op realistic first-person third-person'),
  game('sid-meiers-civilization-vi', "Sid Meier's Civilization VI", 2016, [PC, PS4, XONE, SWITCH],
    'strategy simulation 4x turn-based-combat historical single-player multiplayer isometric'),
  game('portal-2', 'Portal 2', 2011, [PC],
    'puzzle platformer shooter science-fiction comedy single-player co-op realistic first-person'),
];
