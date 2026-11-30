# SafeWay — servidor e painel do gestor

## Rodar (3 comandos)

```bash
npm install
npm start
```

O projeto começa **sem nenhuma ocorrência**. O painel só mostra o que os moradores registrarem de verdade.

O terminal mostra o endereço do painel e a **chave do gestor**:

```
Painel do gestor: http://localhost:3001/painel
Chave do gestor (gerada agora; defina GESTOR_KEY para fixar): xxxxxxxxxxxx
```

Abra o endereço, digite a chave e pronto. O painel já vem embutido no servidor.

- Para fixar a chave: `GESTOR_KEY=minha-chave npm start` (no Windows PowerShell: `$env:GESTOR_KEY="minha-chave"; npm start`).

## Se você já rodou o `seed` de uma versão anterior

Aquele comando criava ocorrências fictícias (descrição começando com `[DEMO]`). Para apagar só elas:

```bash
npm run limpar-demo
```

Ocorrências reais não são tocadas.

## Para o painel mostrar ocorrências REAIS

O banco só recebe uma ocorrência quando o app de moradores avisa o servidor. No app:

```jsx
<SafeWayMural api="http://localhost:3001/api" />
```

Sem o prop `api`, o app guarda tudo só no navegador e o painel fica zerado.

## Se o painel ficar em outro endereço (por exemplo, o site publicado)

```
APP_URL="https://seu-site.onrender.com,http://localhost:5173" npm start
```

e no React: `<SafeWayPainel api="https://seu-servidor.onrender.com/api" />`.
Qualquer porta de `localhost` já é aceita sem configurar nada.

## Se você mudar o SafeWayPainel.jsx

Gere de novo a página que o servidor entrega:

```bash
npm run build:painel
# se o arquivo estiver em outra pasta:  PAINEL_SRC=../meu-app/src/SafeWayPainel.jsx npm run build:painel
```

## Importante

- **Node:** funciona no Node 18 ou mais novo. No Node 22.5+ usa o SQLite embutido; nos mais antigos usa o `better-sqlite3` (instalado no `npm install`).
- **Hospedagem gratuita (ex.: Render):** o disco é apagado quando o serviço reinicia ou é publicado de novo, então o `safeway.db` se perde. Use disco persistente ou um banco externo.
- **A chave do gestor é provisória.** Para uso real, o gestor precisa de login com perfil e senha.
- Os alertas por email só saem de verdade com `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` e `SMTP_PASS` configurados; sem isso, o servidor imprime os emails no console.
