import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';

const V1 = join(import.meta.dirname, '../fixtures/v1.json');
let app: ElectronApplication | undefined;
let dir: string;
let errors: string[];

async function launch(...flags: string[]): Promise<Page> {
  return open('.page h1', flags);
}
async function open(ready: string, flags: string[] = []): Promise<Page> {
  app = await _electron.launch({
    // Contêiner de CI roda como root, onde o sandbox do Chromium não sobe.
    args: ['.', '--lang=pt-BR', ...flags, ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
    env: { ...process.env, ROTINA_DATA_DIR: dir },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.locator(ready).waitFor();
  return page;
}
/** Fecha como o usuário fecha pelo menu "Sair". */
async function quit() {
  const closing = app?.waitForEvent('close');
  await app?.evaluate(({ app }) => app.quit());
  await closing;
  app = undefined;
}
const saved = () => JSON.parse(readFileSync(join(dir, 'rotina.json'), 'utf8')) as { workTasks: unknown[]; finance: { contas: { data: string }[] } };
const go = (page: Page, route: string) => page.evaluate((r) => { location.hash = r; }, route);

test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'rotina-e2e-'));
  errors = [];
  // Quem já usava o programa: sem dados, ele abriria no questionário inicial.
  writeFileSync(join(dir, 'rotina.json'), JSON.stringify({ version: 4, navConfig: [] }));
});
test.afterEach(async () => { await app?.close(); app = undefined; expect(errors).toEqual([]); });

test('cria, edita, arrasta, desfaz e lembra de tudo depois de fechar', async () => {
  let page = await launch();
  await go(page, 'trabalho');
  await page.getByRole('textbox', { name: 'Nova tarefa' }).fill('Gravar episódio');
  await page.keyboard.press('Enter');
  const card = page.locator('.task-card', { hasText: 'Gravar episódio' });
  await expect(card).toBeVisible();

  await card.locator('h4').hover();
  await page.mouse.down();
  const target = await page.locator('.column[data-status="em_andamento"]').boundingBox();
  if (!target) throw new Error('coluna fora da tela');
  await page.mouse.move(target.x + 80, target.y + 60, { steps: 12 });
  await expect(page.locator('.drag-ghost')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.column[data-status="em_andamento"] .task-card:not(.drag-ghost)')).toHaveCount(1);
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await expect(page.locator('dialog')).toHaveCount(0);

  await card.click();
  await page.getByLabel('Notas').fill('Levar o microfone');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(card).toContainText('Levar o microfone');

  await card.click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(card).toHaveCount(1);

  await quit();
  expect(saved().workTasks).toMatchObject([{ titulo: 'Gravar episódio', status: 'em_andamento', notas: 'Levar o microfone' }]);
  page = await launch();
  await go(page, 'trabalho');
  await expect(page.locator('.column[data-status="em_andamento"] .task-card')).toHaveCount(1);
});

test('importa o backup da versão antiga', async () => {
  const page = await launch();
  await page.keyboard.press('Control+,');
  await page.locator('input[type=file]').setInputFiles(V1);
  await expect(page.getByText('Backup importado')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.rail').getByText('Vida')).toBeVisible();
  await go(page, 'financas');
  await expect(page.locator('[data-block=saldoTotal]')).toContainText('9.043,45');

  await page.keyboard.press('Control+,');
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"nada":1}') });
  await expect(page.getByText('não é um backup do Rotina')).toBeVisible();
});

test('recupera do backup quando o arquivo está estragado', async () => {
  await launch();
  await quit();
  writeFileSync(join(dir, 'rotina.json'), '{"version":2,');
  writeFileSync(join(dir, 'backups/rotina-2026-01-01.json'), readFileSync(V1));
  const page = await launch();
  await expect(page.getByText('Recuperado de: rotina-2026-01-01.json')).toBeVisible();
  await expect(page.locator('.rail').getByText('Vida')).toBeVisible();
  expect(readdirSync(dir).some((f) => f.startsWith('rotina-ilegivel-'))).toBe(true);
});

test('personaliza os blocos: mover, redimensionar, remover e adicionar', async () => {
  const page = await launch();
  const order = () => page.locator('.block:not(.drag-ghost)').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset['block']));
  expect(await order()).toEqual(['agora', 'timeline', 'prazosHoje', 'jogosHoje', 'habitosRapidos', 'progresso', 'atalhos']);
  await page.getByRole('button', { name: 'Personalizar' }).click();
  const jogos = page.locator('[data-block=jogosHoje]');
  await jogos.scrollIntoViewIfNeeded();
  await jogos.locator('.block-grip').hover();
  await page.mouse.down();
  const first = await page.locator('[data-block=prazosHoje]').boundingBox();
  if (!first) throw new Error('bloco fora da tela');
  await page.mouse.move(first.x + 20, first.y + 40, { steps: 15 });
  await page.mouse.up();
  await expect.poll(order).toEqual(['agora', 'timeline', 'jogosHoje', 'prazosHoje', 'habitosRapidos', 'progresso', 'atalhos']);

  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await jogos.locator('.block-resize').focus();
  await page.keyboard.press('ArrowRight');
  await expect(jogos).toHaveAttribute('style', /--span: ?7/);
  // O vizinho desliza por cima da alça enquanto se acomoda.
  // allSettled: um deslize que outro substituiu é cancelado, e isso também é acomodar.
  const settled = () => page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.id === 'flip').map((a) => a.finished)));
  await settled();
  const edge = await jogos.locator('.block-resize').boundingBox();
  if (!edge) throw new Error('alça fora da tela');
  await page.mouse.move(edge.x + 9, edge.y + 40);
  await page.mouse.down();
  await page.mouse.move(edge.x - 300, edge.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect(jogos).not.toHaveAttribute('style', /--span: ?7/);
  await page.keyboard.press('Control+z');
  await expect(jogos).toHaveAttribute('style', /--span: ?7/);
  await page.locator('[data-block=atalhos] .block-remove').click();
  await expect(page.locator('[data-block=atalhos]')).toHaveCount(0);
  await page.locator('.block-gallery button', { hasText: 'Atalhos' }).click();
  await expect(page.locator('[data-block=atalhos]')).toHaveCount(1);
});

