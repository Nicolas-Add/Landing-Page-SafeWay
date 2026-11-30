// SafeWay — servidor de alertas por email (exemplo funcional)
//
// Fluxo:
//  1) O app envia as preferências do usuário:  PUT  /api/assinaturas
//  2) O app avisa de cada ocorrência nova:     POST /api/ocorrencias
//  3) O servidor acha quem mora/frequenta aquele bairro, confirmou o email
//     e quer aquele tipo de alerta, e manda o email.
//  4) O gestor municipal consulta os indicadores:  GET /api/indicadores
//     (lidos do banco SQLite; exige a chave GESTOR_KEY no cabeçalho x-gestor-key).
//
// Sem SMTP_HOST configurado ele roda em modo teste: imprime os emails no console.
//
// ATENÇÃO (produção): aqui o email vem no corpo da requisição. Em produção,
// valide a sessão do usuário (token/cookie) antes de aceitar PUT /api/assinaturas
// e POST /api/ocorrencias, senão qualquer pessoa pode alterar a assinatura de outra.

import express from "express";
import cors from "cors";
import nodemailer from "nodemailer";
import crypto from "node:crypto";
import fs from "node:fs";
import { REGIOES } from "./regioes.js"; // cidades e bairros atendidos (mesma lista do app)
import path from "node:path";
import { fileURLToPath } from "node:url";

// SQLite: usa o módulo embutido do Node 22.5+; em versões mais antigas cai para o better-sqlite3
// (instalado junto no `npm install`). Assim o servidor sobe em qualquer Node recente.
let Database;
try {
  if (process.env.FORCE_BETTER_SQLITE) throw new Error("forçado");
  ({ DatabaseSync: Database } = await import("node:sqlite"));
} catch {
  try { Database = (await import("better-sqlite3")).default; }
  catch { console.error("Sem SQLite: use Node 22.5+ ou rode `npm install better-sqlite3`."); process.exit(1); }
}

const {
  PORT = 3001,
  APP_URL = "http://localhost:5173",
  API_URL = `http://localhost:${PORT}`,
  SECRET = crypto.randomBytes(16).toString("hex"),
  GESTOR_KEY: GESTOR_KEY_ENV, DB_FILE = "safeway.db",
  SMTP_HOST, SMTP_PORT = 587, SMTP_USER, SMTP_PASS,
  MAIL_FROM = "SafeWay <no-reply@safeway.local>",
} = process.env;
// Sem GESTOR_KEY, gera uma chave aleatória a cada execução (aparece no console ao iniciar).
const GESTOR_KEY = GESTOR_KEY_ENV || crypto.randomBytes(9).toString("base64url");
if (!process.env.SECRET) console.warn("⚠ Defina SECRET: sem ele os links de confirmação param de valer ao reiniciar.");

const CATS = {
  obras: "Obras e infraestrutura", serv: "Serviços Urbanos", saude: "Saúde e Assistência",
  defesa: "Defesa civil e alertas", eventos: "Eventos e Cultura",
};
const MAX_POR_HORA = 5; // limite de emails por pessoa, contra spam
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------- armazenamento ---------- */
// Ocorrências ficam no banco SQLite (safeway.db). As assinaturas de email ainda ficam em data.json.
const sql = new Database(DB_FILE);
sql.exec(`
  CREATE TABLE IF NOT EXISTS ocorrencias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL, cidade TEXT NOT NULL, bairro TEXT NOT NULL,
    descricao TEXT NOT NULL, fonte TEXT NOT NULL DEFAULT '',
    situacao TEXT NOT NULL DEFAULT 'aberta',
    criada_em INTEGER NOT NULL, atualizada_em INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_oc_regiao_data ON ocorrencias (cidade, bairro, criada_em);
`);
const FILE = "data.json";
const db = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
db.subs ||= {};
const save = () => fs.writeFileSync(FILE, JSON.stringify({ subs: db.subs }, null, 1));

/* ---------- email ---------- */
const transporter = SMTP_HOST
  ? nodemailer.createTransport({ host: SMTP_HOST, port: +SMTP_PORT, auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined })
  : null;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const token = (email) => crypto.createHmac("sha256", SECRET).update(email).digest("hex").slice(0, 32);
