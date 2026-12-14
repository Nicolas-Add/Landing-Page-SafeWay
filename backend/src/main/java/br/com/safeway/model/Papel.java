package br.com.safeway.model;

import java.util.Map;

/** Perfis de acesso (coluna usuario.tipo_usuario) e o nome usado pelo front-end. */
public final class Papel {
    public static final String USUARIO = "USUARIO";
    public static final String MODERADOR = "MODERADOR";
    public static final String PREFEITURA = "PREFEITURA";
    public static final String ADMIN = "ADMIN";

    private static final Map<String, String> PARA_FRONT = Map.of(
            USUARIO, "user", MODERADOR, "moderator", PREFEITURA, "prefeitura", ADMIN, "admin");

    private Papel() {}

    public static String paraFront(String tipo) {
        return PARA_FRONT.getOrDefault(tipo, "user");
    }
}
