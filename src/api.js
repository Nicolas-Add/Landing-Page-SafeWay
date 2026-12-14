// Cliente da API do SafeWay (back-end Java + PostgreSQL).
// Em desenvolvimento o Vite redireciona /api para http://localhost:8080 (ver vite.config.js).
// Em produção, defina VITE_API_URL (ex.: https://api.meusite.com) antes do build.

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const CHAVE_TOKEN = 'sw-token';

export const lerToken = () => {
  try { return localStorage.getItem(CHAVE_TOKEN) || ''; } catch { return ''; }
};
export const salvarToken = (token) => {
  try { token ? localStorage.setItem(CHAVE_TOKEN, token) : localStorage.removeItem(CHAVE_TOKEN); } catch { /* sem armazenamento */ }
};

async function chamar(metodo, caminho, corpo) {
  const cabecalhos = { 'Content-Type': 'application/json' };
  const token = lerToken();
  if (token) cabecalhos.Authorization = `Bearer ${token}`;

  let resposta;
  try {
    resposta = await fetch(`${BASE}/api${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    const erro = new Error('Não foi possível conectar ao servidor. Verifique se o back-end está em execução.');
    erro.rede = true;
    throw erro;
  }

  if (resposta.status === 204) return null;
  let dados = null;
  try { dados = await resposta.json(); } catch { /* resposta sem corpo */ }
  if (!resposta.ok) {
    const erro = new Error(dados?.erro || `Erro ${resposta.status} ao falar com o servidor.`);
    erro.status = resposta.status;
    throw erro;
  }
  return dados;
}

export const api = {
  // autenticação
  registrar: (dados) => chamar('POST', '/auth/registro', dados),
  registrarPrefeitura: (dados) => chamar('POST', '/auth/registro-prefeitura', dados),
  login: (identificador, senha) => chamar('POST', '/auth/login', { identificador, senha }),
  eu: () => chamar('GET', '/auth/me'),
  // usuários
  atualizarPerfil: (dados) => chamar('PUT', '/usuarios/me', dados),
  listarUsuarios: () => chamar('GET', '/usuarios'),
  alterarPapel: (id, papel) => chamar('PUT', `/usuarios/${id}/papel`, { papel }),
  // ocorrências
  listarOcorrencias: () => chamar('GET', '/ocorrencias'),
  criarOcorrencia: (dados) => chamar('POST', '/ocorrencias', dados),
  apagarOcorrencia: (id) => chamar('DELETE', `/ocorrencias/${id}`),
  comentar: (id, texto) => chamar('POST', `/ocorrencias/${id}/comentarios`, { texto }),
  moderar: (id, status) => chamar('PUT', `/ocorrencias/${id}/moderacao`, { status }),
  alterarSituacao: (id, situacao) => chamar('PUT', `/ocorrencias/${id}/situacao`, { situacao }),
};
