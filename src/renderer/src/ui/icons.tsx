import { BookOpen, Briefcase, CircleCheck, Clock, Coffee, Droplets, Dumbbell, Footprints, Goal, Heart, Moon, PersonStanding, Utensils, Volleyball, type LucideIcon } from 'lucide-react';
import type { Hue, Tag } from '../core/types';

const TAG_ICONS: Record<Tag, LucideIcon> = {
  trabalho: Briefcase, estudo: BookOpen, treino: Dumbbell, volei: Volleyball, futsal: Goal, almoco: Utensils, livre: Coffee, sono: Moon,
};
export const tagIcon = (tag: Tag | null): LucideIcon => (tag ? TAG_ICONS[tag] : Clock);

const HABIT_ICONS: [RegExp, LucideIcon, Hue][] = [
  [/água|hidrat/i, Droplets, 'blue'], [/along|mobil|yoga|postura/i, PersonStanding, 'violet'], [/tela|dormir|sono|cama/i, Moon, 'rose'],
  [/ler|leitura|livro|estud/i, BookOpen, 'blue'], [/caminh|corr|passos/i, Footprints, 'violet'], [/boas|grat|medit|orar|oraç/i, Heart, 'gold'],
  [/trein|academ|muscul/i, Dumbbell, 'violet'],
];
/** Ícone e cor pelo nome do hábito, para a pessoa não ter que escolher. */
export function habitLook(name: string): { icon: LucideIcon; hue: Hue } {
  const [, icon, hue] = HABIT_ICONS.find(([words]) => words.test(name)) ?? [null, CircleCheck, 'gold' as const];
  return { icon, hue };
}

export const Tile = ({ icon: Icon, hue }: { icon: LucideIcon; hue: Hue }) => <span className="tile" data-hue={hue}><Icon size={20} /></span>;
