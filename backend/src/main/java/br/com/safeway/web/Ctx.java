package br.com.safeway.web;

import br.com.safeway.config.Config;
import br.com.safeway.dao.UsuarioDao;
import br.com.safeway.db.Database;
import br.com.safeway.model.Usuario;
import br.com.safeway.security.Token;
import com.google.gson.Gson;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpExchange;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;

/** Contexto de uma requisição: rota, corpo JSON, usuário autenticado e resposta. */
public final class Ctx {
    private static final Gson GSON = new Gson();
    private static final int LIMITE_CORPO = 8 * 1024 * 1024;

    private final HttpExchange ex;
    public final String metodo;
    public final List<String> partes;
    private JsonObject corpo;
    private Usuario usuario;
    private boolean usuarioLido;

    public Ctx(HttpExchange ex) {
        this.ex = ex;
        this.metodo = ex.getRequestMethod().toUpperCase();
        this.partes = Arrays.stream(ex.getRequestURI().getPath().split("/")).filter(s -> !s.isEmpty()).toList();
    }

    public JsonObject corpo() throws IOException {
        if (corpo != null) return corpo;
        try (InputStream in = ex.getRequestBody()) {
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            int n;
            while ((n = in.read(b)) > 0) {
                buf.write(b, 0, n);
                if (buf.size() > LIMITE_CORPO) throw new ApiException(413, "Requisição grande demais.");
            }
            String texto = buf.toString(StandardCharsets.UTF_8);
            JsonElement el = texto.isBlank() ? new JsonObject() : JsonParser.parseString(texto);
            if (!el.isJsonObject()) throw ApiException.invalido("Corpo da requisição inválido.");
            corpo = el.getAsJsonObject();
        }
        return corpo;
    }

    /** Usuário do token Bearer, ou null se não houver token válido. O perfil vem sempre do banco. */
    public Usuario usuarioOpcional() throws SQLException {
        if (usuarioLido) return usuario;
        usuarioLido = true;
        String h = ex.getRequestHeaders().getFirst("Authorization");
        if (h != null && h.startsWith("Bearer ")) {
            int id = Token.validar(h.substring(7).trim());
            if (id > 0) {
                try (Connection c = Database.conexao()) { usuario = UsuarioDao.porId(c, id).orElse(null); }
            }
        }
        return usuario;
    }

    /** Exige login e, se informados, um dos perfis. */
    public Usuario exigir(String... tipos) throws SQLException {
        Usuario u = usuarioOpcional();
        if (u == null) throw ApiException.naoAutenticado();
        if (tipos.length > 0 && !u.eh(tipos)) throw ApiException.proibido();
        return u;
    }

    public void cors() {
        var h = ex.getResponseHeaders();
        h.set("Access-Control-Allow-Origin", Config.CORS_ORIGIN);
        h.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        h.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
        h.set("Vary", "Origin");
    }

    public void enviar(int status, JsonElement json) throws IOException {
        byte[] bytes = GSON.toJson(json).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        ex.getResponseBody().write(bytes);
    }

    public void semConteudo() throws IOException {
        ex.sendResponseHeaders(204, -1);
    }

    public void erro(int status, String mensagem) throws IOException {
        JsonObject o = new JsonObject();
        o.addProperty("erro", mensagem);
        enviar(status, o);
    }

    /** Converte um segmento da rota em número (400 se inválido). */
    public int id(int indice) {
        try { return Integer.parseInt(partes.get(indice)); }
        catch (NumberFormatException e) { throw ApiException.invalido("Identificador inválido."); }
    }
}
