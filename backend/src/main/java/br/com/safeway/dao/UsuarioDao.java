package br.com.safeway.dao;

import br.com.safeway.model.Usuario;

import java.sql.*;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public final class UsuarioDao {
    private static final String SELECT = """
            SELECT u.id_usuario, u.nome, u.email, u.tipo_usuario, u.senha_hash, u.id_prefeitura,
                   u.data_nascimento, u.receber_email, u.cidade_perfil, u.bairro_perfil,
                   p.nome AS pref_nome, p.cnpj AS pref_cnpj, p.telefone AS pref_telefone, c.nome_cidade AS pref_cidade, p.id_cidade AS pref_id_cidade
            FROM usuario u
            LEFT JOIN prefeitura p ON p.id_prefeitura = u.id_prefeitura
            LEFT JOIN cidade c ON c.id_cidade = p.id_cidade
            """;

    private UsuarioDao() {}

    private static Usuario mapear(ResultSet rs) throws SQLException {
        Date nasc = rs.getDate("data_nascimento");
        int idPref = rs.getInt("id_prefeitura");
        Integer idPrefeitura = rs.wasNull() ? null : idPref;
        int idCidadePrefeitura = rs.getInt("pref_id_cidade");
        Integer prefeituraIdCidade = rs.wasNull() ? null : idCidadePrefeitura;
        return new Usuario(
                rs.getInt("id_usuario"), rs.getString("nome"), rs.getString("email"),
                rs.getString("tipo_usuario"), rs.getString("senha_hash"), idPrefeitura,
                nasc == null ? null : nasc.toLocalDate(), rs.getBoolean("receber_email"),
                rs.getString("cidade_perfil"), rs.getString("bairro_perfil"),
                rs.getString("pref_nome"), rs.getString("pref_cnpj"),
                rs.getString("pref_telefone"), rs.getString("pref_cidade"), prefeituraIdCidade);
    }

    public static Optional<Usuario> porId(Connection c, int id) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(SELECT + " WHERE u.id_usuario = ?")) {
            ps.setInt(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapear(rs)) : Optional.empty();
            }
        }
    }

    public static boolean emailExiste(Connection c, String email, Integer ignorarId) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(
                "SELECT 1 FROM usuario WHERE lower(email) = lower(?) AND (?::int IS NULL OR id_usuario <> ?)")) {
            ps.setString(1, email);
            if (ignorarId == null) { ps.setNull(2, Types.INTEGER); ps.setNull(3, Types.INTEGER); }
            else { ps.setInt(2, ignorarId); ps.setInt(3, ignorarId); }
            try (ResultSet rs = ps.executeQuery()) { return rs.next(); }
        }
    }

    /** Candidatos ao login: pelo email ou pelo nome (como o login atual do front aceita). */
    public static List<Usuario> candidatosLogin(Connection c, String identificador) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(SELECT + " WHERE lower(u.email) = lower(?) OR lower(u.nome) = lower(?)")) {
            ps.setString(1, identificador);
            ps.setString(2, identificador);
            List<Usuario> lista = new ArrayList<>();
            try (ResultSet rs = ps.executeQuery()) { while (rs.next()) lista.add(mapear(rs)); }
            return lista;
        }
    }

    public static int criar(Connection c, String nome, String email, String tipo, String senhaHash,
                            Integer idPrefeitura, LocalDate nasc, boolean receberEmail) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("""
                INSERT INTO usuario (nome, email, tipo_usuario, senha_hash, id_prefeitura, data_nascimento, receber_email)
                VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id_usuario""")) {
            ps.setString(1, nome);
            ps.setString(2, email);
            ps.setString(3, tipo);
            ps.setString(4, senhaHash);
            if (idPrefeitura == null) ps.setNull(5, Types.INTEGER); else ps.setInt(5, idPrefeitura);
            if (nasc == null) ps.setNull(6, Types.DATE); else ps.setDate(6, Date.valueOf(nasc));
            ps.setBoolean(7, receberEmail);
            try (ResultSet rs = ps.executeQuery()) { rs.next(); return rs.getInt(1); }
        }
    }

    public static void atualizarPerfil(Connection c, int id, String nome, String email, boolean receberEmail,
                                       String cidade, String bairro) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("""
                UPDATE usuario SET nome = ?, email = ?, receber_email = ?, cidade_perfil = ?, bairro_perfil = ?
                WHERE id_usuario = ?""")) {
            ps.setString(1, nome);
            ps.setString(2, email);
            ps.setBoolean(3, receberEmail);
            ps.setString(4, cidade);
            ps.setString(5, bairro);
            ps.setInt(6, id);
            ps.executeUpdate();
        }
    }

    public static List<Usuario> listar(Connection c) throws SQLException {
        try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(SELECT + " ORDER BY lower(u.nome)")) {
            List<Usuario> lista = new ArrayList<>();
            while (rs.next()) lista.add(mapear(rs));
            return lista;
        }
    }

    public static void alterarTipo(Connection c, int id, String tipo) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("UPDATE usuario SET tipo_usuario = ? WHERE id_usuario = ?")) {
            ps.setString(1, tipo);
            ps.setInt(2, id);
            ps.executeUpdate();
        }
    }
}