test('foco: começa num bloco, segue nas outras áreas e depois de fechar, e conclui', async () => {
  let page = await launch();
  await page.getByRole('button', { name: 'seu nome?' }).click();
  await page.keyboard.type('Lia');
  await page.keyboard.press('Enter');
  await expect(page.locator('.hand')).toContainText('Lia');

  // Um bloco que cobre o dia inteiro garante que existe "agora" a qualquer hora do teste.
  const day = new Date().getDay();
  await quit();
  const data = saved() as unknown as { routine: object[][]; nome: string };
  expect(data.nome).toBe('Lia');
  data.routine[day] = [{ id: 'b1', nome: 'Escrever artigo', hora_inicio: '00:00', hora_fim: '23:59', tag: 'trabalho' }];
  writeFileSync(join(dir, 'rotina.json'), JSON.stringify(data));

  page = await launch();
  const panel = page.locator('.focus');
  await panel.getByRole('button', { name: '25 min' }).click();
  await expect(panel.locator('.count-down')).toHaveText('25:00');
  await page.locator('[data-block=agora]').getByRole('button', { name: 'Iniciar foco' }).click();
  await expect(panel.locator('.count-down')).toHaveText(/^24:5\d$/);
  await go(page, 'trabalho');
  await expect(page.locator('.focus-chip')).toContainText('Escrever artigo');
  await page.getByRole('button', { name: 'Pausar foco' }).click();
  await quit();

  page = await launch();
  await expect(page.locator('.focus .count-down')).toHaveText(/^24:/);
  await page.locator('.focus').getByRole('button', { name: 'Concluir Escrever artigo' }).click();
  await expect(page.locator('.day-bar button')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.focus')).toContainText('Tudo feito por hoje');

  await page.getByRole('button', { name: 'Novo bloco' }).first().click();
  await page.getByRole('textbox', { name: 'Nome' }).fill('Reunião');
  await page.getByLabel('Início').fill('10:00');
  await page.getByRole('button', { name: 'Criar bloco' }).click();
  await expect(page.locator('.form-error')).toContainText('Já existe um bloco nesse horário: Escrever artigo');
});

test('paga conta mensal, registra treino pela busca e abre todas as telas', async () => {
  const page = await launch();
  await go(page, 'financas/contas');
  await page.getByRole('textbox', { name: 'Nova conta' }).fill('Internet');
  await page.getByRole('textbox', { name: 'Valor' }).fill('120,50');
  await page.locator('.quick-add input[type=date]').fill('2027-01-10');
  await page.getByText('Mensal', { exact: true }).click();
  await page.keyboard.press('Enter');
  await page.getByRole('checkbox', { name: 'Concluir Internet' }).first().click();
  await page.getByRole('button', { name: 'Lançar como despesa' }).click();
  await expect(page.getByLabel('Valor (R$)')).toHaveValue('120,5');
  await page.getByRole('button', { name: 'Registrar' }).click();
  await expect.poll(() => saved().finance.contas.map((c) => c.data)).toEqual(['2027-01-10', '2027-02-10']);

  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('flexao de braco');
  await page.keyboard.press('Enter');
  await page.getByLabel('Repetições ou segundos').fill('12');
  await page.getByRole('button', { name: 'Registrar', exact: true }).click();
  await go(page, 'fitness/treinos');
  await expect(page.locator('[data-block=historicoTreino]')).toContainText('3 x 12, peso do corpo');

  for (const route of ['hoje', 'rotina/agenda', 'rotina/habitos', 'rotina/progresso', 'trabalho', 'pessoal/diario', 'pessoal/objetivos', 'pessoal/residencial', 'financas', 'financas/orcamento', 'fitness/medidas', 'jogos', 'quadro', 'nao-existe']) {
    await go(page, route);
    await expect(page.locator('.page h1')).toBeVisible();
  }
});

test('janelas: reabrir a busca, arrastar aba com a cópia visível e desfazer sem fechar', async () => {
  const page = await launch();
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('Control+k');
    await page.keyboard.press('Control+k');
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog')).toHaveCount(0);
  }
  await page.locator('.rail').getByText('Abas').click();
  await page.getByRole('button', { name: 'Nova aba' }).click();
  await page.getByPlaceholder('Nome da aba').fill('Estúdio');
  await page.keyboard.press('Enter');
  const rows = page.locator('.tab-row:not(.drag-ghost)');
  await expect(rows.last()).toContainText('Estúdio');

  await rows.last().locator('[data-drag-handle]').hover();
  await page.mouse.down();
  const first = await rows.first().boundingBox();
  if (!first) throw new Error('aba fora da tela');
  await page.mouse.move(first.x + 20, first.y + 6, { steps: 10 });
  const ghost = await page.locator('dialog .drag-ghost').boundingBox();
  expect(Math.abs((ghost?.y ?? 0) - first.y)).toBeLessThan(40);
  await page.mouse.up();
  await expect(rows.first()).toContainText('Estúdio');

  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await page.getByRole('button', { name: 'Excluir Estúdio' }).click();
  await expect(rows.first()).toContainText('Hoje');
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(rows.first()).toContainText('Estúdio');
});

