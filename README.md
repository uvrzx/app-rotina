# Rotina

Programa para Windows que junta rotina, trabalho, vida pessoal, finanças, treino e jogos em um só lugar.
Os dados ficam em um arquivo no seu computador e ele funciona sem internet (só a área de esportes precisa dela).

## Instalar

Abra o `Rotina-Setup-3.5.0.exe` e siga os passos. Para atualizar, instale por cima: seus dados continuam. O instalador não é assinado, então o Windows pode mostrar
"O Windows protegeu o computador": clique em **Mais informações** e depois em **Executar assim mesmo**.

## Primeira vez

Sem dados no computador, o programa abre em um questionário: nome, áreas, horários da semana, hábitos, quadros, objetivos, contas do mês, treinos e times.
As respostas montam tudo. Dá para pular, importar um backup ou refazer depois em **Ajustes**, sem apagar registros.
Quem já usa o programa pode ver isso em **Ajustes > Ver como pessoa nova**: abre outra janela, vazia, que não toca nos seus dados e some ao fechar.

## O que tem

- **Hoje, Agenda, Hábitos e Progresso:** o dia em blocos, com o bloco de agora em destaque.
- **Modo foco:** cronômetro para qualquer bloco ou tarefa. Continua contando ao trocar de tela e avisa no fim.
- **Trabalho e abas próprias:** quadro, lista, calendário, Gantt e tabela.
- **Esportes:** os times que você escolher (busca em 30 ligas) em uma vitrine que roda; ao abrir um time, tabela, números da temporada, jogos e onde costuma passar no Brasil.
- **Treino guiado, em Fitness:** conduz série por série em tela cheia, com descanso, isometria, voz, figura do movimento e registro automático. Encaixa o treino no tempo que você tem. Barra de espaço conclui a série; setas corrigem o número.
- **Vida, Finanças e Quadro Conjunto.**
- Em **Personalizar** você arrasta, redimensiona, tira e põe os blocos de cada página.

## Trazer os dados da versão web

1. Abra a versão web no navegador que você sempre usou e vá em **Ajustes > Exportar**. Se ela não abrir, aperte F12
   nesse mesmo endereço, rode `copy(localStorage.getItem('rotina2026_v1'))` no Console e salve o texto em um arquivo `.json`.
2. No programa, vá em **Ajustes > Importar** e escolha o arquivo.

## Onde ficam os dados

`%APPDATA%\Rotina\rotina.json`, com uma cópia por dia em `backups\` (as 30 mais novas). **Ajustes > Abrir pasta** leva até lá.
Se o arquivo estragar, o programa recupera a cópia mais nova sozinho. Desinstalar não apaga nada disso.

## Atalhos

| Tecla | O que faz |
| --- | --- |
| Ctrl+K | Buscar ou criar |
| Ctrl+Z | Desfazer |
| Ctrl+1 a 9 | Ir para a aba |
| Ctrl+, | Ajustes |

## Mexer no código

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```
git clone https://github.com/uvrzx/app-rotina
cd app-rotina
npm install
npm run dev
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Abre o programa e recarrega a cada alteração |
| `npm run check` | Tipos e lint |
| `npm test` | Testes da lógica |
| `npm run test:e2e` | Testes no programa aberto |
| `npm run dist` | Gera o instalador em `dist/` |
| `npm run dev:web` | Versão web (a mesma interface, publicada na Vercel) |

```
src/main        processo principal: janela, arquivo de dados, bandeja
src/preload     ponte segura entre a janela e o programa
src/shared      contrato da ponte
src/renderer    interface
  core          estado, datas, regras de cada área
  features      uma pasta por área (hoje, foco, rotina, tarefas, pessoal, financas, fitness, treino, jogos, inicio)
  shell         navegação, busca, ajustes
  ui            componentes, arrastar, gráficos
```

Jogos, tabelas, estatísticas e escudos vêm da API pública da ESPN, que não é oficial: se ela mudar, o programa mostra os últimos que buscou.
Ela não informa canais do Brasil. A lista de quem costuma transmitir cada campeonato fica em `features/jogos/teams.ts` (guias de dez/2026) e pode ser mudada na tela do time.
Licenças de terceiros em [resources/LICENCAS.txt](resources/LICENCAS.txt).
