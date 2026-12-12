package br.com.safeway.dao;

import br.com.safeway.model.Papel;
import br.com.safeway.model.Usuario;
import br.com.safeway.web.ApiException;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;

import java.sql.*;
import java.util.*;

public final class OcorrenciaDao {
    /** Código usado pelo front-end -> nome da categoria no banco. */
    public static final Map<String, String> CATEGORIAS = new LinkedHashMap<>();
    private static final Map<String, String> CODIGO_POR_NOME = new HashMap<>();

    static {
        CATEGORIAS.put("obras", "Obras e infraestrutura");
        CATEGORIAS.put("serv", "Serviços Urbanos");
        CATEGORIAS.put("saude", "Saúde e Assistência");
        CATEGORIAS.put("defesa", "Defesa civil e alertas");
        CATEGORIAS.put("eventos", "Eventos e Cultura");
        CATEGORIAS.forEach((codigo, nome) -> CODIGO_POR_NOME.put(nome, codigo));
    }

    public static final Set<String> SITUACOES = Set.of("aberta", "em_analise", "em_andamento", "resolvida");
    public static final Set<String> MODERACAO = Set.of("Em análise", "Verificada", "Falsa");

    private static final String SELECT = """
            SELECT o.id_ocorrencia, o.titulo, o.descricao, o.oculto, o.fonte, o.endereco, o.latitude, o.longitude,
                   o.data_ocorrencia, o.local_img, o.status, o.status_moderacao, o.id_usuario,
                   u.nome AS usuario_nome, cat.nome AS categoria, b.nome_bairro, ci.nome_cidade, b.id_cidade
            FROM ocorrencia o
            JOIN usuario u    ON u.id_usuario = o.id_usuario
            JOIN categoria cat ON cat.id_categoria = o.id_categoria
            JOIN bairro b     ON b.id_bairro = o.id_bairro
            JOIN cidade ci    ON ci.id_cidade = b.id_cidade
            """;

    private OcorrenciaDao() {}