test('pílulas do topo: criar, arrastar e renomear um quadro', async () => {
  const page = await launch();
  await go(page, 'trabalho');
  const tabs = page.locator('.subnav li');
  await page.getByRole('button', { name: 'Novo board' }).click();
  await page.getByPlaceholder('Novo board: nome').fill('Podcast');
  await page.keyboard.press('Enter');
  await expect(tabs.last()).toContainText('Podcast');
  await expect(page.locator('.hero h1')).toHaveText('Podcast');

  await tabs.last().locator('[data-drag-handle]').hover();
  await page.mouse.down();
  const first = await tabs.first().boundingBox();
  if (!first) throw new Error('pílula fora da tela');
  await page.mouse.move(first.x + 12, first.y + 20, { steps: 12 });
  await page.mouse.up();
  await expect(tabs.first()).toContainText('Podcast');
  await expect(page.locator('.drag-ghost')).toHaveCount(0);

  await page.getByRole('button', { name: 'Opções de Podcast' }).click();
  await page.getByRole('button', { name: 'Renomear', exact: true }).click();
  await page.keyboard.type('Programa');
  await page.keyboard.press('Enter');
  await expect(tabs.first()).toContainText('Programa');
});

test('esportes: roda a vitrine, abre o time com tabela e números e guarda o canal escolhido', async () => {
  const espn = JSON.parse(readFileSync(join(import.meta.dirname, '../fixtures/espn.json'), 'utf8')) as Record<string, unknown>;
  let page = await launch();
  await app?.context().route('https://site.api.espn.com/**', (route) => {
    const url = route.request().url();
    const body = url.includes('nba/standings') ? espn['nba'] : url.includes('eng.1/standings') ? espn['eng'] : url.includes('/statistics') ? espn['nbaStats'] : null;
    return body ? route.fulfill({ json: body }) : route.abort();
  });
  await go(page, 'jogos');
  const front = page.locator('.team-card[data-offset="0"]');
  await expect(front).toHaveAttribute('aria-label', 'Abrir LA Lakers');
  await expect(front.locator('.rank')).toHaveText('2º');
  await page.keyboard.press('ArrowRight');
  await expect(front).toHaveAttribute('aria-label', 'Abrir Cincinnati Bengals');
  await page.getByRole('button', { name: 'Trazer LA Lakers para a frente' }).click();
  await expect(front).toHaveAttribute('aria-label', 'Abrir LA Lakers');

  await front.click();
  await expect(page.locator('.team-hero h1')).toContainText('Lakers');
  await expect(page.locator('.team-hero dl')).toContainText('47,9');
  await expect(page.locator('.standings .is-mine')).toContainText('Lakers');
  await expect(page.locator('.standings tbody tr')).toHaveCount(9);
  await page.getByRole('button', { name: 'Tabela completa (15)' }).click();
  await expect(page.locator('.standings tbody tr')).toHaveCount(15);

  await page.getByRole('button', { name: 'Mudar os canais de NBA' }).click();
  await page.keyboard.type('Meu canal, Outro');
  await page.keyboard.press('Enter');
  await expect(page.locator('.next-game .channels')).toContainText('Meu canal');
  await page.getByRole('button', { name: 'Voltar para os times' }).click();
  await expect(front).toHaveAttribute('aria-label', 'Abrir LA Lakers');

  // Reabre sem internet: tabela e canais vêm do que ficou guardado; o que nunca foi buscado avisa.
  await quit();
  page = await launch();
  await app?.context().route('https://site.api.espn.com/**', (route) => route.abort());
  await go(page, 'jogos/lakers');
  await expect(page.locator('.standings .is-mine')).toContainText('Lakers');
  await expect(page.locator('.next-game .channels')).toContainText('Meu canal');
  await go(page, 'jogos/dodgers');
  await expect(page.locator('.team-grid')).toContainText('Não deu para buscar a tabela');
});

