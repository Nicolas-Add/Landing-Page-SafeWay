package br.com.safeway.web;

import br.com.safeway.dao.OcorrenciaDao;
import br.com.safeway.db.Database;
import br.com.safeway.model.Papel;
import br.com.safeway.model.Usuario;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;

import java.io.IOException;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.Instant;

import static br.com.safeway.web.Validacao.*;

/** /api/ocorrencias: mural/mapa (leitura pública), registro, exclusão, comentários, moderação e situação. */
final class OcorrenciaController {
    private static final int LIMITE_IMAGEM = 6_000_000; // caracteres do data URL

    private OcorrenciaController() {}

    static void rotear(Ctx ctx) throws IOException, SQLException {
        var p = ctx.partes;
        String m = ctx.metodo;
        if (p.size() == 2 && m.equals("GET")) listar(ctx);
        else if (p.size() == 2 && m.equals("POST")) criar(ctx);
        else if (p.size() == 3 && m.equals("DELETE")) apagar(ctx);
        else if (p.size() == 4 && m.equals("POST") && p.get(3).equals("comentarios")) comentar(ctx);
        else if (p.size() == 4 && m.equals("PUT") && p.get(3).equals("moderacao")) moderar(ctx);
        else if (p.size() == 4 && m.equals("PUT") && p.get(3).equals("situacao")) situacao(ctx);
        else throw ApiException.naoEncontrado("Rota não encontrada.");
    }

    private static void listar(Ctx ctx) throws IOException, SQLException {
        Usuario quem = ctx.usuarioOpcional();
        try (Connection c = Database.conexao()) {
            ctx.enviar(200, OcorrenciaDao.consultar(c, quem, null));
        }
    }

    private static void criar(Ctx ctx) throws IOException, SQLException {
        Usuario u = ctx.exigir(Papel.USUARIO);
        JsonObject b = ctx.corpo();

        String codigo = texto(b, "tipo");
        if (!OcorrenciaDao.CATEGORIAS.containsKey(codigo)) throw ApiException.invalido("Escolha um tipo de ocorrência válido.");
        String titulo = nome(texto(b, "titulo"), 1, 150, "O título");
        String desc = texto(b, "desc");
        if (desc.isEmpty() || desc.length() > 2000) throw ApiException.invalido("A descrição deve ter entre 1 e 2000 caracteres.");
        String local = texto(b, "local");
        if (local.isEmpty() || local.length() > 300) throw ApiException.invalido("Informe o local da ocorrência.");
        String cidade = nome(texto(b, "cidade"), 2, 100, "A cidade");
        String bairro = nome(texto(b, "bairro"), 2, 100, "O bairro");
        String fonte = texto(b, "fonte");
        if (fonte.length() > 255) throw ApiException.invalido("A fonte é longa demais.");

        double lat, lng;
        try {
            lat = b.get("lat").getAsDouble();
            lng = b.get("lng").getAsDouble();
        } catch (RuntimeException e) {
            throw ApiException.invalido("Marque a localização no mapa.");
        }
        if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) throw ApiException.invalido("Coordenadas inválidas.");

        String imagem = texto(b, "imagem");
        if (!imagem.isEmpty() && (!imagem.startsWith("data:image/") || imagem.length() > LIMITE_IMAGEM))
            throw ApiException.invalido("Imagem inválida ou grande demais.");

        long agora = Instant.now().toEpochMilli();
        long ts = agora;
        JsonElement e = b.get("ts");
        if (e != null && !e.isJsonNull()) ts = e.getAsLong();
        if (ts > agora + 86_400_000L || ts < 946_684_800_000L) throw ApiException.invalido("Data da ocorrência inválida.");

        var nova = new OcorrenciaDao.Nova(u.id(), codigo, cidade, bairro, titulo, desc, ts, imagem, lat, lng,
                local, bool(b, "oculto", false), fonte);
        try (Connection c = Database.conexao()) {
            int id = OcorrenciaDao.inserir(c, nova);
            ctx.enviar(201, OcorrenciaDao.consultar(c, u, id).get(0));
        }
    }

    private static void apagar(Ctx ctx) throws IOException, SQLException {
        Usuario u = ctx.exigir();
        int id = ctx.id(2);
        try (Connection c = Database.conexao()) {
            if (!OcorrenciaDao.apagarDoUsuario(c, id, u.id()))
                throw ApiException.naoEncontrado("Ocorrência não encontrada ou não pertence a você.");
        }
        ctx.semConteudo();
    }

    private static void comentar(Ctx ctx) throws IOException, SQLException {
        Usuario u = ctx.exigir();
        int id = ctx.id(2);
        String texto = texto(ctx.corpo(), "texto");
        if (texto.isEmpty() || texto.length() > 500) throw ApiException.invalido("O comentário deve ter entre 1 e 500 caracteres.");
        try (Connection c = Database.conexao()) {
            if (!OcorrenciaDao.existe(c, id)) throw ApiException.naoEncontrado("Ocorrência não encontrada.");
            OcorrenciaDao.comentar(c, id, u.id(), texto);
        }
        JsonObject o = new JsonObject();
        o.addProperty("nome", u.nome());
        o.addProperty("texto", texto);
        o.addProperty("ts", Instant.now().toEpochMilli());
        ctx.enviar(201, o);
    }

    private static void moderar(Ctx ctx) throws IOException, SQLException {
        ctx.exigir(Papel.MODERADOR, Papel.ADMIN);
        int id = ctx.id(2);
        String status = texto(ctx.corpo(), "status");
        if (!OcorrenciaDao.MODERACAO.contains(status)) throw ApiException.invalido("Status de moderação inválido.");
        try (Connection c = Database.conexao()) {
            if (!OcorrenciaDao.moderar(c, id, status)) throw ApiException.naoEncontrado("Ocorrência não encontrada.");
        }
        ctx.semConteudo();
    }

    private static void situacao(Ctx ctx) throws IOException, SQLException {
        Usuario u = ctx.exigir(Papel.PREFEITURA);
        int id = ctx.id(2);
        String nova = texto(ctx.corpo(), "situacao");
        if (!OcorrenciaDao.SITUACOES.contains(nova)) throw ApiException.invalido("Situação inválida.");
        try (Connection c = Database.conexao()) {
            OcorrenciaDao.alterarSituacao(c, id, nova, u.id(), u.idPrefeitura());
        }
        ctx.semConteudo();
    }
}
