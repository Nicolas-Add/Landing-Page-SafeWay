# SafeWay — Back-end (Java + PostgreSQL)

API REST em Java 21 puro (servidor HTTP do JDK), JDBC com pool HikariCP e PostgreSQL.
Dependências: `postgresql`, `HikariCP`, `gson`, `slf4j-simple`.

## 1. PostgreSQL

1. Instale o PostgreSQL 14 ou superior.
2. Crie o usuário e o banco (troque a senha se quiser):

   ```
   psql -U postgres -f backend/db/criar_banco.sql
   ```

As **tabelas são criadas automaticamente** quando o back-end inicia
(`src/main/resources/db/schema.sql`, idempotente), junto com as categorias, as cidades
Canoas/Porto Alegre e os bairros que o front já usava.

## 2. Executar o back-end

Requisitos: JDK 21 e Maven.

```
cd backend
mvn package
java -jar target/safeway-backend.jar
```

Configuração por variáveis de ambiente (todas opcionais, exceto o administrador):

| Variável | Padrão | Uso |
|---|---|---|
| `SAFEWAY_DB_URL` | `jdbc:postgresql://localhost:5432/safeway` | conexão |
| `SAFEWAY_DB_USER` / `SAFEWAY_DB_PASSWORD` | `safeway` / `safeway` | credenciais |
| `SAFEWAY_PORT` | `8080` | porta da API |
| `SAFEWAY_CORS_ORIGIN` | `http://localhost:5173` | origem do front liberada |
| `SAFEWAY_JWT_SECRET` | valor de desenvolvimento | **troque em produção** |
| `SAFEWAY_ADMIN_EMAIL` / `SAFEWAY_ADMIN_SENHA` | vazio | cria a conta ADMIN na 1ª execução |

PowerShell (Windows):

```
$env:SAFEWAY_ADMIN_EMAIL="admin@gmail.com"; $env:SAFEWAY_ADMIN_SENHA="uma-senha-forte"
java -jar target/safeway-backend.jar
```

Linux/macOS: `SAFEWAY_ADMIN_EMAIL=admin@gmail.com SAFEWAY_ADMIN_SENHA=... java -jar target/safeway-backend.jar`

Teste rápido: `http://localhost:8080/api/saude` deve responder `{"ok":true}`.
O script `tests/teste_api.sh` percorre os principais fluxos (precisa de `curl` e `python3`).

## 3. Front-end

Na raiz do projeto: `npm install` e `npm run dev` (http://localhost:5173).
O Vite encaminha `/api` para `http://localhost:8080` (ver `vite.config.js`).
Para publicar, defina `VITE_API_URL` com o endereço da API antes de `npm run build`.

## Endpoints

| Método e rota | Quem acessa |
|---|---|
| `POST /api/auth/registro` | público |
| `POST /api/auth/registro-prefeitura` | público |
| `POST /api/auth/login` · `GET /api/auth/me` | público · logado |
| `PUT /api/usuarios/me` | logado |
| `GET /api/usuarios` · `PUT /api/usuarios/{id}/papel` | administrador |
| `GET /api/ocorrencias` | público (autor oculto não é revelado) |
| `POST /api/ocorrencias` | usuário comum |
| `DELETE /api/ocorrencias/{id}` | dono da ocorrência |
| `POST /api/ocorrencias/{id}/comentarios` | logado |
| `PUT /api/ocorrencias/{id}/moderacao` | moderador e administrador |
| `PUT /api/ocorrencias/{id}/situacao` | prefeitura (só da própria cidade) |
