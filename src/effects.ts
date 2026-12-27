/** The rendering effects behind the city. All of them run on every page and through the whole film. */
export type Fx = 'noise' | 'normal' | 'gaps' | 'shadows' | 'scatter' | 'mirror' | 'caustics' | 'rim' | 'fog' | 'bloom' | 'tone';
type Entry = { id: Fx; name: string; to: string; at: string; does: string };
export const EFFECTS: Entry[] = [
  { id: 'noise', name: 'Digital noise', at: 'Lazulite', to: '/film?at=36.6', does: 'Layers of random values turn flat orange ground into wind-blown sand.' },
  { id: 'normal', name: 'Normal mapping', at: 'Amity University', to: '/film?at=15.6', does: 'Bricks and window edges bend the light, so flat walls look built by hand.' },
  { id: 'gaps', name: 'Ambient occlusion', at: 'the Lab', to: '/lab', does: 'Narrow gaps between buildings see less of the sky, so they darken.' },
  { id: 'shadows', name: 'Soft shadows', at: 'Work', to: '/work', does: 'The sun casts soft-edged shadows that hold every tower to the ground.' },
  { id: 'scatter', name: 'Subsurface scattering', at: 'Contact', to: '/contact', does: 'Sunlight passes through the trees and lights their leaves from behind.' },
  { id: 'mirror', name: 'Planar reflection', at: 'Home', to: '/', does: 'The city is drawn a second time, upside down, in the water.' },
  { id: 'caustics', name: 'Water caustics', at: 'Banbasa', to: '/film?at=5.8', does: 'Ripples focus the sun into moving lines of light over the stones.' },
  { id: 'rim', name: 'Fresnel rim light', at: 'a project', to: '/work/property', does: 'Surfaces that turn away from you catch a warm edge of light.' },
  { id: 'fog', name: 'Volumetric fog', at: 'Research, with new people', to: '/research', does: 'Each line of sight is stepped through drifting fog. It appears only twice: the morning in Banbasa, and the test on new people in Research.' },
  { id: 'bloom', name: 'Emissive bloom', at: 'Dubai at night', to: '/film?at=74', does: 'After dark, lit windows spill their glow into the air.' },
  { id: 'tone', name: 'ACES tone mapping', at: 'Future Legacy', to: '/film?at=62.5', does: 'A film curve keeps detail in the brightest and darkest parts of every frame.' },
];
/** Read by scene.ts on every frame. `off` holds single effects, for making the comparison pictures. */
export const stageFx = { on: true, off: new Set<Fx>() };
if (import.meta.env.DEV) Object.assign(window, { stageFx });
