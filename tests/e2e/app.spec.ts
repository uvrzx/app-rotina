import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';

const V1 = join(import.meta.dirname, '../fixtures/v1.json');
let app: ElectronApplication | undefined;
let dir: string;
let errors: string[];

async function launch(...flags: string[]): Promise<Page> {
  app = await _electron.launch({
    // Contêiner de CI roda como root, onde o sandbox do Chromium não sobe.
    args: ['.', '--lang=pt-BR', ...flags, ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
    env: { ...process.env, ROTINA_DATA_DIR: dir },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.locator('.page h1').waitFor();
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

test.beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'rotina-e2e-')); errors = []; });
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
  const before = await order();
  await page.getByRole('button', { name: 'Personalizar' }).click();
  const grip = page.locator('[data-block=jogosHoje] .block-grip');
  await grip.hover();
  await page.mouse.down();
  const first = await page.locator('[data-block=progresso]').boundingBox();
  if (!first) throw new Error('bloco fora da tela');
  await page.mouse.move(first.x + 20, first.y + 40, { steps: 15 });
  await page.mouse.up();
  await expect.poll(order).toEqual([before[0], 'jogosHoje', 'progresso', ...before.slice(2).filter((id) => id !== 'jogosHoje')]);

  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  const jogos = page.locator('[data-block=jogosHoje]');
  await jogos.locator('.block-resize').focus();
  await page.keyboard.press('ArrowRight');
  await expect(jogos).toHaveAttribute('style', /--span: ?5/);
  // O vizinho desliza por cima da alça enquanto se acomoda.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const edge = await jogos.locator('.block-resize').boundingBox();
  if (!edge) throw new Error('alça fora da tela');
  await page.mouse.move(edge.x + 9, edge.y + 40);
  await page.mouse.down();
  await page.mouse.move(edge.x + 260, edge.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect(jogos).not.toHaveAttribute('style', /--span: ?5/);
  await page.keyboard.press('Control+z');
  await expect(jogos).toHaveAttribute('style', /--span: ?5/);
  await page.locator('[data-block=atalhos] .block-remove').click();
  await expect(page.locator('[data-block=atalhos]')).toHaveCount(0);
  await page.locator('.block-gallery button', { hasText: 'Atalhos' }).click();
  await expect(page.locator('[data-block=atalhos]')).toHaveCount(1);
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

  for (const route of ['hoje', 'rotina', 'trabalho', 'pessoal/diario', 'pessoal/objetivos', 'pessoal/residencial', 'financas', 'financas/orcamento', 'fitness/medidas', 'jogos', 'quadro', 'nao-existe']) {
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
