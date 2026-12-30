# Rotina

Para quem organiza o dia no Windows ou no navegador. Veja instalação, recursos e uso no [README](README.md).

## Comandos

| Para | Rodar |
|---|---|
| Instalar dependências | `npm install` |
| Abrir o programa ou a versão web | `npm run dev` ou `npm run dev:web` |
| Conferir tipos e estilo | `npm run check` |
| Testar a lógica | `npm test` |

Se os horários dos jogos divergirem no Windows, rode `set "TZ=America/Cuiaba"` no cmd antes de iniciar os testes. É o fuso de `tests/unit/setup.ts`.

## Onde fica

- `src/main/dataFile.ts` cuida do arquivo no disco. Quem entende as versões dos dados é `src/renderer/src/core/state.ts`.
- `src/renderer/src/core/store.ts` liga a tela aos dados e reúne importação, gravação e desfazer.

## Cuidado

**Arquivo do usuário** — `src/main/dataFile.ts`, `src/main/index.ts` e `tests/unit/dataFile.test.ts`

- Aceite só objetos JSON. Grave em arquivo temporário, sincronize e feche antes de renomear para `rotina.json`. Assim uma interrupção não deixa o original pela metade.
- Grave uma versão por vez e mantenha a mais recente na fila. Ao sair, aguarde `flush()` para tentar de novo uma gravação que falhou.
- Antes da primeira gravação do dia local, copie o original se existir. Não substitua a cópia do dia. Guarde as 30 mais novas para poder voltar ao estado anterior.
- Se o original estiver ilegível, renomeie-o para preservar o conteúdo. Se faltar ou estiver ilegível, procure da cópia mais nova à mais antiga até achar um objeto JSON.
- Restaure essa cópia no disco imediatamente e informe a origem. A pessoa pode fechar o programa sem editar nada.

**Versões salvas** — `src/renderer/src/core/state.ts` e `tests/unit/state.test.ts`

- Passe tanto a abertura quanto a importação por `readState`. Recuse arquivos de outro aplicativo e versões futuras. Aproveite os campos válidos quando outros estiverem estragados.
- Na versão 1 (também sem número de versão), preserve os registros e a ordem dos blocos ao acrescentar os novos. Confira com `tests/fixtures/v1.json`.
- Na versão 2, só renove a ordem de Hoje se ainda for a padrão antiga. Acrescente `treinoHoje` no início dos treinos para quem vem das versões 1 e 2.
- No navegador, a primeira abertura depois de uma mudança de versão guarda os dados antigos em `rotina2026_v1_antes_da_v{atual}`, uma vez só e sem substituir. É o caminho de volta. Ao subir o número da versão, confira `tests/unit/store.test.ts`.
- Da versão 3 em diante, respeite inclusive a remoção de blocos. Salvar e abrir de novo deve manter as escolhas da pessoa.

**Programa e navegador**

- Em `src/main/index.ts`, mantenha a tela isolada, sem acesso ao Node, e confira a origem dos pedidos. Só o processo principal deve mexer no arquivo de dados.
- Defina as operações em `src/shared/bridge.ts` e exponha apenas essas funções em `window.rotina` pelo `src/preload/index.ts`. Assim a tela só pede ações previstas.
- Em `src/renderer/src/core/store.ts`, use essa ponte no programa. Sem ela, use `localStorage` com a chave `rotina2026_v1` para continuar encontrando os dados antigos.
- No mesmo arquivo, faça edições com `update` sobre uma cópia. Alterar o original compromete o desfazer, que guarda até 20 estados. Ao receber dados de outra aba, limpe o histórico para não restaurar dados antigos por cima deles.

**Datas e dinheiro** — veja os casos em `tests/unit/logic.test.ts`.

- Use `todayISO`, `parseISO` e `addDays` de `src/renderer/src/core/dates.ts`. Trabalhe com o dia local em `AAAA-MM-DD` para evitar trocar a data por causa do fuso ou do horário de verão.
- Use `parseMoney` e `sum` de `src/renderer/src/core/finance.ts`. Mantenha valores em reais e some em centavos inteiros para evitar erros de arredondamento.

## Pronto quando

- `npm run check` e `npm test` passam, inclusive os testes de leitura dos dados antigos.
- A mudança foi conferida no que afeta. Informe como testou e o que ficou sem verificar.
- A revisão das diferenças mostra só o que foi pedido, sem dados pessoais.