test('times: procura, adiciona, edita, reordena, remove com desfazer e lembra depois de fechar', async () => {
  const espn = JSON.parse(readFileSync(join(import.meta.dirname, '../fixtures/espn.json'), 'utf8')) as Record<string, unknown>;
  let page = await launch();
  await app?.context().route('https://site.api.espn.com/**', (route) => {
    const url = route.request().url();
    const body = url.includes('/bra.1/teams?') ? espn['brTeams'] : url.includes('/nba/teams?') ? espn['nbaTeams'] : null;
    return body ? route.fulfill({ json: body }) : route.abort();
  });
  await go(page, 'jogos');
  const pills = () => page.locator('.subnav li');
  await expect(pills()).toHaveCount(6);

  await page.getByRole('button', { name: 'Adicionar time' }).click();
  const dialog = () => page.getByRole('dialog');
  // O Lakers de fábrica aparece marcado, mesmo vindo da lista da ESPN com outro identificador.
  await dialog().getByLabel('Nome do time').fill('lakers');
  await expect(dialog().getByRole('button', { name: /Los Angeles Lakers/ })).toHaveAttribute('aria-pressed', 'true');
  await dialog().getByLabel('Nome do time').fill('gremio');
  await expect(dialog().locator('.team-option')).toHaveCount(1);
  await dialog().getByRole('button', { name: /Grêmio/ }).click();
  await expect(dialog().getByText('6 times na sua vitrine')).toBeVisible();
  await dialog().getByLabel('Nome do time').fill('xyz');
  await expect(dialog()).toContainText('Nenhum time com esse nome');
  await dialog().getByRole('button', { name: 'Pronto' }).click();
  await expect(dialog()).toHaveCount(0);

  const front = page.locator('.team-card[data-offset="0"]');
  await expect(front).toHaveAttribute('aria-label', 'Abrir Grêmio');
  await front.click();
  await page.getByRole('button', { name: 'Editar Grêmio' }).click();
  await dialog().getByLabel('Nome', { exact: true }).fill('Imortal');
  await dialog().getByLabel('Cor do palco').fill('#ffffff');
  await dialog().getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('.team-hero h1')).toContainText('Imortal');
  await expect(dialog()).toHaveCount(0);

  // Leva o time novo para o começo; "Times" fica sempre na frente.
  const from = await pills().last().boundingBox();
  const to = await pills().nth(1).boundingBox();
  if (!from || !to) throw new Error('pílulas fora da tela');
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 8, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await expect(pills().nth(0)).toContainText('Times');
  await expect(pills().nth(1)).toContainText('Imortal');

  await page.getByRole('button', { name: 'Editar Imortal' }).click();
  await dialog().getByRole('button', { name: 'Remover' }).click();
  await expect(pills()).toHaveCount(6);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(pills()).toHaveCount(7);

  await quit();
  page = await launch();
  await app?.context().route('https://site.api.espn.com/**', (route) => route.abort());
  await go(page, 'jogos');
  await expect(pills().nth(1)).toContainText('Imortal');
  // Sem nenhum time, a vitrine convida a escolher.
  for (let left = 6; left > 0; left--) {
    await pills().nth(1).getByRole('button').first().click();
    await page.getByRole('button', { name: /^Editar / }).click();
    await dialog().getByRole('button', { name: 'Remover' }).click();
    await expect(pills()).toHaveCount(left);
    await expect(dialog()).toHaveCount(0);
  }
  await expect(page.locator('.stage-empty')).toContainText('Quais times você acompanha?');
});

