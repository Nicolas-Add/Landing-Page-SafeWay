package br.com.safeway.web;

import br.com.safeway.dao.LocalDao;
import br.com.safeway.dao.PrefeituraDao;
import br.com.safeway.dao.UsuarioDao;
import br.com.safeway.db.Database;
import br.com.safeway.model.Papel;
import br.com.safeway.model.Usuario;
import br.com.safeway.security.Senha;
import br.com.safeway.security.Token;
import com.google.gson.JsonObject;

import java.io.IOException;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.LocalDate;

import static br.com.safeway.web.Validacao.*;

/** /api/auth: cadastro de usuário, cadastro de prefeitura, login e sessão atual. */
final class AuthController {
    private static final String HASH_FALSO = Senha.gerarHash("senha-falsa");

    private AuthController() {}

    static void rotear(Ctx ctx) throws IOException, SQLException {
        String m = ctx.metodo;
        String acao = ctx.partes.size() > 2 ? ctx.partes.get(2) : "";
        if (m.equals("POST") && acao.equals("registro")) registrar(ctx);
        else if (m.equals("POST") && acao.equals("registro-prefeitura")) registrarPrefeitura(ctx);
        else if (m.equals("POST") && acao.equals("login")) login(ctx);
        else if (m.equals("GET") && acao.equals("me")) ctx.enviar(200, ctx.exigir().toJson());
        else throw ApiException.naoEncontrado("Rota não encontrada.");
    }

    private static void sessao(Ctx ctx, int status, Usuario u) throws IOException {
        JsonObject o = new JsonObject();
        o.addProperty("token", Token.gerar(u.id()));
        o.add("usuario", u.toJson());
        ctx.enviar(status, o);
    }

    private static void registrar(Ctx ctx) throws IOException, SQLException {
        JsonObject b = ctx.corpo();
        String nome = nome(texto(b, "nome"), 2, 150, "O nome");
        String email = email(texto(b, "email"));
        senha(texto(b, "senha"));
        LocalDate nasc = LocalDate.parse(texto(b, "nasc"));
        if (nasc.isAfter(LocalDate.now()) || nasc.isBefore(LocalDate.of(1900, 1, 1)))
            throw ApiException.invalido("Use uma data de nascimento válida.");

        try (Connection c = Database.conexao()) {
            if (UsuarioDao.emailExiste(c, email, null)) throw ApiException.conflito("Este email já está cadastrado. Faça login.");
            int id = UsuarioDao.criar(c, nome, email, Papel.USUARIO, Senha.gerarHash(texto(b, "senha")),
                    null, nasc, bool(b, "receberEmail", true));
            sessao(ctx, 201, UsuarioDao.porId(c, id).orElseThrow());
        }
    }

    private static void registrarPrefeitura(Ctx ctx) throws IOException, SQLException {
        JsonObject b = ctx.corpo();
        String nome = nome(texto(b, "nome"), 3, 150, "O nome da prefeitura");
        String cnpj = cnpj(texto(b, "cnpj"));
        String telefone = telefone(texto(b, "telefone"));
        String cidade = nome(texto(b, "cidade"), 2, 100, "A cidade");
        String email = email(texto(b, "email"));
        senha(texto(b, "senha"));

        try (Connection c = Database.conexao()) {
            c.setAutoCommit(false);
            try {
                if (UsuarioDao.emailExiste(c, email, null)) throw ApiException.conflito("Este email já está cadastrado.");
                if (PrefeituraDao.cnpjExiste(c, cnpj)) throw ApiException.conflito("Este CNPJ já está cadastrado.");
                int idCidade = LocalDao.cidade(c, cidade);
                if (PrefeituraDao.cidadeTemPrefeitura(c, idCidade))
                    throw ApiException.conflito("Já existe uma prefeitura cadastrada para esta cidade.");
                int idPref = PrefeituraDao.criar(c, nome, telefone, cnpj, idCidade);
                int idUsuario = UsuarioDao.criar(c, nome, email, Papel.PREFEITURA, Senha.gerarHash(texto(b, "senha")),
                        idPref, null, false);
                c.commit();
                sessao(ctx, 201, UsuarioDao.porId(c, idUsuario).orElseThrow());
            } catch (SQLException | RuntimeException e) {
                c.rollback();
                throw e;
            }
        }
    }

    private static void login(Ctx ctx) throws IOException, SQLException {
        JsonObject b = ctx.corpo();
        String ident = texto(b, "identificador");
        String senha = texto(b, "senha");
        if (ident.isEmpty() || senha.isEmpty()) throw ApiException.invalido("Preencha o nome e a senha.");
        try (Connection c = Database.conexao()) {
            var candidatos = UsuarioDao.candidatosLogin(c, ident);
            if (candidatos.isEmpty()) Senha.confere(senha, HASH_FALSO); // evita revelar se a conta existe pelo tempo de resposta
            for (Usuario u : candidatos) {
                if (Senha.confere(senha, u.senhaHash())) {
                    sessao(ctx, 200, u);
                    return;
                }
            }
        }
        throw new ApiException(401, "Nome/email ou senha incorretos.");
    }
}
