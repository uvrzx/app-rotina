import { useStore } from '../../core/store';
import { Showcase } from './Showcase';
import { TeamPage } from './TeamPage';

export function GamesPage({ sub }: { sub: string }) {
  const team = useStore().times.find((t) => t.id === sub);
  return team ? <TeamPage key={team.id} team={team} /> : <Showcase />;
}
