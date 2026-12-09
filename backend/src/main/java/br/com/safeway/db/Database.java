package br.com.safeway.db;

import br.com.safeway.config.Config;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

/** Pool de conexões (HikariCP) e criação do esquema. */
public final class Database {
    private static HikariDataSource fonte;

    private Database() {}

    public static void iniciar() throws SQLException, IOException {
        HikariConfig cfg = new HikariConfig();
        cfg.setDriverClassName("org.postgresql.Driver");
        cfg.setJdbcUrl(Config.DB_URL);
        cfg.setUsername(Config.DB_USER);
        cfg.setPassword(Config.DB_PASSWORD);
        cfg.setMaximumPoolSize(10);
        fonte = new HikariDataSource(cfg);

        try (InputStream in = Database.class.getResourceAsStream("/db/schema.sql")) {
            if (in == null) throw new IOException("schema.sql não encontrado no classpath");
            String sql = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            try (Connection c = fonte.getConnection(); Statement st = c.createStatement()) {
                st.execute(sql);
            }
        }
    }

    public static Connection conexao() throws SQLException {
        return fonte.getConnection();
    }

    public static void fechar() {
        if (fonte != null) fonte.close();
    }
}
