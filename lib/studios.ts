import { fold } from './mal';

/**
 * Companies that animate. TMDB lists a title's production companies without saying which one drew it: publishers,
 * broadcasters and ad agencies sit in the same list, often first. Only a name here is ever called the animation studio;
 * a title with none simply gets no studio recommendations. Add studios as they are missed.
 */
const STUDIOS = new Set([
  '8bit', 'A-1 Pictures', 'Actas', 'Ajia-do', 'Ajia-do Animation Works', 'Arms', 'Artland', 'Asread', 'Bakken Record', 'Bibury Animation Studios', 'bones', 'Bones Film', "Brain's Base", 'C2C',
  'CloverWorks', 'CoMix Wave Films', 'Connect', 'CygamesPictures', 'David Production', 'Diomedéa', 'Doga Kobo', 'Drive', 'E&H Production', 'EMT Squared', 'Encourage Films', 'ENGI',
  'feel.', 'Felix Film', 'GAINAX', 'Geno Studio', 'GoHands', 'Gonzo', 'Graphinica', 'Hoods Entertainment', 'J.C.STAFF', 'khara', 'Kinema Citrus', 'Kyoto Animation', 'Lapin Track', 'Larx Entertainment', 'Lay-duce',
  'Lerche', 'LIDENFILMS', 'Madhouse', 'Maho Film', 'Manglobe', 'MAPPA', 'Millepensee', 'Nexus', 'Nippon Animation', 'NOMAD', 'NUT', 'OLM', 'Orange', 'P.A. Works', 'P.A.WORKS', 'Passione', 'Pierrot', 'Studio Pierrot', 'Pierrot Films',
  'Polygon Pictures', 'Production I.G', 'Project No.9', 'SANZIGEN', 'Satelight', 'Science SARU', 'Seven Arcs', 'Shaft', 'Shin-Ei Animation', 'Shuka', 'Signal.MD', 'SILVER LINK.', 'Studio 4°C', 'Studio Bind', 'Studio Clutch', 'Studio Colorido',
  'Studio Comet', 'Studio DEEN', 'Studio Elle', 'Studio Ghibli', 'Studio Gokumi', 'Studio Hibari', 'Studio Kai', 'Studio Ponoc', 'SynergySP', 'Sunrise', 'Tatsunoko Production', 'Telecom Animation Film', 'Tezuka Productions', 'TMS Entertainment', 'TNK', 'Toei Animation',
  'Trigger', 'TROYCA', 'TYPHOON GRAPHICS', 'ufotable', 'White Fox', 'WIT STUDIO', 'Xebec', 'Yokohama Animation Laboratory', 'Yumeta Company', 'Zero-G', 'ZEXCS',
].map(fold));

export const isAnimationStudio = (name: string) => STUDIOS.has(fold(name));
