package br.com.safeway;

import br.com.safeway.config.Config;
import br.com.safeway.dao.UsuarioDao;
import br.com.safeway.db.Database;
import br.com.safeway.model.Papel;
import br.com.safeway.security.Senha;
import br.com.safeway.web.ApiServer;

import java.sql.Connection;

/** Ponto de entrada do back-end do SafeWay. */
public final class App {
    public static void main(String[] args) throws Exception {
        Database.iniciar();
        criarAdministrador();
        ApiServer api = new ApiServer();
        api.iniciar();
        Runtime.getRuntime().addShutdownHook(new Thread(() -> { api.parar(); Database.fechar(); }));
        System.out.println("SafeWay API em http://localhost:" + Config.PORT + "/api");
    }

    /** Cria a conta ADMIN na primeira execução, se SAFEWAY_ADMIN_EMAIL e SAFEWAY_ADMIN_SENHA estiverem definidos. */
    private static void criarAdministrador() throws Exception {
        if (Config.ADMIN_EMAIL.isBlank() || Config.ADMIN_SENHA.isBlank()) {
            System.out.println("Aviso: nenhum administrador criado (defina SAFEWAY_ADMIN_EMAIL e SAFEWAY_ADMIN_SENHA).");
            return;
        }
        if (Config.ADMIN_SENHA.length() < 6) throw new IllegalStateException("SAFEWAY_ADMIN_SENHA deve ter ao menos 6 caracteres.");
        try (Connection c = Database.conexao()) {
            String email = Config.ADMIN_EMAIL.trim().toLowerCase();
            if (!UsuarioDao.emailExiste(c, email, null)) {
                UsuarioDao.criar(c, "Administrador", email, Papel.ADMIN, Senha.gerarHash(Config.ADMIN_SENHA), null, null, false);
                System.out.println("Administrador criado: " + email);
            }
        }
    }
}