    /** Lista todas as ocorrências (ou só a de {@code idUnico}), já com os comentários. */
    public static JsonArray consultar(Connection c, Usuario quem, Integer idUnico) throws SQLException {
        JsonArray saida = new JsonArray();
        Map<Integer, JsonObject> porId = new HashMap<>();
        String sql = SELECT + (idUnico == null ? "" : " WHERE o.id_ocorrencia = ?") + " ORDER BY o.data_ocorrencia DESC, o.id_ocorrencia DESC";
        try (PreparedStatement ps = c.prepareStatement(sql)) {
            if (idUnico != null) ps.setInt(1, idUnico);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    int dono = rs.getInt("id_usuario");
                    boolean oculto = rs.getBoolean("oculto");
                    boolean veIdentidade = !oculto || (quem != null && (quem.id() == dono || quem.eh(Papel.MODERADOR, Papel.ADMIN)));
                    JsonObject o = new JsonObject();
                    o.addProperty("id", rs.getInt("id_ocorrencia"));
                    o.addProperty("titulo", rs.getString("titulo"));
                    o.addProperty("desc", rs.getString("descricao"));
                    o.addProperty("oculto", oculto);
                    o.addProperty("fonte", rs.getString("fonte") == null ? "" : rs.getString("fonte"));
                    o.addProperty("local", rs.getString("endereco"));
                    o.addProperty("endereco", rs.getString("endereco"));
                    o.addProperty("lat", rs.getDouble("latitude"));
                    o.addProperty("lng", rs.getDouble("longitude"));
                    o.addProperty("tipo", CODIGO_POR_NOME.getOrDefault(rs.getString("categoria"), "outros"));
                    o.addProperty("cidade", rs.getString("nome_cidade"));
                    o.addProperty("idCidade", rs.getInt("id_cidade"));
                    o.addProperty("bairro", rs.getString("nome_bairro"));
                    o.addProperty("ts", rs.getTimestamp("data_ocorrencia").getTime());
                    String img = rs.getString("local_img");
                    o.addProperty("imagem", img == null ? "" : img);
                    o.addProperty("statusModeracao", rs.getString("status_moderacao"));
                    o.addProperty("situacao", rs.getString("status"));
                    if (veIdentidade) {
                        o.addProperty("usuarioId", dono);
                        o.addProperty("usuarioNome", rs.getString("usuario_nome"));
                        o.addProperty("nome", rs.getString("usuario_nome"));
                    }
                    o.add("comments", new JsonArray());
                    porId.put(o.get("id").getAsInt(), o);
                    saida.add(o);
                }
            }
        }
        if (porId.isEmpty()) return saida;

        String sqlCom = """
                SELECT cm.id_ocorrencia, cm.texto, cm.data, u.nome
                FROM comentario cm JOIN usuario u ON u.id_usuario = cm.id_usuario
                """ + (idUnico == null ? "" : " WHERE cm.id_ocorrencia = ?") + " ORDER BY cm.data, cm.id_comentario";
        try (PreparedStatement ps = c.prepareStatement(sqlCom)) {
            if (idUnico != null) ps.setInt(1, idUnico);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    JsonObject o = porId.get(rs.getInt("id_ocorrencia"));
                    if (o == null) continue;
                    JsonObject cm = new JsonObject();
                    cm.addProperty("nome", rs.getString("nome"));
                    cm.addProperty("texto", rs.getString("texto"));
                    cm.addProperty("ts", rs.getTimestamp("data").getTime());
                    o.getAsJsonArray("comments").add(cm);
                }
            }
        }
        return saida;
    }

    public record Nova(int idUsuario, String codigoCategoria, String cidade, String bairro, String titulo,
                       String descricao, long dataOcorrencia, String imagem, double lat, double lng,
                       String endereco, boolean oculto, String fonte) {}

    public static int inserir(Connection c, Nova n) throws SQLException {
        int idCategoria;
        try (PreparedStatement ps = c.prepareStatement("SELECT id_categoria FROM categoria WHERE nome = ?")) {
            ps.setString(1, CATEGORIAS.get(n.codigoCategoria()));
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) throw ApiException.invalido("Categoria inválida.");
                idCategoria = rs.getInt(1);
            }
        }
        int idBairro = LocalDao.bairro(c, n.bairro(), LocalDao.cidade(c, n.cidade()));
        try (PreparedStatement ps = c.prepareStatement("""
                INSERT INTO ocorrencia (id_usuario, id_categoria, id_bairro, titulo, descricao, data_ocorrencia,
                                        local_img, latitude, longitude, endereco, oculto, fonte)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id_ocorrencia""")) {
            ps.setInt(1, n.idUsuario());
            ps.setInt(2, idCategoria);
            ps.setInt(3, idBairro);
            ps.setString(4, n.titulo());
            ps.setString(5, n.descricao());
            ps.setTimestamp(6, new Timestamp(n.dataOcorrencia()));
            if (n.imagem().isEmpty()) ps.setNull(7, Types.VARCHAR); else ps.setString(7, n.imagem());
            ps.setDouble(8, n.lat());
            ps.setDouble(9, n.lng());
            ps.setString(10, n.endereco());
            ps.setBoolean(11, n.oculto());
            if (n.fonte().isEmpty()) ps.setNull(12, Types.VARCHAR); else ps.setString(12, n.fonte());
            try (ResultSet rs = ps.executeQuery()) { rs.next(); return rs.getInt(1); }
        }
    }

    /** Apaga apenas se a ocorrência for do usuário. Devolve false se não existir/não for dele. */
    public static boolean apagarDoUsuario(Connection c, int idOcorrencia, int idUsuario) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("DELETE FROM ocorrencia WHERE id_ocorrencia = ? AND id_usuario = ?")) {
            ps.setInt(1, idOcorrencia);
            ps.setInt(2, idUsuario);
            return ps.executeUpdate() > 0;
        }
    }

    public static boolean existe(Connection c, int idOcorrencia) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("SELECT 1 FROM ocorrencia WHERE id_ocorrencia = ?")) {
            ps.setInt(1, idOcorrencia);
            try (ResultSet rs = ps.executeQuery()) { return rs.next(); }
        }
    }

    public static boolean moderar(Connection c, int idOcorrencia, String status) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("UPDATE ocorrencia SET status_moderacao = ? WHERE id_ocorrencia = ?")) {
            ps.setString(1, status);
            ps.setInt(2, idOcorrencia);
            return ps.executeUpdate() > 0;
        }
    }

    public static void comentar(Connection c, int idOcorrencia, int idUsuario, String texto) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(
                "INSERT INTO comentario (id_usuario, id_ocorrencia, texto) VALUES (?, ?, ?)")) {
            ps.setInt(1, idUsuario);
            ps.setInt(2, idOcorrencia);
            ps.setString(3, texto);
            ps.executeUpdate();
        }
    }

    /** A prefeitura só altera ocorrências da própria cidade; a mudança fica registrada em historico_status. */
    public static void alterarSituacao(Connection c, int idOcorrencia, String novo, int idUsuario, int idPrefeitura) throws SQLException {
        boolean auto = c.getAutoCommit();
        c.setAutoCommit(false);
        try {
            String anterior;
            int idCidadeOcorrencia;
            try (PreparedStatement ps = c.prepareStatement("""
                    SELECT o.status, b.id_cidade FROM ocorrencia o JOIN bairro b ON b.id_bairro = o.id_bairro
                    WHERE o.id_ocorrencia = ? FOR UPDATE OF o""")) {
                ps.setInt(1, idOcorrencia);
                try (ResultSet rs = ps.executeQuery()) {
                    if (!rs.next()) throw ApiException.naoEncontrado("Ocorrência não encontrada.");
                    anterior = rs.getString(1);
                    idCidadeOcorrencia = rs.getInt(2);
                }
            }
            int idCidadePrefeitura;
            try (PreparedStatement ps = c.prepareStatement("SELECT id_cidade FROM prefeitura WHERE id_prefeitura = ?")) {
                ps.setInt(1, idPrefeitura);
                try (ResultSet rs = ps.executeQuery()) {
                    if (!rs.next()) throw ApiException.proibido();
                    idCidadePrefeitura = rs.getInt(1);
                }
            }
            if (idCidadeOcorrencia != idCidadePrefeitura) throw ApiException.proibido();
            if (!novo.equals(anterior)) {
                try (PreparedStatement ps = c.prepareStatement("UPDATE ocorrencia SET status = ? WHERE id_ocorrencia = ?")) {
                    ps.setString(1, novo);
                    ps.setInt(2, idOcorrencia);
                    ps.executeUpdate();
                }
                try (PreparedStatement ps = c.prepareStatement("""
                        INSERT INTO historico_status (id_ocorrencia, id_usuario, status_anterior, status_novo)
                        VALUES (?, ?, ?, ?)""")) {
                    ps.setInt(1, idOcorrencia);
                    ps.setInt(2, idUsuario);
                    ps.setString(3, anterior);
                    ps.setString(4, novo);
                    ps.executeUpdate();
                }
            }
            c.commit();
        } catch (SQLException | RuntimeException e) {
            c.rollback();
            throw e;
        } finally {
            c.setAutoCommit(auto);
        }
    }
}