test('primeira vez: o questionário monta o programa e não volta depois', async () => {
  rmSync(join(dir, 'rotina.json'));
  let page = await open('.setup');
  await app?.context().route('https://site.api.espn.com/**', (route) => route.abort());
  const next = () => page.getByRole('button', { name: 'Continuar' }).click();
  const pick = (...names: string[]) => names.reduce((done, name) => done.then(() => page.getByRole('button', { name, exact: true }).click()), Promise.resolve());

  // Recarregar no meio não deixa passar para o programa vazio.
  await page.evaluate(() => { location.hash = 'hoje'; });
  await expect(page.locator('.setup')).toBeVisible();

  await page.getByLabel('Seu nome ou apelido').fill('Ana');
  await next();
  await page.getByRole('button', { name: /^Fitness/ }).click();
  await page.getByRole('button', { name: /^Esportes/ }).click();
  await page.getByRole('button', { name: 'Criar outra área' }).click();
  await page.keyboard.type('Viagem');
  await page.keyboard.press('Enter');
  await next();

  await page.getByRole('button', { name: 'Outro compromisso' }).click();
  await page.keyboard.type('Inglês');
  await page.keyboard.press('Enter');
  await next();
  await expect(page.getByRole('alert')).toHaveText('Escolha os dias de Inglês.');
  await page.locator('.setup-commitment').last().getByTitle('Terça').click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await next();

  await pick('Ler 10 minutos');
  await next();
  await pick('Faculdade');
  await next();
  await page.getByLabel('Objetivo 1').fill('Ler 12 livros');
  await next();
  await page.getByLabel('Conta 1', { exact: true }).fill('Aluguel');
  await next();
  await expect(page.getByRole('alert')).toContainText('nome, valor e um dia');
  await page.getByLabel('Valor da conta 1').fill('1.200,50');
  await page.getByLabel('Dia do vencimento da conta 1').fill('10');
  await next();

  // Treino e times foram pulados, porque essas áreas ficaram de fora.
  await expect(page.locator('.setup h1')).toHaveText('Tudo pronto, Ana');
  await page.getByRole('button', { name: 'Começar a usar' }).click();
  await expect(page.locator('.hero .hand')).toContainText('Ana');
  const areas = page.locator('.rail-item .rail-label');
  await expect(areas).toHaveText(['Hoje', 'Rotina', 'Trabalho', 'Pessoal', 'Finanças', 'Quadro Conjunto', 'Viagem', 'Abas', 'Ajustes']);
  // Não há para onde desfazer: o programa vazio não é um estado da pessoa.
  await page.keyboard.press('Control+z');
  await expect(page.locator('.hero .hand')).toContainText('Ana');
  await go(page, 'financas/contas');
  await expect(page.locator('.page')).toContainText('Aluguel');
  await go(page, 'trabalho');
  await expect(page.locator('.subnav li [data-drag-handle]')).toHaveText(['Faculdade']);

  await quit();
  page = await launch();
  await expect(page.locator('.hero .hand')).toContainText('Ana');
});

