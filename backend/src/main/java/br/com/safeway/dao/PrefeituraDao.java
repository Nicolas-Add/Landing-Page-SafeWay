package br.com.safeway.dao;

import java.sql.*;

public final class PrefeituraDao {
    private PrefeituraDao() {}

    public static boolean cidadeTemPrefeitura(Connection c, int idCidade) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("SELECT 1 FROM prefeitura WHERE id_cidade = ?")) {
            ps.setInt(1, idCidade);
            try (ResultSet rs = ps.executeQuery()) { return rs.next(); }
        }
    }

    public static boolean cnpjExiste(Connection c, String cnpj) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("SELECT 1 FROM prefeitura WHERE cnpj = ?")) {
            ps.setString(1, cnpj);
            try (ResultSet rs = ps.executeQuery()) { return rs.next(); }
        }
    }

    public static int criar(Connection c, String nome, String telefone, String cnpj, int idCidade) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement("""
                INSERT INTO prefeitura (nome, telefone, cnpj, id_cidade) VALUES (?, ?, ?, ?) RETURNING id_prefeitura""")) {
            ps.setString(1, nome);
            ps.setString(2, telefone);
            ps.setString(3, cnpj);
            ps.setInt(4, idCidade);
            try (ResultSet rs = ps.executeQuery()) { rs.next(); return rs.getInt(1); }
        }
    }
}
