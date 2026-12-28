# Rotina

Programa para Windows que junta rotina, trabalho, vida pessoal, finanças, treino e jogos em um só lugar.
Os dados ficam em um arquivo no seu computador e ele funciona sem internet (só a agenda de jogos precisa dela).

## Instalar

Abra `Rotina-Setup-2.0.0.exe` e siga os passos. O instalador não é assinado, então o Windows pode mostrar
"O Windows protegeu o computador": clique em **Mais informações** e depois em **Executar assim mesmo**.

## Trazer os dados da versão web

1. Abra a versão web nova no navegador que você sempre usou e vá em **Ajustes > Exportar**.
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
| Ctrl+B | Mostrar ou esconder o painel |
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
  features      uma pasta por área (hoje, rotina, tarefas, pessoal, financas, fitness, jogos)
  shell         navegação, busca, ajustes
  ui            componentes, arrastar, gráficos
```

Os jogos vêm da API pública da ESPN, que não é oficial: se ela mudar, o programa mostra os últimos que buscou.
Licenças de terceiros em [resources/LICENCAS.txt](resources/LICENCAS.txt).