test('primeira vez: escolhe um treino guiado e já treina', async () => {
  rmSync(join(dir, 'rotina.json'));
  const page = await open('.setup');
  const next = () => page.getByRole('button', { name: 'Continuar' }).click();
  await next();
  for (const area of ['Trabalho', 'Pessoal', 'Finanças', 'Esportes', 'Quadro Conjunto']) await page.getByRole('button', { name: new RegExp(`^${area}`) }).click();
  await next();
  await page.locator('.setup-commitment', { hasText: 'Treino' }).getByRole('switch').click();
  await next();
  await next();
  await page.getByRole('button', { name: 'Em casa, sem equipamento' }).click();
  await expect(page.getByLabel('Treino de Segunda')).toHaveValue('Corpo todo em casa');
  await expect(page.getByLabel('Treino de Quarta')).toHaveValue('Pernas e abdômen');
  await expect(page.getByLabel('Treino de Terça')).toHaveValue('Descanso');
  await page.getByLabel('Treino de Sexta').fill('Natação');
  await next();
  await page.getByRole('button', { name: 'Começar a usar' }).click();
  await go(page, 'fitness');
  await expect(page.locator('.plan-item')).toHaveText([/Corpo todo em casa.*seg/, /Pernas e abdômen.*qua/]);
  await page.getByRole('button', { name: 'Treinar Corpo todo em casa' }).click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('button', { name: 'Pular aquecimento', exact: true }).click();
  await expect(page.locator('.treino-do h1')).toHaveText('Flexão de braço');
  await expect(page.locator('.treino-do .figure')).toBeVisible();
});

