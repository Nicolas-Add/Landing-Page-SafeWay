package br.com.safeway.dao;

import java.sql.*;

/** Cidades e bairros (criados sob demanda quando uma ocorrência/prefeitura usa um nome novo). */
public final class LocalDao {
    private LocalDao() {}

    public static int cidade(Connection c, String nome) throws SQLException {
        Integer id = acharCidade(c, nome);
        if (id != null) return id;
        try (PreparedStatement ins = c.prepareStatement(
                "INSERT INTO cidade (nome_cidade) VALUES (?) ON CONFLICT (nome_cidade) DO NOTHING")) {
            ins.setString(1, nome);
            ins.executeUpdate();
        }
        return acharCidade(c, nome);
    }

    public static int bairro(Connection c, String nome, int idCidade) throws SQLException {
        Integer id = acharBairro(c, nome, idCidade);
        if (id != null) return id;
        try (PreparedStatement ins = c.prepareStatement(
                "INSERT INTO bairro (nome_bairro, id_cidade) VALUES (?, ?) ON CONFLICT (nome_bairro, id_cidade) DO NOTHING")) {
            ins.setString(1, nome);
            ins.setInt(2, idCidade);
            ins.executeUpdate();
        }
        return acharBairro(c, nome, idCidade);
    }

    private static Integer acharCidade(Connection c, String nome) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(
                "SELECT id_cidade FROM cidade WHERE lower(nome_cidade) = lower(?) ORDER BY id_cidade LIMIT 1")) {
            ps.setString(1, nome);
            try (ResultSet rs = ps.executeQuery()) { return rs.next() ? rs.getInt(1) : null; }
        }
    }

    private static Integer acharBairro(Connection c, String nome, int idCidade) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(
                "SELECT id_bairro FROM bairro WHERE lower(nome_bairro) = lower(?) AND id_cidade = ? ORDER BY id_bairro LIMIT 1")) {
            ps.setString(1, nome);
            ps.setInt(2, idCidade);
            try (ResultSet rs = ps.executeQuery()) { return rs.next() ? rs.getInt(1) : null; }
        }
    }
}
