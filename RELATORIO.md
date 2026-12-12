# Relatório — SafeWay: perfis, cadastro de Prefeitura e banco de dados

## 1. Navbar por perfil

| Perfil | O que aparece | O que foi removido |
|---|---|---|
| Usuário comum | Tudo que já existia (Meu bairro, Mapa, Mural, busca, Registrar, filtros, Minhas/Salvos, Perfil) | nada |
| Moderador | Painel de Moderação, Perfil, idioma, tema, sair | Meu bairro, Mapa, Mural, busca, Registrar, filtros, Minhas/Salvos |
| Administrador | igual ao moderador (rótulo "Painel administrativo", com gestão de moderadores) | igual ao moderador |
| Prefeitura | Painel da Prefeitura, Mapa, Mural, busca, filtro de categoria, Perfil, idioma, tema, sair | Meu bairro, Registrar, filtros de cidade/bairro, Minhas/Salvos |

- Cada perfil entra direto na sua tela (moderação, painel da prefeitura ou mapa).
- O perfil de Moderador, Administrador e Prefeitura **não pede cidade nem bairro**; o aviso de email por bairro e "Minhas ocorrências" também saem. A prefeitura mostra cidade e CNPJ (somente leitura).
- As abas também são bloqueadas no código (`ABAS_PERMITIDAS` em `App.jsx`) e as permissões são conferidas **no servidor**.

## 2. Melhorias implementadas

- **Falha de segurança corrigida:** antes, quem se cadastrasse com `admin@gmail.com` ou `prefeitura@safeway.com` virava admin/prefeitura. Agora o perfil vem do banco.
- O painel da prefeitura mostra **somente as ocorrências da cidade dela**; só ela altera a situação, e cada mudança fica em `historico_status`.
- Autor "anônimo" deixa de ser revelado pela API a quem não é dono/moderador (antes bastava abrir o localStorage).
- O formulário de ocorrência só é limpo se o servidor aceitar (não perde o que foi digitado).
- O aviso por email do perfil agora é salvo ao clicar.
- As ocorrências são atualizadas a cada 60 s.

## 3. Cadastro de Prefeitura

Na tela "Cadastre-se" há o botão **Cadastrar Prefeitura** (mesmo estilo dos demais). Campos: nome da prefeitura, CNPJ (máscara e validação dos dígitos), telefone, cidade, email de acesso, senha e confirmação. Não pede data de nascimento nem bairro.
No servidor, em uma transação: cria a cidade (se nova), a `prefeitura` e a conta `usuario` com `tipo_usuario = PREFEITURA` ligada a ela. Recusa CNPJ, email ou cidade já cadastrados (uma prefeitura por cidade, como no modelo).

## 4. Banco de dados

Script: `backend/src/main/resources/db/schema.sql` (executado ao iniciar). As **11 tabelas do modelo ER** foram criadas, com PK, FK e a regra `UNIQUE(id_usuario, id_ocorrencia)` em `confirmacao_ocorrencia`.

Relacionamentos: Cidade 1–N Bairro · Cidade 1–1 Prefeitura · Prefeitura 1–N Usuario · Usuario 1–N Ocorrencia · Categoria 1–N Ocorrencia · Bairro 1–N Ocorrencia · Ocorrencia 1–N Comentario / Confirmacao / Evidencia / Validacao / Historico.

**Em uso pelo projeto hoje:** cidade, bairro, prefeitura, usuario, categoria, ocorrencia, comentario e historico_status.
**Criadas, sem funcionalidade ainda** (como você indicou): confirmacao_ocorrencia, evidencia_ocorrencia, validacao_resolucao.

### Colunas acrescentadas ao modelo (únicas diferenças)
Nenhuma tabela nem relacionamento novo. Só colunas que o front atual já usa e o diagrama não tinha:
- `usuario`: `data_nascimento`, `receber_email`, `cidade_perfil`, `bairro_perfil`; e `tipo_usuario` aceita também `ADMIN` (o projeto já tinha administrador).
- `ocorrencia`: `titulo`, `oculto`, `fonte`, `status_moderacao`. O `status` do modelo guarda a situação (aberta, em análise, em andamento, resolvida).
Se preferir manter o diagrama idêntico, me avise para remover/realocar essas colunas.

### Segurança
Senha com PBKDF2-HMAC-SHA256, sal aleatório e 210 mil iterações (nunca em texto puro). Sessão por token assinado (HS256, 12 h); o perfil é lido do banco a cada requisição. Consultas parametrizadas (sem SQL injection) e validação de todos os campos.

## 5. Como executar
Veja `backend/README.md`: criar o banco (`criar_banco.sql`), `mvn package`, `java -jar target/safeway-backend.jar` com `SAFEWAY_ADMIN_EMAIL`/`SAFEWAY_ADMIN_SENHA`, depois `npm install` e `npm run dev`.
**Importante:** o `node_modules` do zip veio do Windows; rode `npm install` de novo.

## 6. O que foi testado
- Back-end compilado com JDK 21 e testado contra um PostgreSQL 16 real: cadastro, login, hash, CNPJ inválido, cidade duplicada, permissões de cada perfil, prefeitura de outra cidade bloqueada, histórico, exclusão só pelo dono (`backend/tests/teste_api.sh`).
- Front: build do Vite sem erros, sem novos problemas de lint, e teste no navegador do cadastro de prefeitura e do menu resultante.
- **Não testado aqui:** o `mvn package` (sem acesso ao Maven Central neste ambiente). O `pom.xml` usa configuração padrão, mas confirme no seu computador.

## 7. Pendências e sugestões (não implementadas)
- Ocorrências **salvas**, **foto de perfil**, tema e idioma continuam só no navegador (não há tabela no modelo).
- O campo "nome" do formulário de ocorrência é ignorado: a ocorrência usa o nome da conta.
- Imagens ficam no banco como texto (data URL); o ideal é gravar arquivos e guardar o caminho.
- Login com Google ainda é apenas visual.
- Sem recuperação de senha, envio real de emails nem limite de tentativas de login.
- **Sugestão:** aprovar prefeituras (status `PENDENTE` até um administrador confirmar), pois hoje qualquer CNPJ válido cria uma conta de prefeitura ativa.
- Sugestões: senha mínima de 8 caracteres; usar HTTPS e `SAFEWAY_JWT_SECRET` forte em produção; títulos "Cadastre-se"/"Fazer Login" têm baixo contraste (só o de Prefeitura foi corrigido).
- Telas das tabelas sem funcionalidade: confirmar ocorrência, evidências, validação de resolução.


## Correção adicional — Dashboard da Prefeitura

- Comparação de cidade agora ignora acentos, espaços, pontuação e diferenças entre maiúsculas/minúsculas.
- Considera a cidade em `usuario.prefeitura.cidade`, `usuario.cidade` ou `usuario.cidadePerfil`.
- Reconhece os campos de cidade `cidade`, `nomeCidade` e `nome_cidade` nas ocorrências.
- Se uma sessão antiga não trouxer a cidade vinculada, o painel não descarta automaticamente todas as ocorrências.
- Nenhuma regra do banco ou funcionalidade de outros perfis foi alterada.
