package br.com.safeway.web;

import br.com.safeway.config.Config;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.sql.SQLException;
import java.time.format.DateTimeParseException;
import java.util.concurrent.Executors;

/** Servidor HTTP (JDK) com as rotas /api/*. */
public final class ApiServer {
    private final HttpServer servidor;

    public ApiServer() throws IOException {
        servidor = HttpServer.create(new InetSocketAddress(Config.PORT), 0);
        servidor.createContext("/api/", ex -> {
            Ctx ctx = new Ctx(ex);
            try {
                ctx.cors();
                if (ctx.metodo.equals("OPTIONS")) ctx.semConteudo();
                else rotear(ctx);
            } catch (ApiException e) {
                responderErro(ctx, e.status, e.getMessage());
            } catch (JsonParseException | IllegalStateException | NumberFormatException
                     | DateTimeParseException | UnsupportedOperationException | NullPointerException e) {
                responderErro(ctx, 400, "Requisição inválida.");
            } catch (SQLException e) {
                if ("23505".equals(e.getSQLState())) responderErro(ctx, 409, "Este registro já existe.");
                else {
                    e.printStackTrace();
                    responderErro(ctx, 500, "Erro interno ao acessar o banco de dados.");
                }
            } catch (Exception e) {
                e.printStackTrace();
                responderErro(ctx, 500, "Erro interno do servidor.");
            } finally {
                ex.close();
            }
        });
        servidor.setExecutor(Executors.newFixedThreadPool(16));
    }

    private static void responderErro(Ctx ctx, int status, String mensagem) {
        try { ctx.erro(status, mensagem); } catch (IOException ignorado) { /* cliente desconectou */ }
    }

    private static void rotear(Ctx ctx) throws IOException, SQLException {
        String recurso = ctx.partes.size() > 1 ? ctx.partes.get(1) : "";
        switch (recurso) {
            case "saude" -> {
                JsonObject o = new JsonObject();
                o.addProperty("ok", true);
                ctx.enviar(200, o);
            }
            case "auth" -> AuthController.rotear(ctx);
            case "usuarios" -> UsuarioController.rotear(ctx);
            case "ocorrencias" -> OcorrenciaController.rotear(ctx);
            default -> throw ApiException.naoEncontrado("Rota não encontrada.");
        }
    }

    public void iniciar() { servidor.start(); }

    public void parar() { servidor.stop(0); }
}
