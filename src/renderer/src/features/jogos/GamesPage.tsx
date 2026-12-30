import { Showcase } from './Showcase';
import { TeamPage } from './TeamPage';
import { isTeam } from './teams';

export const GamesPage = ({ sub }: { sub: string }) => (isTeam(sub) ? <TeamPage key={sub} id={sub} /> : <Showcase />);
