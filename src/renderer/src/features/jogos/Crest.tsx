import { useState } from 'react';
import type { Team } from '../../core/types';
import { cx } from '../../ui/kit';

/** Redimensiona no servidor da ESPN: a tabela não precisa baixar 20 imagens de 500 px. */
const url = (path: string, size: number) => `https://a.espncdn.com/combiner/i?img=/i/teamlogos/${path}.png&w=${size * 2}&h=${size * 2}`;

/** Escudo na versão certa para o fundo. Sem internet, mostra a sigla. */
export function Crest({ path, name, size = 32, onDark, className }: { path: string | null; name: string; size?: number; onDark?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false);
  // Alguns escudos não têm versão para fundo escuro.
  const [plain, setPlain] = useState(false);
  if (!path || failed) return <span className={cx('crest crest-text', className)} style={{ '--size': `${size}px` }} aria-hidden>{name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 3).toUpperCase()}</span>;
  const image = (variant: 'dark' | 'light') => (
    <img
      className={`crest-${variant}`} src={url(variant === 'dark' && !plain ? path.replace('/500/', '/500-dark/') : path, size)} alt="" width={size} height={size}
      loading={size > 100 ? undefined : 'lazy'} draggable={false} onError={() => (variant === 'dark' && !plain ? setPlain(true) : setFailed(true))}
    />
  );
  return <span className={cx('crest', className)} style={{ '--size': `${size}px` }}>{image('dark')}{!onDark && image('light')}</span>;
}

export const TeamCrest = ({ team, ...props }: { team: Pick<Team, 'logo' | 'sigla'>; size?: number; onDark?: boolean; className?: string }) =>
  <Crest key={team.logo} path={team.logo} name={team.sigla} {...props} />;
