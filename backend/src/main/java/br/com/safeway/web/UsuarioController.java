package br.com.safeway.web;

import br.com.safeway.dao.UsuarioDao;
import br.com.safeway.db.Database;
import br.com.safeway.model.Papel;
import br.com.safeway.model.Usuario;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;

import java.io.IOException;
import java.sql.Connection;
import java.sql.SQLException;

import static br.com.safeway.web.Validacao.*;

/** /api/usuarios: perfil próprio e gestão de moderadores (somente administrador). */
final class UsuarioController {
    private UsuarioController() {}

    static void rotear(Ctx ctx) throws IOException, SQLException {
        var p = ctx.partes;
        if (ctx.metodo.equals("PUT") && p.size() == 3 && p.get(2).equals("me")) atualizarPerfil(ctx);
        else if (ctx.metodo.equals("GET") && p.size() == 2) listar(ctx);
        else if (ctx.metodo.equals("PUT") && p.size() == 4 && p.get(3).equals("papel")) alterarPapel(ctx);
        else throw ApiException.naoEncontrado("Rota não encontrada.");
    }

    private static void atualizarPerfil(Ctx ctx) throws IOException, SQLException {
        Usuario u = ctx.exigir();
        JsonObject b = ctx.corpo();
        String nome = nome(texto(b, "nome"), 2, 150, "O nome");
        String email = email(texto(b, "email"));
        boolean receber = bool(b, "receberEmail", u.receberEmail());
        // Moderador/administrador/prefeitura não têm cidade nem bairro de perfil.
        boolean comum = u.eh(Papel.USUARIO);
        String cidade = comum ? nome(texto(b, "cidade"), 0, 100, "A cidade") : null;
        String bairro = comum ? nome(texto(b, "bairro"), 0, 100, "O bairro") : null;
        try (Connection c = Database.conexao()) {
            if (UsuarioDao.emailExiste(c, email, u.id())) throw ApiException.conflito("Este email já está em uso.");
            UsuarioDao.atualizarPerfil(c, u.id(), nome, email, comum ? receber : u.receberEmail(), cidade, bairro);
            ctx.enviar(200, UsuarioDao.porId(c, u.id()).orElseThrow().toJson());
        }
    }

    private static void listar(Ctx ctx) throws IOException, SQLException {
        ctx.exigir(Papel.ADMIN);
        JsonArray lista = new JsonArray();
        try (Connection c = Database.conexao()) {
            for (Usuario u : UsuarioDao.listar(c)) {
                JsonObject o = new JsonObject();
                o.addProperty("id", u.id());
                o.addProperty("nome", u.nome());
                o.addProperty("email", u.email());
                o.addProperty("role", Papel.paraFront(u.tipo()));
                lista.add(o);
            }
        }
        ctx.enviar(200, lista);
    }

    private static void alterarPapel(Ctx ctx) throws IOException, SQLException {
        ctx.exigir(Papel.ADMIN);
        int id = ctx.id(2);
        String papel = texto(ctx.corpo(), "papel");
        String novo = switch (papel) {
            case "moderator" -> Papel.MODERADOR;
            case "user" -> Papel.USUARIO;
            default -> throw ApiException.invalido("Papel inválido.");
        };
        try (Connection c = Database.conexao()) {
            Usuario alvo = UsuarioDao.porId(c, id).orElseThrow(() -> ApiException.naoEncontrado("Usuário não encontrado."));
            if (!alvo.eh(Papel.USUARIO, Papel.MODERADOR))
                throw ApiException.invalido("Só é possível alterar contas de usuário e moderador.");
            UsuarioDao.alterarTipo(c, id, novo);
            JsonObject o = new JsonObject();
            o.addProperty("id", id);
            o.addProperty("role", Papel.paraFront(novo));
            ctx.enviar(200, o);
        }
    }
}
