import type { FeatureCategory } from '@recomendador/contracts';

export type TagKind = 'genre' | 'theme' | 'mode' | 'perspective' | 'keyword';

export interface FeatureDefinition {
  slug: string;
  name: string;
  category: FeatureCategory;
  /** Tags del proveedor que activan esta feature, como `tipo:slug`. */
  tags: `${TagKind}:${string}`[];
}

type Row = [slug: string, name: string, ...tags: `${TagKind}:${string}`[]];

const define = (category: FeatureCategory, rows: Row[]): FeatureDefinition[] =>
  rows.map(([slug, name, ...tags]) => ({ slug, name, category, tags }));

/**
 * Taxonomía propia y su mapeo desde IGDB. Es el archivo que se edita para curar el catálogo:
 * después de tocarlo, `npm run sync -- --remap` recalcula las features sin volver a descargar.
 */
export const FEATURES: FeatureDefinition[] = [
  ...define('GENRE', [
    ['rpg', 'RPG', 'genre:role-playing-rpg'],
    ['action', 'acción', 'theme:action'],
    ['adventure', 'aventura', 'genre:adventure'],
    ['shooter', 'shooter', 'genre:shooter'],
    ['platformer', 'plataformas', 'genre:platform'],
    ['puzzle', 'puzzle', 'genre:puzzle'],
    ['strategy', 'estrategia', 'genre:strategy', 'genre:real-time-strategy-rts', 'genre:turn-based-strategy-tbs'],
    ['simulation', 'simulación', 'genre:simulator'],
    ['sports', 'deportes', 'genre:sport'],
    ['racing', 'carreras', 'genre:racing'],
    ['fighting', 'pelea', 'genre:fighting'],
    ['moba', 'MOBA', 'genre:moba'],
    ['music', 'música', 'genre:music'],
    ['visual-novel', 'novela visual', 'genre:visual-novel'],
    ['card-game', 'cartas', 'genre:card-and-board-game'],
  ]),
  ...define('MECHANIC', [
    ['open-world', 'mundo abierto', 'theme:open-world', 'keyword:open-world'],
    ['exploration', 'exploración', 'keyword:exploration', 'keyword:explorable-world'],
    ['crafting', 'crafteo', 'keyword:crafting', 'keyword:open-world-survival-craft'],
    ['base-building', 'construcción de base', 'keyword:base-building', 'keyword:base-management', 'keyword:city-builder'],
    ['survival', 'supervivencia', 'theme:survival', 'keyword:survival'],
    ['stealth', 'sigilo', 'theme:stealth', 'keyword:stealth', 'keyword:stealth-kill', 'keyword:shadow-stealth', 'keyword:active-stealth'],
    ['sandbox', 'sandbox', 'theme:sandbox', 'keyword:sandbox'],
    ['roguelike', 'roguelike', 'keyword:roguelike', 'keyword:roguelite', 'keyword:rogue-lite'],
    ['procedural', 'generación procedural', 'keyword:procedural-generation', 'keyword:procedurally-generated', 'keyword:randomly-generated-maps', 'keyword:randomly-generated-dungeons', 'keyword:random-level-generation'],
    ['permadeath', 'muerte permanente', 'keyword:permadeath'],
    ['demanding-combat', 'combate exigente', 'keyword:souls-like', 'keyword:soulslike', 'keyword:difficult'],
    ['melee-combat', 'combate cuerpo a cuerpo', 'genre:hack-and-slash-beat-em-up', 'keyword:melee', 'keyword:hack-and-slash'],
    ['turn-based-combat', 'combate por turnos', 'genre:turn-based-strategy-tbs', 'keyword:turn-based-combat', 'keyword:turn-based'],
    ['tactical', 'táctica', 'genre:tactical'],
    ['real-time-strategy', 'estrategia en tiempo real', 'genre:real-time-strategy-rts'],
    ['character-customization', 'personalización del personaje', 'keyword:character-customization', 'keyword:character-creation', 'keyword:customizable-characters'],
    ['choices-matter', 'decisiones con consecuencias', 'keyword:choices-matter', 'keyword:multiple-endings', 'keyword:moral-decisions', 'keyword:dialogue-trees'],
    ['metroidvania', 'metroidvania', 'keyword:metroidvania'],
    ['boss-fights', 'peleas contra jefes', 'keyword:boss-fight', 'keyword:boss-battles'],
    ['loot', 'búsqueda de loot', 'keyword:loot', 'keyword:loot-gathering', 'keyword:looter-shooter'],
    ['deck-building', 'combate con cartas', 'keyword:card-based-combat', 'keyword:card-collection'],
    ['farming', 'vida de granja', 'keyword:farming'],
    ['parkour', 'parkour', 'keyword:parkour', 'keyword:climbing', 'keyword:wall-climbing', 'keyword:first-person-platforming'],
    ['progression', 'progresión del personaje', 'keyword:leveling-up', 'keyword:leveling', 'keyword:skill-tree', 'keyword:skill-points-in-game', 'keyword:rpg-elements'],
    ['party-based', 'manejo de un grupo', 'keyword:party-system', 'keyword:party-based', 'keyword:party-based-combat', 'keyword:party-based-rpg'],
    ['cover-shooting', 'tiroteos con cobertura', 'keyword:cover-system'],
    ['vehicle-combat', 'combate con vehículos', 'keyword:vehicular-combat', 'keyword:vehicle-combat'],
    ['management', 'gestión', 'keyword:management', 'keyword:micromanagement', 'keyword:macromanagement', 'keyword:resource-management', 'keyword:time-management'],
    ['physics', 'física como mecánica', 'keyword:physics-manipulation', 'keyword:environmental-puzzles'],
    ['time-manipulation', 'manipulación del tiempo', 'keyword:time-manipulation', 'keyword:bullet-time'],
    ['collectathon', 'coleccionables', 'keyword:collectathon', 'keyword:collection-marathon'],
    ['tower-defense', 'tower defense', 'keyword:tower-defense'],
    ['bullet-hell', 'bullet hell', 'keyword:bullet-hell'],
    ['story-rich', 'narrativa fuerte', 'keyword:story-rich', 'keyword:narrative', 'keyword:narrative-driven', 'keyword:dynamic-narrative'],
    ['point-and-click', 'point and click', 'genre:point-and-click'],
    ['4x', '4X', 'theme:4x-explore-expand-exploit-and-exterminate'],
  ]),
  ...define('THEME', [
    ['fantasy', 'fantasía', 'theme:fantasy'],
    ['dark-fantasy', 'fantasía oscura', 'keyword:dark-fantasy'],
    ['science-fiction', 'ciencia ficción', 'theme:science-fiction'],
    ['cyberpunk', 'cyberpunk', 'keyword:cyberpunk'],
    ['dystopian', 'distopía', 'keyword:dystopian'],
    ['steampunk', 'steampunk', 'keyword:steampunk'],
    ['noir', 'noir', 'keyword:noir', 'keyword:film-noir', 'keyword:neo-noir'],
    ['superhero', 'superhéroes', 'keyword:superhero'],
    ['vampires', 'vampiros', 'keyword:vampire', 'keyword:vampires', 'keyword:vampirism', 'keyword:vampire-hunter'],
    ['gothic', 'gótico y lovecraftiano', 'keyword:gothic', 'keyword:lovecraftian'],
    ['pirates', 'piratas', 'keyword:pirates', 'keyword:undead-pirates'],
    ['japan', 'samuráis y ninjas', 'keyword:samurai', 'keyword:ninja'],
    ['post-apocalyptic', 'postapocalíptico', 'keyword:post-apocalyptic'],
    ['horror', 'terror', 'theme:horror', 'keyword:survival-horror'],
    ['thriller', 'thriller', 'theme:thriller'],
    ['mystery', 'misterio', 'theme:mystery'],
    ['historical', 'histórico', 'theme:historical'],
    ['medieval', 'medieval', 'keyword:medieval'],
    ['mythology', 'mitología', 'keyword:mythology', 'keyword:norse-mythology', 'keyword:greek-mythology'],
    ['warfare', 'bélico', 'theme:warfare'],
    ['comedy', 'comedia', 'theme:comedy'],
    ['drama', 'drama', 'theme:drama'],
    ['romance', 'romance', 'theme:romance'],
    ['space', 'espacio', 'keyword:space', 'keyword:spaceship', 'keyword:space-battle', 'keyword:space-simulation'],
    ['western', 'western', 'keyword:western'],
    ['zombies', 'zombis', 'keyword:zombies'],
    ['kids', 'para toda la familia', 'theme:kids', 'theme:party'],
  ]),
  ...define('MODE', [
    ['single-player', 'un jugador', 'mode:single-player'],
    ['multiplayer', 'multijugador', 'mode:multiplayer'],
    ['co-op', 'cooperativo', 'mode:co-operative'],
    ['split-screen', 'pantalla dividida', 'mode:split-screen'],
    ['mmo', 'MMO', 'mode:massively-multiplayer-online-mmo'],
    ['battle-royale', 'battle royale', 'mode:battle-royale'],
  ]),
  ...define('VISUAL_STYLE', [
    ['pixel-art', 'pixel art', 'keyword:pixel-art', 'keyword:pixel-graphics'],
    ['cartoon', 'estilo cartoon', 'keyword:cartoony', 'keyword:cartoon-graphics'],
    ['retro', 'estética retro', 'keyword:deliberately-retro', 'keyword:retro'],
    ['hand-drawn', 'dibujado a mano', 'keyword:hand-drawn'],
    ['anime', 'estética anime', 'keyword:anime'],
    ['realistic', 'gráficos realistas', 'keyword:realistic', 'keyword:photorealism'],
    ['stylized', 'visuales estilizados', 'keyword:stylized'],
    ['voxel', 'voxel', 'keyword:voxel'],
  ]),
  ...define('PERSPECTIVE', [
    ['first-person', 'primera persona', 'perspective:first-person'],
    ['third-person', 'tercera persona', 'perspective:third-person'],
    ['isometric', 'vista aérea o isométrica', 'perspective:bird-view-slash-isometric'],
    ['side-view', 'vista lateral', 'perspective:side-view'],
    ['vr', 'realidad virtual', 'perspective:virtual-reality'],
  ]),
];

const featuresByTag = new Map<string, string[]>();
for (const feature of FEATURES) {
  for (const tag of feature.tags) {
    featuresByTag.set(tag, [...(featuresByTag.get(tag) ?? []), feature.slug]);
  }
}

export type ExternalTags = Partial<Record<TagKind, string[]>>;

/** Traduce los tags del proveedor a slugs de nuestras features, sin repetidos. */
export function mapTagsToFeatures(tags: ExternalTags): string[] {
  const slugs = Object.entries(tags).flatMap(([kind, values]) =>
    (values ?? []).flatMap((value) => featuresByTag.get(`${kind}:${value}`) ?? []),
  );
  return [...new Set(slugs)];
}