const tokenOk = (email, t) => {
  const a = Buffer.from(token(email)), b = Buffer.from(String(t || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const link = (rota, email) => `${API_URL}/api/${rota}?e=${encodeURIComponent(email)}&t=${token(email)}`;

async function send(to, subject, html) {
  if (!transporter) { console.log(`\n[MODO TESTE] Para: ${to}\nAssunto: ${subject}\n${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}\n`); return; }
  await transporter.sendMail({ from: MAIL_FROM, to, subject, html });
}

/* ---------- API ---------- */
const app = express();
// APP_URL pode ter várias origens separadas por vírgula. Qualquer porta de localhost também é aceita
// (o Vite, por exemplo, muda de porta quando a 5173 está ocupada).
const ORIGENS = APP_URL.split(",").map((o) => o.trim()).filter(Boolean);
const APP_LINK = ORIGENS[0] || "http://localhost:5173";
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
app.use(cors({ origin: (o, cb) => cb(null, !o || ORIGENS.includes(o) || LOCAL.test(o)) }));
app.use(express.json({ limit: "20kb" }));

// Preferências de alerta do usuário
app.put("/api/assinaturas", async (req, res) => {
  const { email, nome, ativo, bairros, tipos } = req.body || {};
  if (!EMAIL_RE.test(String(email || ""))) return res.status(400).json({ erro: "Email inválido." });
  const lista = (Array.isArray(bairros) ? bairros : []).slice(0, 20)
    .filter((b) => b && typeof b.cidade === "string" && typeof b.bairro === "string")
    .map((b) => ({ cidade: b.cidade.slice(0, 60), bairro: b.bairro.slice(0, 60) }));
  const prev = db.subs[email];
  const sub = {
    email, nome: String(nome || "").slice(0, 80), ativo: !!ativo, bairros: lista,
    tipos: (Array.isArray(tipos) ? tipos : []).filter((t) => t in CATS),
    confirmado: prev ? prev.confirmado : false, enviados: prev ? prev.enviados : [],
  };
  db.subs[email] = sub; save();
  if (sub.ativo && !sub.confirmado && !(prev && prev.pediuConfirmacao)) {
    sub.pediuConfirmacao = true; save();
    await send(email, "Confirme seus alertas do SafeWay",
      `<p>Olá${sub.nome ? ", " + esc(sub.nome) : ""}!</p><p>Para começar a receber alertas dos seus bairros, <a href="${link("confirmar", email)}">confirme este email</a>.</p><p>Se não foi você, ignore esta mensagem.</p>`);
  }
  res.json({ ok: true, confirmado: sub.confirmado });
});

// Nova ocorrência -> dispara os alertas
app.post("/api/ocorrencias", async (req, res) => {
  const { tipo, cidade, bairro, desc, fonte, autorEmail } = req.body || {};
  if (!(tipo in CATS) || !cidade || !bairro || !String(desc || "").trim()) return res.status(400).json({ erro: "Dados da ocorrência incompletos." });
  const post = { tipo, cidade: String(cidade).slice(0, 60), bairro: String(bairro).slice(0, 60), desc: String(desc).slice(0, 500), fonte: String(fonte || "").slice(0, 120), ts: Date.now() };
  post.id = Number(sql.prepare("INSERT INTO ocorrencias (tipo, cidade, bairro, descricao, fonte, criada_em, atualizada_em) VALUES (?,?,?,?,?,?,?)")
    .run(post.tipo, post.cidade, post.bairro, post.desc, post.fonte, post.ts, post.ts).lastInsertRowid);

  const hora = Date.now() - 36e5;
  const alvos = Object.values(db.subs).filter((s) =>
    s.ativo && s.confirmado && s.email !== autorEmail && s.tipos.includes(tipo) &&
    s.bairros.some((b) => b.cidade === post.cidade && b.bairro === post.bairro));

  let enviados = 0;
  for (const s of alvos) {
    s.enviados = s.enviados.filter((t) => t > hora);
    if (s.enviados.length >= MAX_POR_HORA) continue;
    s.enviados.push(Date.now());
    try {
      await send(s.email, `SafeWay: ${CATS[tipo]} em ${post.bairro}`,
        `<h3>${esc(CATS[tipo])} — ${esc(post.bairro)}, ${esc(post.cidade)}</h3>
         <p>${esc(post.desc)}</p>
         <p><small>${post.fonte ? "Fonte: " + esc(post.fonte) : "Ocorrência não verificada."}</small></p>
         <p><a href="${esc(APP_LINK)}">Abrir o mural</a></p>
         <p><small><a href="${link("descadastrar", s.email)}">Parar de receber estes emails</a></small></p>`);
      enviados++;
    } catch (e) { console.error("Falha ao enviar para", s.email, e.message); }
  }
  save();
  res.json({ ok: true, id: post.id, enviados });
});

/* ---------- painel do gestor municipal ---------- */
const SITUACOES = ["aberta", "em_analise", "em_andamento", "resolvida"];
const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;
const sha = (t) => crypto.createHash("sha256").update(String(t)).digest();
const all = (txt, ...a) => sql.prepare(txt).all(...a);

// PRODUÇÃO: troque esta chave única por login de gestor com perfil e senha de verdade.
function gestor(req, res, next) {
  if (!crypto.timingSafeEqual(sha(req.get("x-gestor-key") || ""), sha(GESTOR_KEY))) return res.status(401).json({ erro: "Chave de gestor inválida." });
  next();
}

// Lê os filtros (período, categoria e região) e monta o WHERE. Valores sempre vão como parâmetros.
function filtros(q) {
  const { de, ate } = q;
  const cidade = typeof q.cidade === "string" ? q.cidade : "";
  const bairro = typeof q.bairro === "string" ? q.bairro : "";
  const tipo = typeof q.tipo === "string" ? q.tipo : "";
  if (tipo && !(tipo in CATS)) return { erro: `Categoria inválida. Use: ${Object.keys(CATS).join(", ")}.` };
  if ((de && !DATA_RE.test(de)) || (ate && !DATA_RE.test(ate))) return { erro: "Use datas no formato AAAA-MM-DD." };
  const t0 = de ? Date.parse(`${de}T00:00:00-03:00`) : null;
  const t1 = ate ? Date.parse(`${ate}T23:59:59.999-03:00`) : null;
  if ((de && isNaN(t0)) || (ate && isNaN(t1)) || (t0 !== null && t1 !== null && t0 > t1)) return { erro: "Período inválido." };
  const w = [], p = [];
  if (t0 !== null) { w.push("criada_em >= ?"); p.push(t0); }
  if (t1 !== null) { w.push("criada_em <= ?"); p.push(t1); }
  if (cidade) { w.push("cidade = ?"); p.push(cidade); }
  if (bairro) { w.push("bairro = ?"); p.push(bairro); }
  if (tipo) { w.push("tipo = ?"); p.push(tipo); }
  return { de: de || null, ate: ate || null, cidade, bairro, tipo, w, p };
}

// Indicadores agregados — não expõe autor nem email de ninguém.
app.get("/api/indicadores", gestor, (req, res) => {
  const f = filtros(req.query);
  if (f.erro) return res.status(400).json({ erro: f.erro });
  const W = f.w.length ? "WHERE " + f.w.join(" AND ") : "", p = f.p;

  const cruz = all(`SELECT tipo, situacao, COUNT(*) n FROM ocorrencias ${W} GROUP BY tipo, situacao`, ...p);
  const porSituacao = Object.fromEntries(SITUACOES.map((s) => [s, 0]));
  const porCategoria = Object.entries(CATS).map(([tipo, nome]) => ({ tipo, nome, total: 0, situacoes: Object.fromEntries(SITUACOES.map((s) => [s, 0])) }));
  for (const r of cruz) {
    porSituacao[r.situacao] = (porSituacao[r.situacao] || 0) + r.n;
    const c = porCategoria.find((x) => x.tipo === r.tipo);
    if (c) { c.total += r.n; c.situacoes[r.situacao] = r.n; }
  }
  const total = Object.values(porSituacao).reduce((a, b) => a + b, 0);

  const dias = all(`SELECT strftime('%Y-%m-%d', criada_em/1000, 'unixepoch', '-3 hours') dia, COUNT(*) total, SUM(situacao = 'resolvida') resolvidas
                    FROM ocorrencias ${W} GROUP BY dia ORDER BY dia`, ...p);
  // preenche os dias sem ocorrência com zero, para a linha do gráfico não "pular"
  const hoje = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
  const ini = f.de || (dias[0] && dias[0].dia), fim = f.ate || hoje;
  const evolucao = [];
  if (ini) {
    const mapa = new Map(dias.map((d) => [d.dia, d]));
    for (let t = Date.parse(`${ini}T12:00:00Z`), i = 0; t <= Date.parse(`${fim}T12:00:00Z`) && i < 400; t += 864e5, i++) {
      const dia = new Date(t).toISOString().slice(0, 10), d = mapa.get(dia);
      evolucao.push({ dia, total: d ? d.total : 0, resolvidas: d ? d.resolvidas : 0 });
    }
  }
  const porBairro = all(`SELECT cidade, bairro, COUNT(*) total FROM ocorrencias ${W} GROUP BY cidade, bairro ORDER BY total DESC LIMIT 10`, ...p);
  res.json({
    filtros: { de: f.de, ate: f.ate, cidade: f.cidade, bairro: f.bairro, tipo: f.tipo },
    total, porSituacao, porCategoria, porBairro, evolucao,
    regioes: REGIOES, // lista completa, mesmo bairros que ainda não têm ocorrência
    geradoEm: Date.now(),
  });
});

// Ocorrências mais recentes (com os mesmos filtros) para o gestor acompanhar e mudar a situação.
// Não devolve autor nem email.
app.get("/api/ocorrencias/recentes", gestor, (req, res) => {
  const f = filtros(req.query);
  if (f.erro) return res.status(400).json({ erro: f.erro });
  const w = [...f.w], p = [...f.p];
  const sit = typeof req.query.situacao === "string" && SITUACOES.includes(req.query.situacao) ? req.query.situacao : "";
  if (sit) { w.push("situacao = ?"); p.push(sit); }
  const W = w.length ? "WHERE " + w.join(" AND ") : "";
  const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 15, 1), 50);
  const itens = all(`SELECT id, tipo, cidade, bairro, descricao, fonte, situacao, criada_em FROM ocorrencias ${W} ORDER BY criada_em DESC, id DESC LIMIT ?`, ...p, limite);
  const { n } = sql.prepare(`SELECT COUNT(*) n FROM ocorrencias ${W}`).get(...p);
  res.json({ itens, total: n });
});

// O gestor atualiza a situação de uma ocorrência (alimenta o painel).
app.patch("/api/ocorrencias/:id/situacao", gestor, (req, res) => {
  const id = Number(req.params.id), { situacao } = req.body || {};
  if (!Number.isInteger(id) || !SITUACOES.includes(situacao)) return res.status(400).json({ erro: `Situação deve ser: ${SITUACOES.join(", ")}.` });
  const r = sql.prepare("UPDATE ocorrencias SET situacao = ?, atualizada_em = ? WHERE id = ?").run(situacao, Date.now(), id);
  r.changes ? res.json({ ok: true }) : res.status(404).json({ erro: "Ocorrência não encontrada." });
});

// Verificação rápida: o painel usa isto para saber se o servidor está de pé.
app.get("/api/saude", (_req, res) => res.json({ ok: true }));

// O painel também é servido pelo próprio servidor, em /painel (não precisa de projeto React separado).
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
app.get("/painel", (_req, res) => res.sendFile(path.join(PUBLIC, "painel.html")));
app.use("/painel", express.static(PUBLIC));

const pagina = (msg) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;background:#000;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0"><p style="font-size:1.1rem">${msg}</p></body>`;
app.get("/api/confirmar", (req, res) => {
  const { e, t } = req.query, s = db.subs[e];
  if (!s || !tokenOk(e, t)) return res.status(400).send(pagina("Link inválido."));
  s.confirmado = true; save();
  res.send(pagina("Email confirmado. Você vai receber os alertas dos seus bairros."));
});
app.get("/api/descadastrar", (req, res) => {
  const { e, t } = req.query, s = db.subs[e];
  if (!s || !tokenOk(e, t)) return res.status(400).send(pagina("Link inválido."));
  s.ativo = false; save();
  res.send(pagina("Pronto: você não receberá mais alertas por email."));
});

app.listen(PORT, () => {
  console.log(`SafeWay alertas em ${API_URL} ${transporter ? "(SMTP ativo)" : "(modo teste: emails no console)"}`);
  console.log(`Painel do gestor: ${API_URL}/painel`);
  console.log(GESTOR_KEY_ENV ? "Chave do gestor: a definida em GESTOR_KEY." : `Chave do gestor (gerada agora; defina GESTOR_KEY para fixar): ${GESTOR_KEY}`);
});
