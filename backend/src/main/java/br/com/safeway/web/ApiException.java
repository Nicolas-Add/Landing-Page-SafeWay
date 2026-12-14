package br.com.safeway.web;

/** Erro de negócio com o código HTTP correspondente. */
public class ApiException extends RuntimeException {
    public final int status;

    public ApiException(int status, String mensagem) {
        super(mensagem);
        this.status = status;
    }

    public static ApiException invalido(String m) { return new ApiException(400, m); }
    public static ApiException naoAutenticado() { return new ApiException(401, "Faça login para continuar."); }
    public static ApiException proibido() { return new ApiException(403, "Você não tem permissão para esta ação."); }
    public static ApiException naoEncontrado(String m) { return new ApiException(404, m); }
    public static ApiException conflito(String m) { return new ApiException(409, m); }
}
