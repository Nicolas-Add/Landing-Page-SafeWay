package br.com.safeway.security;

import br.com.safeway.config.Config;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;

/** Token no formato JWT (HS256) com o id do usuário e a data de expiração. */
public final class Token {
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DEC = Base64.getUrlDecoder();

    private Token() {}

    public static String gerar(int idUsuario) {
        long exp = Instant.now().plusSeconds(Config.TOKEN_HORAS * 3600).getEpochSecond();
        String cab = B64.encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
        String corpo = B64.encodeToString(("{\"sub\":" + idUsuario + ",\"exp\":" + exp + "}").getBytes(StandardCharsets.UTF_8));
        return cab + "." + corpo + "." + assinar(cab + "." + corpo);
    }

    /** Devolve o id do usuário se o token for válido e não estiver expirado; senão, -1. */
    public static int validar(String token) {
        try {
            String[] p = token.split("\\.");
            if (p.length != 3) return -1;
            byte[] esperado = assinar(p[0] + "." + p[1]).getBytes(StandardCharsets.UTF_8);
            if (!MessageDigest.isEqual(esperado, p[2].getBytes(StandardCharsets.UTF_8))) return -1;
            JsonObject json = JsonParser.parseString(new String(DEC.decode(p[1]), StandardCharsets.UTF_8)).getAsJsonObject();
            if (json.get("exp").getAsLong() < Instant.now().getEpochSecond()) return -1;
            return json.get("sub").getAsInt();
        } catch (RuntimeException e) {
            return -1;
        }
    }

    private static String assinar(String dados) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(Config.JWT_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return B64.encodeToString(mac.doFinal(dados.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HMAC indisponível", e);
        }
    }
}
