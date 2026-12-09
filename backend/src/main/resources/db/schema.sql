-- =====================================================================
-- SafeWay — esquema lógico em 3FN (PostgreSQL)
-- Baseado em "Modelo_ER_SafeWay_em_3FN". Script idempotente: pode rodar
-- várias vezes (o back-end o executa ao iniciar).
--
-- Colunas marcadas com [EXTRA] NÃO existem no diagrama ER: foram
-- acrescentadas (todas em tabelas já existentes, sem novas tabelas nem
-- relacionamentos) porque o front-end atual já usa esses dados.
-- As tabelas confirmacao_ocorrencia, evidencia_ocorrencia,
-- validacao_resolucao e (parcialmente) historico_status pertencem ao
-- modelo, mas as telas correspondentes ainda não existem no projeto.
-- =====================================================================

CREATE TABLE IF NOT EXISTS cidade (
    id_cidade    SERIAL PRIMARY KEY,
    nome_cidade  VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS bairro (
    id_bairro    SERIAL PRIMARY KEY,
    nome_bairro  VARCHAR(100) NOT NULL,
    id_cidade    INTEGER NOT NULL REFERENCES cidade (id_cidade),
    CONSTRAINT uq_bairro_cidade UNIQUE (nome_bairro, id_cidade)
);

-- Uma prefeitura por cidade (id_cidade UNIQUE), conforme o modelo.
CREATE TABLE IF NOT EXISTS prefeitura (
    id_prefeitura  SERIAL PRIMARY KEY,
    nome           VARCHAR(150) NOT NULL,
    telefone       VARCHAR(20)  NOT NULL,
    cnpj           CHAR(14)     NOT NULL UNIQUE,
    data_cadastro  TIMESTAMP    NOT NULL DEFAULT now(),
    status         VARCHAR(20)  NOT NULL DEFAULT 'ATIVA'
                   CHECK (status IN ('ATIVA', 'PENDENTE', 'INATIVA')),
    id_cidade      INTEGER NOT NULL UNIQUE REFERENCES cidade (id_cidade)
);

CREATE TABLE IF NOT EXISTS usuario (
    id_usuario     SERIAL PRIMARY KEY,
    nome           VARCHAR(150) NOT NULL,
    email          VARCHAR(255) NOT NULL,
    tipo_usuario   VARCHAR(20)  NOT NULL DEFAULT 'USUARIO'
                   CHECK (tipo_usuario IN ('USUARIO', 'MODERADOR', 'PREFEITURA', 'ADMIN')),
    senha_hash     VARCHAR(255) NOT NULL,
    id_prefeitura  INTEGER REFERENCES prefeitura (id_prefeitura),
    -- [EXTRA] dados de perfil que o front já coleta/exibe
    data_nascimento DATE,
    receber_email   BOOLEAN NOT NULL DEFAULT TRUE,
    cidade_perfil   VARCHAR(100),
    bairro_perfil   VARCHAR(100),
    CONSTRAINT ck_prefeitura_vinculo
        CHECK (tipo_usuario <> 'PREFEITURA' OR id_prefeitura IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_usuario_email ON usuario (lower(email));

CREATE TABLE IF NOT EXISTS categoria (
    id_categoria  SERIAL PRIMARY KEY,
    nome          VARCHAR(100) NOT NULL UNIQUE,
    descricao     VARCHAR(255),
    cor           VARCHAR(9)
);

CREATE TABLE IF NOT EXISTS ocorrencia (
    id_ocorrencia   SERIAL PRIMARY KEY,
    id_usuario      INTEGER NOT NULL REFERENCES usuario (id_usuario),
    id_categoria    INTEGER NOT NULL REFERENCES categoria (id_categoria),
    id_bairro       INTEGER NOT NULL REFERENCES bairro (id_bairro),
    descricao       TEXT NOT NULL,
    data_ocorrencia TIMESTAMP NOT NULL DEFAULT now(),
    local_img       TEXT,                       -- imagem anexada (data URL)
    data_cadastro   TIMESTAMP NOT NULL DEFAULT now(),
    latitude        DOUBLE PRECISION NOT NULL CHECK (latitude  BETWEEN -90  AND 90),
    longitude       DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    endereco        VARCHAR(300),
    status          VARCHAR(20) NOT NULL DEFAULT 'aberta'
                    CHECK (status IN ('aberta', 'em_analise', 'em_andamento', 'resolvida')),
    nivel_ocorrencia VARCHAR(20),               -- previsto no modelo; ainda sem uso no front
    -- [EXTRA] campos que o formulário de registro já possui
    titulo           VARCHAR(150) NOT NULL,
    oculto           BOOLEAN NOT NULL DEFAULT FALSE,
    fonte            VARCHAR(255),
    status_moderacao VARCHAR(20) NOT NULL DEFAULT 'Em análise'
                     CHECK (status_moderacao IN ('Em análise', 'Verificada', 'Falsa'))
);
CREATE INDEX IF NOT EXISTS ix_ocorrencia_bairro  ON ocorrencia (id_bairro);
CREATE INDEX IF NOT EXISTS ix_ocorrencia_usuario ON ocorrencia (id_usuario);

CREATE TABLE IF NOT EXISTS comentario (
    id_comentario SERIAL PRIMARY KEY,
    id_usuario    INTEGER NOT NULL REFERENCES usuario (id_usuario),
    id_ocorrencia INTEGER NOT NULL REFERENCES ocorrencia (id_ocorrencia) ON DELETE CASCADE,
    data          TIMESTAMP NOT NULL DEFAULT now(),
    texto         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_comentario_ocorrencia ON comentario (id_ocorrencia);

-- ---- Tabelas do modelo ainda sem funcionalidade no projeto ----------

CREATE TABLE IF NOT EXISTS confirmacao_ocorrencia (
    id_confirmacao   SERIAL PRIMARY KEY,
    id_usuario       INTEGER NOT NULL REFERENCES usuario (id_usuario),
    id_ocorrencia    INTEGER NOT NULL REFERENCES ocorrencia (id_ocorrencia) ON DELETE CASCADE,
    data_confirmacao TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT uq_confirmacao UNIQUE (id_usuario, id_ocorrencia)
);

CREATE TABLE IF NOT EXISTS evidencia_ocorrencia (
    id_evidencia  SERIAL PRIMARY KEY,
    id_usuario    INTEGER NOT NULL REFERENCES usuario (id_usuario),
    id_ocorrencia INTEGER NOT NULL REFERENCES ocorrencia (id_ocorrencia) ON DELETE CASCADE,
    data_envio    TIMESTAMP NOT NULL DEFAULT now(),
    tipo_arquivo  VARCHAR(50),
    arquivo_url   VARCHAR(500) NOT NULL,
    descricao     VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS validacao_resolucao (
    id_validacao   SERIAL PRIMARY KEY,
    id_usuario     INTEGER NOT NULL REFERENCES usuario (id_usuario),
    id_ocorrencia  INTEGER NOT NULL REFERENCES ocorrencia (id_ocorrencia) ON DELETE CASCADE,
    resultado      VARCHAR(30) NOT NULL,
    justificativa  VARCHAR(500),
    data_validacao TIMESTAMP NOT NULL DEFAULT now()
);

-- Usado quando a prefeitura altera a situação de uma ocorrência.
CREATE TABLE IF NOT EXISTS historico_status (
    id_historico    SERIAL PRIMARY KEY,
    id_ocorrencia   INTEGER NOT NULL REFERENCES ocorrencia (id_ocorrencia) ON DELETE CASCADE,
    id_usuario      INTEGER NOT NULL REFERENCES usuario (id_usuario),
    status_anterior VARCHAR(20),
    status_novo     VARCHAR(20) NOT NULL,
    data_alteracao  TIMESTAMP NOT NULL DEFAULT now(),
    justificativa   VARCHAR(500)
);

-- ---- Dados iniciais (as mesmas listas fixas que o front já usa) ------

INSERT INTO categoria (nome, descricao, cor) VALUES
  ('Obras e infraestrutura',  'Buracos, vias, iluminação e obras',        '#f0643c'),
  ('Serviços Urbanos',        'Coleta de lixo, limpeza e serviços',       '#cfcfcf'),
  ('Saúde e Assistência',     'Saúde pública e assistência social',       '#34d399'),
  ('Defesa civil e alertas',  'Alagamentos, riscos e alertas',            '#3b82f6'),
  ('Eventos e Cultura',       'Eventos, interdições e atividades',        '#e5e5e5')
ON CONFLICT (nome) DO NOTHING;

INSERT INTO cidade (nome_cidade) VALUES ('Canoas'), ('Porto Alegre')
ON CONFLICT (nome_cidade) DO NOTHING;

INSERT INTO bairro (nome_bairro, id_cidade)
SELECT b.nome, c.id_cidade
FROM (VALUES ('Canoas', 'Mathias Velho'), ('Canoas', 'Niterói'), ('Canoas', 'Igara'),
             ('Canoas', 'Estância Velha'), ('Canoas', 'Centro'),
             ('Porto Alegre', 'Centro Histórico'), ('Porto Alegre', 'Cidade Baixa')) AS b (cidade, nome)
JOIN cidade c ON c.nome_cidade = b.cidade
ON CONFLICT (nome_bairro, id_cidade) DO NOTHING;
