package br.com.safeway.config;

/** Configuração lida de variáveis de ambiente (com padrões para desenvolvimento local). */
public final class Config {
    public static final String DB_URL = env("SAFEWAY_DB_URL", "jdbc:postgresql://localhost:5432/safeway");
    public static final String DB_USER = env("SAFEWAY_DB_USER", "safeway");
    public static final String DB_PASSWORD = env("SAFEWAY_DB_PASSWORD", "safeway");
    public static final int PORT = Integer.parseInt(env("SAFEWAY_PORT", "8080"));
    /** Origem do front-end liberada no CORS (o Vite roda em 5173). */
    public static final String CORS_ORIGIN = env("SAFEWAY_CORS_ORIGIN", "http://localhost:5173");
    /** Segredo usado para assinar os tokens de login. TROQUE em produção. */
    public static final String JWT_SECRET = env("SAFEWAY_JWT_SECRET", "troque-este-segredo-em-producao-safeway");
    public static final long TOKEN_HORAS = Long.parseLong(env("SAFEWAY_TOKEN_HORAS", "12"));
    /** Conta de administrador criada na primeira execução (somente se os dois valores existirem). */
    public static final String ADMIN_EMAIL = env("SAFEWAY_ADMIN_EMAIL", "");
    public static final String ADMIN_SENHA = env("SAFEWAY_ADMIN_SENHA", "");

    private Config() {}

    private static String env(String chave, String padrao) {
        String valor = System.getenv(chave);
        return valor == null || valor.isBlank() ? padrao : valor;
    }
}