test('ver como pessoa nova: abre outro Rotina vazio sem tocar nos dados daqui', async () => {
  const trials = () => readdirSync(tmpdir()).filter((name) => name.startsWith('rotina-teste-'));
  const before = trials();
  process.env['ELECTRON_DISABLE_SANDBOX'] = '1';
  const page = await launch();
  const mine = readFileSync(join(dir, 'rotina.json'), 'utf8');
  await page.getByRole('button', { name: 'Ajustes' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir', exact: true }).click();
  // O outro programa só cria as pastas dele depois de abrir de verdade.
  await expect.poll(() => trials().filter((name) => !before.includes(name) && readdirSync(join(tmpdir(), name)).includes('Local Storage')).length).toBe(1);
  await expect(page.locator('html')).not.toHaveAttribute('data-trial');
  await quit();
  expect(readFileSync(join(dir, 'rotina.json'), 'utf8')).toBe(mine);
  for (const name of trials()) if (!before.includes(name)) rmSync(join(tmpdir(), name), { recursive: true, force: true, maxRetries: 5 });
});

test('primeira vez: dá para pular ou trazer os dados de outro computador', async () => {
  rmSync(join(dir, 'rotina.json'));
  let page = await open('.setup');
  await page.getByRole('button', { name: 'Configurar depois' }).click();
  await expect(page.locator('.page h1')).toBeVisible();
  await go(page, 'rotina/agenda');
  await expect(page.locator('.page')).toContainText('Acordar');
  await expect(page.locator('.page')).not.toContainText('Trabalho');
  await quit();

  for (const name of readdirSync(dir)) if (name.startsWith('rotina') || name === 'backups') rmSync(join(dir, name), { recursive: true });
  page = await open('.setup');
  await page.locator('input[type=file]').setInputFiles(V1);
  await expect(page.locator('.rail')).toContainText('Vida');
});

test('refazer o questionário mantém a rotina e os registros, e dá para desfazer', async () => {
  writeFileSync(join(dir, 'rotina.json'), readFileSync(V1));
  const page = await launch();
  await page.getByRole('button', { name: 'Ajustes' }).click();
  await page.getByRole('button', { name: 'Refazer' }).click();
  await page.getByLabel('Seu nome ou apelido').fill('Bia');
  const next = () => page.getByRole('button', { name: 'Continuar' }).click();
  await next();
  await page.getByRole('button', { name: /^Fitness/ }).click();
  await next();
  await expect(page.getByLabel('Manter a rotina que já tenho')).toBeChecked();
  while (await page.getByRole('button', { name: 'Continuar' }).count()) await next();
  await page.getByRole('button', { name: 'Aplicar respostas' }).click();
  await expect(page.locator('.hero .hand')).toContainText('Bia');
  await expect(page.locator('.rail')).not.toContainText('Fitness');
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(page.locator('.rail')).toContainText('Fitness');
  await expect.poll(() => saved().workTasks.length).toBe((JSON.parse(readFileSync(V1, 'utf8')) as { workTasks: unknown[] }).workTasks.length);
});

test('treino guiado: programa pronto, séries pela barra de espaço, continua depois de recarregar e registra tudo', async () => {
  // Rotina com um bloco de treino o dia todo: a tela Hoje precisa oferecer o treino.
  const block = { id: 'treino-dia', nome: 'Treino', hora_inicio: '00:00', hora_fim: '23:59', tag: 'treino' };
  writeFileSync(join(dir, 'rotina.json'), JSON.stringify({ version: 4, navConfig: [], routine: Array.from({ length: 7 }, () => [block]) }));
  const page = await launch();
  await go(page, 'fitness');
  await page.getByRole('button', { name: 'Ver modelos prontos' }).click();
  await page.getByRole('button', { name: 'Usar o programa' }).click();
  await expect(page.locator('.plan-item')).toHaveCount(6);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Hoje mostra "Treinar agora" porque todo dia do programa tem ao menos o alongamento.
  await go(page, 'hoje');
  await page.getByRole('button', { name: 'Treinar agora' }).click();
  await expect(page.locator('.treino-start')).toBeVisible();
  await go(page, 'fitness');

  await page.getByRole('button', { name: 'Treinar Força de barra e dips' }).click();
  const time = page.locator('.treino-time b').first();
  await expect(time).toHaveText('53 min');
  await page.getByText('Alternar exercícios').locator('xpath=ancestor::div[1]').getByRole('switch').click();
  await expect(time).toHaveText('41 min');
  await page.getByRole('button', { name: '20 min' }).click();
  expect(Number((await time.innerText()).replace(' min', ''))).toBeLessThanOrEqual(20);
  await expect(page.locator('.treino-start ol')).toContainText('Barra fixa');
  await page.getByRole('button', { name: 'Completo' }).click();
  await page.getByText('Aquecimento', { exact: true }).first().locator('xpath=ancestor::div[1]').getByRole('switch').click();
  await page.getByRole('button', { name: 'Começar' }).click();

  const title = page.locator('.treino-do h1');
  await expect(title).toHaveText('Handstand na parede');
  await page.getByRole('button', { name: 'Pular este' }).click();
  await expect(title).toHaveText('Barra fixa');
  // Depois do clique, seta e espaço são da série, e não do botão que ficou para trás.
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.treino-count strong')).toHaveText('6');
  await page.keyboard.press('Space');
  await expect(page.locator('.tank')).toContainText('Descanso');
  await page.getByRole('button', { name: 'Diminuir' }).click();
  await expect(page.locator('.treino-fix strong')).toHaveText('5');

  // Sai para outra tela e volta pelo atalho; recarregar também não perde a série.
  await page.getByRole('button', { name: 'Voltar ao programa, com o treino aberto' }).click();
  await expect(page.locator('.treino-chip')).toContainText('Descanso');
  await page.reload();
  await page.locator('.treino-chip').click();
  await expect(page.locator('.treino-queue [aria-current]')).toContainText('1/4');
  await page.keyboard.press('Space');
  await expect(title).toHaveText('Barra fixa');
  await page.getByRole('button', { name: 'Pausar treino' }).click();
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await expect(page.locator('.treino-queue [aria-current]')).toContainText('2/4');

  await page.getByRole('button', { name: 'Encerrar' }).click();
  await expect(page.locator('.treino-done')).toContainText('5 · 5');
  await page.getByRole('button', { name: 'Ombro' }).click();
  await page.getByRole('button', { name: 'Salvar treino' }).click();
  await expect(page.locator('.plan-item', { hasText: 'Força de barra e dips' })).toContainText('último hoje');
  const data = () => JSON.parse(readFileSync(join(dir, 'rotina.json'), 'utf8')) as { version: number; fitness: { workouts: { exercicio: string; valores: number[] }[]; sessoes: { dores: string[] }[] }; routineCompletion: Record<string, Record<string, boolean>> };
  await expect.poll(() => data().fitness.sessoes).toMatchObject([{ dores: ['Ombro'] }]);
  expect(data().fitness.workouts).toMatchObject([{ exercicio: 'Barra fixa', valores: [5, 5] }]);
  expect(Object.values(data().routineCompletion)).toEqual([{ 'treino-dia': true }]);
  // Na próxima vez, lembra da dor.
  await page.getByRole('button', { name: 'Treinar Força de barra e dips' }).click();
  await expect(page.locator('.treino-start .notice')).toContainText('ombro');
});

test('treino próprio: monta, treina com carga e desfaz o descarte', async () => {
  const page = await launch();
  await go(page, 'fitness');
  await page.getByRole('button', { name: 'Montar o meu' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nome').fill('Casa');
  const add = dialog.getByLabel('Adicionar exercício');
  for (const nome of ['prancha', 'Flexão de braço', 'Supino com barra']) { await add.fill(nome); await add.press('Enter'); }
  await expect(dialog.locator('.plan-exercise')).toHaveCount(3);
  await expect(dialog.locator('.plan-exercise').first()).toContainText('Prancha');
  await dialog.locator('.plan-exercise').first().getByLabel('Séries').fill('2');
  await dialog.getByRole('button', { name: 'Tirar Flexão de braço' }).click();
  await dialog.getByRole('button', { name: 'Criar treino' }).click();
  await expect(page.locator('.plan-item')).toContainText('2 exercícios');
  await page.getByRole('button', { name: 'Treinar Casa' }).click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('button', { name: 'Pular este' }).click();
  // Exercício fora da biblioteca também conduz, com carga.
  await expect(page.locator('.treino-do h1')).toHaveText('Supino com barra');
  await page.getByLabel('Carga em kg').fill('42,5');
  await page.getByRole('button', { name: /Série feita/ }).click();
  await page.getByRole('button', { name: 'Encerrar' }).click();
  await page.getByRole('button', { name: 'Descartar' }).click();
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar treino' }).click();
  await expect.poll(() => (JSON.parse(readFileSync(join(dir, 'rotina.json'), 'utf8')) as { fitness: { workouts: { carga: number }[] } }).fitness.workouts[0]?.carga).toBe(42.5);
});

test('a tela pode se recarregar, mas não sair do programa', async () => {
  const page = await launch();
  await page.evaluate(() => { document.title = 'antes'; location.reload(); });
  await expect(page).toHaveTitle('Rotina');
  await page.locator('.page h1').waitFor();
  await page.evaluate(() => { location.href = 'https://example.com/'; });
  await page.waitForTimeout(300);
  expect(page.url()).toContain('app://rotina/');
});

test('partida escondida não mostra a janela, mesmo maximizada', async () => {
  writeFileSync(join(dir, 'programa.json'), JSON.stringify({ closeToTray: true, maximized: true }));
  await launch('--escondido');
  expect(await app?.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible())).toBe(false);
});
